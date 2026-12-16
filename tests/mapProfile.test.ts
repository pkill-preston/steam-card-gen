import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getPlayerSummaries: vi.fn(),
  getSteamLevel: vi.fn(),
  getOwnedGames: vi.fn(),
  getFriendCount: vi.fn(),
  getTotalAchievements: vi.fn(),
  getMemberSinceYear: vi.fn()
}));

vi.mock("../src/steam/client.js", () => ({
  getPlayerSummaries: mocks.getPlayerSummaries,
  getSteamLevel: mocks.getSteamLevel,
  getOwnedGames: mocks.getOwnedGames,
  getFriendCount: mocks.getFriendCount,
  getTotalAchievements: mocks.getTotalAchievements,
  getMemberSinceYear: mocks.getMemberSinceYear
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
    mocks.getTotalAchievements.mockResolvedValue(42);
    mocks.getMemberSinceYear.mockResolvedValue(2003);
  });

  it("maps public profile", async () => {
    const p = await mapProfile("76561197960287930");
    expect(p.name).toBe("Gabe");
    expect(p.level).toBe(60);
    expect(p.gamesCount).toBe(2);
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
    expect(p.friendCode).toBe("22202");
  });
});
