import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getPlayerSummaries: vi.fn(),
  getSteamLevel: vi.fn(),
  getOwnedGames: vi.fn(),
  getFriendCount: vi.fn(),
  getTotalAchievements: vi.fn(),
  getMemberSinceYear: vi.fn(),
  getPlayerBadges: vi.fn(),
  getProfileBadge: vi.fn(),
  getProfileBadges: vi.fn(),
  getProfileBackgroundFromProfile: vi.fn(),
  getBadgesFromBadgesPage: vi.fn(),
  getFavoriteGameFromProfile: vi.fn(),
  getReviewCount: vi.fn()
}));

vi.mock("../src/steam/client.js", () => ({
  getPlayerSummaries: mocks.getPlayerSummaries,
  getSteamLevel: mocks.getSteamLevel,
  getOwnedGames: mocks.getOwnedGames,
  getFriendCount: mocks.getFriendCount,
  getTotalAchievements: mocks.getTotalAchievements,
  getMemberSinceYear: mocks.getMemberSinceYear,
  getPlayerBadges: mocks.getPlayerBadges,
  getProfileBadge: mocks.getProfileBadge,
  getProfileBadges: mocks.getProfileBadges,
  getProfileBackgroundFromProfile: mocks.getProfileBackgroundFromProfile,
  getBadgesFromBadgesPage: mocks.getBadgesFromBadgesPage,
  getFavoriteGameFromProfile: mocks.getFavoriteGameFromProfile,
  getReviewCount: mocks.getReviewCount
}));

import { mapProfile } from "../src/steam/mapProfile.js";

describe("mapProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPlayerSummaries.mockResolvedValue({
      steamid: "76561197960287930",
      personaname: "Gabe",
      profileurl: "https://steamcommunity.com/id/gabe/",
      avatarfull: "https://example.com/avatar.jpg",
      personastate: 1,
      communityvisibilitystate: 3,
      loccountrycode: "US"
    });
    mocks.getSteamLevel.mockResolvedValue(60);
    mocks.getOwnedGames.mockResolvedValue({
      game_count: 2,
      games: [
        { appid: 10, name: "Counter-Strike", playtime_forever: 120 },
        { appid: 730, name: "CS2", playtime_forever: 6000 }
      ]
    });
    mocks.getFriendCount.mockResolvedValue(250);
    mocks.getTotalAchievements.mockResolvedValue({ unlocked: 42, total: 100 });
    mocks.getMemberSinceYear.mockResolvedValue(2003);
    mocks.getPlayerBadges.mockResolvedValue({ player_xp: 1234, player_level: 60, badgesCount: 12 });
    mocks.getReviewCount.mockResolvedValue(17);
    mocks.getProfileBadge.mockResolvedValue({ name: "Years of Service", iconUrl: "https://example.com/badge.png", xp: "500 XP" });
    mocks.getProfileBadges.mockResolvedValue([{ name: "Years of Service", iconUrl: "https://example.com/badge.png", xp: "500 XP" }]);
    mocks.getProfileBackgroundFromProfile.mockResolvedValue("https://example.com/background.jpg");
    mocks.getBadgesFromBadgesPage.mockResolvedValue([
      { id: "years of service", name: "Years of Service", iconUrl: "https://example.com/badge.png", xp: "500 XP" },
      { id: "summer sale", name: "Summer Sale", iconUrl: "https://example.com/summer.png", xp: "100 XP" }
    ]);
  });

  beforeEach(() => {
    mocks.getFavoriteGameFromProfile.mockResolvedValue(null);
  });

  it("maps public profile", async () => {
    const p = await mapProfile("76561197960287930");
    expect(p.name).toBe("Gabe");
    expect(p.profileBackgroundUrl).toBe("https://example.com/background.jpg");
    expect(p.level).toBe(60);
    expect(p.gamesCount).toBe(2);
    expect(p.reviewsCount).toBe(17);
    expect(p.favoriteGame?.name).toBe("CS2");
    expect(p.favoriteGame?.playtimeHours).toBe(100);
    expect(p.friendCode).toBe("22202");
    expect(p.isPrivate).toBe(false);
  });

  it("handles private profile partially", async () => {
    mocks.getPlayerSummaries.mockResolvedValue({
      steamid: "76561197960287930",
      personaname: "Private",
      profileurl: "https://steamcommunity.com/profiles/76561197960287930/",
      avatarfull: "https://example.com/avatar.jpg",
      personastate: 0,
      communityvisibilitystate: 1
    });
    mocks.getOwnedGames.mockResolvedValue(null);
    const p = await mapProfile("76561197960287930");
    expect(p.isPrivate).toBe(true);
    expect(p.gamesCount).toBeNull();
    expect(p.reviewsCount).toBeNull();
    expect(p.friendCode).toBe("22202");
  });

  it("uses scraped profile badge by default and exposes the badge list", async () => {
    const p = await mapProfile("76561197960287930");
    expect(p.badgeName).toBe("Years of Service");
    expect(p.badgeXp).toBe("500 XP");
    expect(p.badges).toHaveLength(1);
    expect((p as any).dlcCount).toBeUndefined();
  });

  it("prefers the profile's favorite game over the most played game", async () => {
    mocks.getFavoriteGameFromProfile.mockResolvedValue({
      name: "Metaphor: ReFantazio",
      appId: 2679460,
      playtimeHours: 153,
      artUrl: "https://example.com/metaphor.jpg",
      achievementsUnlocked: 44,
      achievementsTotal: 44
    });
    const p = await mapProfile("76561197960287930");
    expect(p.favoriteGame).toMatchObject({
      name: "Metaphor: ReFantazio",
      appId: 2679460,
      playtimeHours: 153,
      achievementsUnlocked: 44,
      achievementsTotal: 44
    });
  });

  it("can hide badges or select a specific one", async () => {
    const none = await mapProfile("76561197960287930", { badge: "none" });
    expect(none.badgeName).toBeNull();
    expect(none.badgeIconUrl).toBeNull();

    const selected = await mapProfile("76561197960287930", { badge: "Summer Sale" });
    expect(selected.badgeName).toBe("Summer Sale");
    expect(selected.badgeXp).toBe("100 XP");
  });
});
