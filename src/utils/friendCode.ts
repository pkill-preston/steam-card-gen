export const STEAM_ID64_BASE = 76561197960265728n;

export function steamId64ToFriendCode(steamId64: string): string {
  if (!/^\d{17}$/.test(steamId64)) {
    throw new Error("Invalid SteamID64");
  }
  const id = BigInt(steamId64);
  const code = id - STEAM_ID64_BASE;
  if (code < 0n) throw new Error("Invalid SteamID64");
  return code.toString();
}

export function isSteamId64(input: string): boolean {
  return /^\d{17}$/.test(input);
}
