import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, getProfileBackgroundFromProfile } from "../src/steam/client.js";

describe("getProfileBackgroundFromProfile", () => {
  beforeEach(() => {
    clearCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearCache();
  });

  it("extracts the background image from the profile page element", async () => {
    const html = `
      <div class="no_header profile_page has_profile_background"
        style="background-image: url( 'https://example.com/background.jpg?a=1&amp;b=2' );">
      </div>`;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(html)));

    await expect(getProfileBackgroundFromProfile("https://steamcommunity.com/id/gabe/"))
      .resolves.toBe("https://example.com/background.jpg?a=1&b=2");
  });

  it("returns null when the profile has no custom background", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      '<div class="no_header profile_page" style=""></div>'
    )));

    await expect(getProfileBackgroundFromProfile("https://steamcommunity.com/id/gabe"))
      .resolves.toBeNull();
  });
});
