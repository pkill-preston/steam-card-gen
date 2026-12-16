import { describe, it, expect } from "vitest";
import { renderCardHtml } from "../src/render/card.js";
import { FORMATS } from "../src/formats.js";
import en from "../src/i18n/en.json";
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.resolve(process.cwd(), "src/render/layouts.css"), "utf8");

const baseProfile = {
  steamId64: "76561198142411906",
  vanity: "testuser",
  name: "Test User",
  avatarUrl: "https://example.com/avatar.jpg",
  profileBackgroundUrl: null,
  profileUrl: "https://steamcommunity.com/profiles/76561198142411906/",
  countryCode: "BR",
  personaState: 0,
  level: 42,
  xp: 100,
  badgesCount: 6,
  badgeName: "New Moon",
  badgeIconUrl: null,
  badgeXp: "500 XP",
  gamesCount: 123,
  reviewsCount: 4,
  achievementsUnlocked: 456,
  achievementsTotal: 900,
  friendsCount: 78,
  memberSinceYear: 2014,
  favoriteGame: { name: "Counter-Strike 2", appId: 730, playtimeHours: 999, artUrl: "https://example.com/art.jpg", achievementsUnlocked: 12, achievementsTotal: 77 },
  friendCode: "182146178",
  isPrivate: false,
  partial: false
};

describe("renderCardHtml", () => {
  it("renders name and stats for wide layout", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("Test User");
    expect(html).toContain("Level");
    expect(html).toContain("Counter-Strike 2");
    expect(html).toContain("182146178");
    expect(html).toContain("layout-wide");
    expect(html).toContain("@testuser");
  });

  it("shows favorite game details without a years number in member since", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).not.toContain("member-num");
    expect(html).toContain("Member since 2014");
    expect(html).toContain("999 h played");
    expect(html).toContain("12/77");
    expect(html).not.toContain('<div class="fav-ribbon">');
  });

  it("shows the achievement seal only when all achievements are unlocked", () => {
    const complete = renderCardHtml({
      profile: { ...baseProfile, favoriteGame: { ...baseProfile.favoriteGame, achievementsUnlocked: 77, achievementsTotal: 77 } },
      format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css
    });
    expect(complete).toContain('<div class="fav-ribbon">');
    expect(complete).toContain("with-ribbon");
    const none = renderCardHtml({
      profile: { ...baseProfile, favoriteGame: { ...baseProfile.favoriteGame, achievementsUnlocked: null, achievementsTotal: null } },
      format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css
    });
    expect(none).not.toContain('<div class="fav-ribbon">');
  });

  it("renders stats and favorite in square layout", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS["ig-square"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("layout-square");
    expect(html).toContain("Counter-Strike 2");
    expect(html).toContain(">123<");
  });

  it("uses story layout class", () => {
    const html = renderCardHtml({ profile: baseProfile, format: FORMATS["ig-story"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("layout-story");
  });

  it("uses the supplied Steam logo lockup and symbol assets", () => {
    const wide = renderCardHtml({
      profile: baseProfile, format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css
    });
    const compact = renderCardHtml({
      profile: baseProfile, format: FORMATS["ig-square"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css
    });
    expect(wide).toContain('class="steam-logo-full"');
    expect(compact).toContain('class="steam-logo-mark"');
    expect(compact).toContain('class="brand-name">STEAM</span>');
  });

  it("uses the Steam profile background behind the card", () => {
    const profileBackgroundUrl = "https://example.com/profile-background.jpg";
    const html = renderCardHtml({
      profile: { ...baseProfile, profileBackgroundUrl },
      format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css
    });
    expect(html).toContain(`background-image:url(${profileBackgroundUrl})`);
    expect(html).toContain(`background-image:url(${baseProfile.favoriteGame.artUrl})`);
  });

  it("shows private notice", () => {
    const html = renderCardHtml({ profile: { ...baseProfile, isPrivate: true }, format: FORMATS["og-card"], labels: en as any, qrDataUrl: "data:image/png;base64,xx", css });
    expect(html).toContain("Private profile");
  });
});
