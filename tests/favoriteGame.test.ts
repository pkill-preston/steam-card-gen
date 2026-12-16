import { describe, it, expect, vi, afterEach } from "vitest";
import { clearCache, getFavoriteGameFromProfile } from "../src/steam/client.js";

const profileHtml = `
  <div class="profile_customization">
    <div class="profile_customization_header">Favorite Game</div>
    <div class="profile_customization_block">
      <div class="favoritegame_showcase">
        <div class="favoritegame_showcase_game showcase_slot">
          <div class="favorite_game_cap">
            <a href="https://steamcommunity.com/app/2679460">
              <img class="game_capsule" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2679460/capsule_184x69.jpg?t=1">
            </a>
          </div>
          <div class="showcase_item_detail_title">
            <a class="whiteLink" href="https://steamcommunity.com/app/2679460">Metaphor: ReFantazio</a>
          </div>
        </div>
        <div class="showcase_stats_row">
          <div class="showcase_stat"><div class="value">153</div><div class="label">Hours played</div></div>
          <div class="showcase_stat"><div class="value">44</div><div class="label">Achievements</div></div>
        </div>
      </div>
      <div class="game_info_achievements">
        <span class="game_info_achievement_summary">
          <a class="whiteLink" href="/achievements/2679460">44 / 44 Achievements</a>
        </span>
      </div>
    </div>
  </div>
`;

describe("favorite game scraping", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearCache();
  });

  it("reads the favorite game showcase from the profile page", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => profileHtml })));
    expect(await getFavoriteGameFromProfile("https://steamcommunity.com/id/example/")).toEqual({
      name: "Metaphor: ReFantazio",
      appId: 2679460,
      playtimeHours: 153,
      artUrl: "https://steamcdn-a.akamaihd.net/steam/apps/2679460/library_hero.jpg",
      achievementsUnlocked: 44,
      achievementsTotal: 44
    });
  });

  it("returns null when no showcase is present", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => "<html></html>" })));
    expect(await getFavoriteGameFromProfile("https://steamcommunity.com/id/example/")).toBeNull();
  });
});
