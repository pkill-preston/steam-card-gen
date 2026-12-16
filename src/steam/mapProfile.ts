import { steamId64ToFriendCode } from "../utils/friendCode.js";
import {
  getFriendCount,
  getMemberSinceYear,
  getOwnedGames,
  getPlayerSummaries,
  getSteamLevel,
  getTotalAchievements,
  type OwnedGame
} from "./client.js";

export interface CardProfile {
  steamId64: string;
  name: string;
  avatarUrl: string;
  profileUrl: string;
  countryCode?: string;
  level: number | null;
  gamesCount: number | null;
  achievementsCount: number | null;
  friendsCount: number | null;
  memberSinceYear: number | null;
  favoriteGame: { name: string; appId: number; playtimeHours: number; artUrl: string } | null;
  friendCode: string;
  isPrivate: boolean;
  partial: boolean;
}

export class ProfileError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 404, code = "PROFILE_NOT_FOUND") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function pickFavoriteGame(games: OwnedGame[]): OwnedGame | null {
  if (!games || games.length === 0) return null;
  const sorted = [...games].sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0));
  return sorted[0] || null;
}

export function gameArtUrl(appId: number): string {
  // Steam library hero art; fallback handled by renderer
  return `https://steamcdn-a.akamaihd.net/steam/apps/${appId}/library_hero.jpg`;
}

export async function mapProfile(steamId64: string): Promise<CardProfile> {
  const summary = await getPlayerSummaries(steamId64);
  if (!summary) throw new ProfileError("Profile not found", 404, "PROFILE_NOT_FOUND");

  const isPrivate = summary.communityvisibilitystate !== 3;
  const friendCode = steamId64ToFriendCode(steamId64);

  // Public-ish data we can always try
  const [level, memberSinceYear] = await Promise.all([
    getSteamLevel(steamId64),
    getMemberSinceYear(steamId64)
  ]);

  let gamesCount: number | null = null;
  let favoriteGame: CardProfile["favoriteGame"] = null;
  let achievementsCount: number | null = null;
  let friendsCount: number | null = null;

  if (!isPrivate) {
    const owned = await getOwnedGames(steamId64);
    if (owned) {
      gamesCount = owned.game_count;
      const fav = pickFavoriteGame(owned.games);
      if (fav && fav.name) {
        favoriteGame = {
          name: fav.name,
          appId: fav.appid,
          playtimeHours: Math.round((fav.playtime_forever || 0) / 60),
          artUrl: gameArtUrl(fav.appid)
        };
      }
      achievementsCount = await getTotalAchievements(steamId64, owned.games);
    }
    friendsCount = await getFriendCount(steamId64);
  } else {
    // For private profiles, attempt owned games/friends but expect nulls
    const owned = await getOwnedGames(steamId64);
    if (owned) {
      gamesCount = owned.game_count;
      const fav = pickFavoriteGame(owned.games);
      if (fav && fav.name) {
        favoriteGame = {
          name: fav.name,
          appId: fav.appid,
          playtimeHours: Math.round((fav.playtime_forever || 0) / 60),
          artUrl: gameArtUrl(fav.appid)
        };
      }
    }
  }

  const profile: CardProfile = {
    steamId64,
    name: summary.personaname,
    avatarUrl: summary.avatarfull,
    profileUrl: summary.profileurl || `https://steamcommunity.com/profiles/${steamId64}`,
    countryCode: summary.loccountrycode,
    level,
    gamesCount,
    achievementsCount,
    friendsCount,
    memberSinceYear,
    favoriteGame,
    friendCode,
    isPrivate,
    partial: isPrivate
  };

  // If private and we have basically nothing useful, signal 403
  const hasUsable = !!(profile.name && (profile.level !== null || profile.avatarUrl));
  if (isPrivate && !hasUsable) {
    throw new ProfileError("Profile is private", 403, "PRIVATE_PROFILE");
  }

  return profile;
}
