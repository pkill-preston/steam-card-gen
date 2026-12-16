import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../src/steam/client.js", async () => {
  const actual = await vi.importActual<any>("../src/steam/client.js");
  return {
    ...actual,
    resolveVanityURL: vi.fn(async (vanity: string) => vanity === "gabe" ? "76561197960287930" : null)
  };
});

import { resolveProfileInput, extractVanity } from "../src/steam/resolve.js";

describe("resolve", () => {
  beforeEach(() => vi.clearAllMocks());

  it("extracts from full URL", () => {
    expect(extractVanity("https://steamcommunity.com/id/gabe")).toBe("gabe");
    expect(extractVanity("https://steamcommunity.com/profiles/76561197960287930/")).toBe("76561197960287930");
  });

  it("passes through steamid64", async () => {
    await expect(resolveProfileInput("76561197960287930")).resolves.toBe("76561197960287930");
  });

  it("resolves vanity", async () => {
    await expect(resolveProfileInput("gabe")).resolves.toBe("76561197960287930");
  });

  it("rejects unknown vanity", async () => {
    await expect(resolveProfileInput("nosuchuser_xyz")).rejects.toMatchObject({ status: 404 });
  });

  it("rejects bad input", async () => {
    await expect(resolveProfileInput("")).rejects.toMatchObject({ status: 400 });
  });
});
