import { describe, it, expect, vi, afterEach } from "vitest";
import { clearCache, getBadgesFromBadgesPage, getProfileBadges } from "../src/steam/client.js";

const profileHtml = `
  <div class="profile_header_badge">
    <a href="/badges/72" class="favorite_badge">
      <div class="favorite_badge_icon" data-tooltip-html="Golden Homo Tenta">
        <img src="https://shared.fastly.steamstatic.com/trans.gif" data-delayed-image="https://shared.fastly.steamstatic.com/community_assets/badge.png" class="badge_icon small">
      </div>
      <div class="favorite_badge_description">
        <div class="name ellipsis">Golden Homo Tenta</div>
        <div class="xp">500 XP</div>
      </div>
    </a>
  </div>
`;

const badgesHtml = `
  <div id="badge_badge_72" class="badge_row is_link">
    <div class="badge_row_inner">
      <div class="badge_info">
        <div class="badge_info_image">
          <img src="https://community.fastly.steamstatic.com/public/shared/images/trans.gif" data-delayed-image="https://community.fastly.steamstatic.com/public/images/badges/generic/YIR2026_80.png" class="badge_icon">
        </div>
        <div class="badge_info_description">
          <div class="badge_info_title">Steam Replay 2026</div>
          <div>50 XP</div>
        </div>
      </div>
    </div>
  </div>
`;

function stubFetch(html: string) {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => html })));
}

describe("badge scraping", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearCache();
  });

  it("scrapes the favorite badge from the profile page", async () => {
    stubFetch(profileHtml);
    const badges = await getProfileBadges("https://steamcommunity.com/id/example/");
    expect(badges).toEqual([{
      id: "profile",
      name: "Golden Homo Tenta",
      iconUrl: "https://shared.fastly.steamstatic.com/community_assets/badge.png",
      xp: "500 XP"
    }]);
  });

  it("scrapes badges from the badges page", async () => {
    stubFetch(badgesHtml);
    const badges = await getBadgesFromBadgesPage("https://steamcommunity.com/id/example/");
    expect(badges).toEqual([{
      id: "steam replay 2026",
      name: "Steam Replay 2026",
      iconUrl: "https://community.fastly.steamstatic.com/public/images/badges/generic/YIR2026_80.png",
      xp: "50 XP"
    }]);
  });
});
