import { steamId64ToFriendCode } from "../utils/friendCode.js";
import {
  getFriendCount,
  getMemberSinceYear,
  getOwnedGames,
  getPlayerBadges,
  getProfileBadges,
  getProfileBackgroundFromProfile,
  getBadgesFromBadgesPage,
  getFavoriteGameFromProfile,
  getReviewCount,
  getPlayerSummaries,
  getSteamLevel,
  getTotalAchievements,
  type OwnedGame
} from "./client.js";

export interface CardProfile {
  steamId64: string;
  vanity?: string;
  name: string;
  avatarUrl: string;
  profileBackgroundUrl: string | null;
  profileUrl: string;
  countryCode?: string;
  personaState: number;
  level: number | null;
  xp: number | null;
  badgesCount: number | null;
  badgeName: string | null;
  badgeIconUrl: string | null;
  badgeXp: string | null;
  gamesCount: number | null;
  reviewsCount: number | null;
  achievementsUnlocked: number | null;
  achievementsTotal: number | null;
  friendsCount: number | null;
  memberSinceYear: number | null;
  badges: { id?: string; name: string; iconUrl?: string; xp?: string }[];
  favoriteGame: { name: string; appId: number; playtimeHours: number; artUrl: string; achievementsUnlocked: number | null; achievementsTotal: number | null } | null;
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
  return `https://steamcdn-a.akamaihd.net/steam/apps/${appId}/library_hero.jpg`;
}

function vanityFromUrl(url: string): string | undefined {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && parts[0] === "id") return decodeURIComponent(parts[1]);
  } catch {}
  return undefined;
}

async function getFavoriteAchievements(steamId64: string, appId: number): Promise<{ unlocked: number; total: number } | null> {
  // Reuse client logic via a small inline fetch through getTotalAchievements? easier to duplicate minimal call.
  // We'll call getTotalAchievements with single game.
  return getTotalAchievements(steamId64, [{ appid: appId, playtime_forever: 0, name: "" }]);
}

export interface MapProfileOptions {
  badge?: string; // "profile" (default), "none", or badge name/id
}

export async function mapProfile(steamId64: string, opts: MapProfileOptions = {}): Promise<CardProfile> {
  const summary = await getPlayerSummaries(steamId64);
  if (!summary) throw new ProfileError("Profile not found", 404, "PROFILE_NOT_FOUND");

  const isPrivate = summary.communityvisibilitystate !== 3;
  const friendCode = steamId64ToFriendCode(steamId64);

  const profileUrl = summary.profileurl || `https://steamcommunity.com/profiles/${steamId64}`;
  const [level, memberSinceYear, badges, profileBadges, profileBackgroundUrl, scrapedFavorite, scrapedReviewCount] = await Promise.all([
    getSteamLevel(steamId64),
    getMemberSinceYear(steamId64),
    getPlayerBadges(steamId64),
    getProfileBadges(profileUrl),
    getProfileBackgroundFromProfile(profileUrl),
    getFavoriteGameFromProfile(profileUrl),
    isPrivate ? Promise.resolve(null) : getReviewCount(profileUrl)
  ]);

  let gamesCount: number | null = null;
  let favoriteGame: CardProfile["favoriteGame"] = null;
  let achievementsUnlocked: number | null = null;
  let achievementsTotal: number | null = null;
  let friendsCount: number | null = null;
  let reviewsCount: number | null = scrapedReviewCount;

  if (!isPrivate) {
    const owned = await getOwnedGames(steamId64);
    if (owned) {
      gamesCount = owned.game_count;
      if (scrapedFavorite) {
        favoriteGame = { ...scrapedFavorite };
      } else {
        const fav = pickFavoriteGame(owned.games);
        if (fav && fav.name) {
          const favAch = await getFavoriteAchievements(steamId64, fav.appid);
          favoriteGame = {
            name: fav.name,
            appId: fav.appid,
            playtimeHours: Math.round((fav.playtime_forever || 0) / 60),
            artUrl: gameArtUrl(fav.appid),
            achievementsUnlocked: favAch?.unlocked ?? null,
            achievementsTotal: favAch?.total ?? null
          };
        }
      }
      const totals = await getTotalAchievements(steamId64, owned.games);
      if (totals) { achievementsUnlocked = totals.unlocked; achievementsTotal = totals.total; }
    }
    friendsCount = await getFriendCount(steamId64);
  } else {
    const owned = await getOwnedGames(steamId64);
    if (owned) {
      gamesCount = owned.game_count;
      if (scrapedFavorite) {
        favoriteGame = { ...scrapedFavorite };
      } else {
        const fav = pickFavoriteGame(owned.games);
        if (fav && fav.name) {
          favoriteGame = {
            name: fav.name,
            appId: fav.appid,
            playtimeHours: Math.round((fav.playtime_forever || 0) / 60),
            artUrl: gameArtUrl(fav.appid),
            achievementsUnlocked: null,
            achievementsTotal: null
          };
        }
      }
    }
  }

  let availableBadges = profileBadges;
  if (opts.badge && opts.badge !== "profile") {
    const extra = await getBadgesFromBadgesPage(profileUrl);
    availableBadges = extra.length ? extra : profileBadges;
  }
  const selectedBadge = !opts.badge || opts.badge === "profile"
    ? profileBadges[0] ?? null
    : opts.badge === "none"
      ? null
      : availableBadges.find((b) => b.name.toLowerCase() === opts.badge!.toLowerCase() || b.id === opts.badge) ?? availableBadges[0] ?? null;
  const profile: CardProfile = {
    steamId64,
    vanity: vanityFromUrl(summary.profileurl),
    name: summary.personaname,
    avatarUrl: summary.avatarfull,
    profileBackgroundUrl,
    profileUrl,
    countryCode: summary.loccountrycode,
    personaState: summary.personastate ?? 0,
    level: level ?? badges?.player_level ?? null,
    xp: badges?.player_xp ?? badges?.badgeXp ?? null,
    badgesCount: badges?.badgesCount ?? null,
    badgeName: selectedBadge?.name ?? null,
    badgeIconUrl: selectedBadge?.iconUrl ?? null,
    badgeXp: selectedBadge?.xp ?? null,
    gamesCount,
    reviewsCount,
    achievementsUnlocked,
    achievementsTotal,
    friendsCount,
    memberSinceYear,
    badges: profileBadges,
    favoriteGame,
    friendCode,
    isPrivate,
    partial: isPrivate
  };

  const hasUsable = !!(profile.name && (profile.level !== null || profile.avatarUrl));
  if (isPrivate && !hasUsable) {
    throw new ProfileError("Profile is private", 403, "PRIVATE_PROFILE");
  }

  return profile;
}
