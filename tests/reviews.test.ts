import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, getReviewCount } from "../src/steam/client.js";

describe("getReviewCount", () => {
  beforeEach(() => {
    clearCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearCache();
  });

  it("scrapes the products reviewed count", async () => {
    const html = `
      <div class="review_stat">
        <div class="giantNumber ellipsis">1,234</div>
        <div class="giantNumberSubhead ellipsis">Products<br>reviewed</div>
      </div>`;
    const fetchMock = vi.fn().mockResolvedValue(new Response(html));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getReviewCount("https://steamcommunity.com/id/gabe/")).resolves.toBe(1234);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://steamcommunity.com/id/gabe/reviews/?l=english",
      expect.any(Object)
    );
  });

  it("returns zero when no products have been reviewed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(`
      <div class="review_stat">
        <div class="giantNumber ellipsis">0</div>
        <div class="giantNumberSubhead ellipsis">Products<br>reviewed</div>
      </div>`)));

    await expect(getReviewCount("https://steamcommunity.com/id/gabe")).resolves.toBe(0);
  });

  it("returns null when the count is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html></html>")));

    await expect(getReviewCount("https://steamcommunity.com/id/gabe")).resolves.toBeNull();
  });
});
