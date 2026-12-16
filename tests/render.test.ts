import { describe, it, expect } from "vitest";
import { renderCardHtml } from "../src/render/card.js";
import { FORMATS } from "../src/formats.js";
import en from "../src/i18n/en.json";
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.resolve(process.cwd(), "src/render/layouts.css"), "utf8");

const baseProfile = {
  steamId64: "76561198142411906",
  name: "Test User",
  avatarUrl: "https://example.com/avatar.jpg",
  profileUrl: "https://steamcommunity.com/profiles/76561198142411906/",
  countryCode: "BR",
  level: 42,
  gamesCount: 123,
  achievementsCount: 456,
  friendsCount: 78,
  memberSinceYear: 2014,
  favoriteGame: { name: "Counter-Strike 2", appId: 730, playtimeHours: 999, artUrl: "https://example.com/art.jpg" },
  friendCode: "182146178",
  isPrivate: false,
  partial: false
};

describe("renderCardHtml", () => {
  it("renders name and stats for wide layout", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS.desktop, labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("Test User");
    expect(html).toContain("Level");
    expect(html).toContain("Counter-Strike 2");
    expect(html).toContain("182146178");
    expect(html).toContain("layout-wide");
  });

  it("hides stats/favorite in banner layout", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS["x-header"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("layout-banner");
    expect(html).not.toContain("Favorite game");
    expect(html).not.toContain("Achievements");
  });

  it("uses story layout class", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS["ig-story"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("layout-story");
  });

  it("shows private notice", () => {
    const html = renderCardHtml({ profile: { ...baseProfile, isPrivate: true }, format: FORMATS.desktop, labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("Private profile");
  });
});
