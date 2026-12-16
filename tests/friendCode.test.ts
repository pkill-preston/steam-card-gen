import { describe, it, expect } from "vitest";
import { steamId64ToFriendCode, isSteamId64 } from "../src/utils/friendCode.js";

describe("friendCode", () => {
  it("converts SteamID64 to friend code", () => {
    expect(steamId64ToFriendCode("76561198142411906")).toBe("182146178");
  });

  it("handles base id", () => {
    expect(steamId64ToFriendCode("76561197960265728")).toBe("0");
  });

  it("validates steamid64", () => {
    expect(isSteamId64("76561198142411906")).toBe(true);
    expect(isSteamId64("123")).toBe(false);
    expect(isSteamId64("abc")).toBe(false);
  });

  it("throws on invalid", () => {
    expect(() => steamId64ToFriendCode("123")).toThrow();
  });
});
