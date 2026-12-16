export class SteamApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 502, code = "STEAM_API_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function ttlMs(): number {
  const s = Number(process.env.CACHE_TTL_SECONDS || 600);
  return Math.max(30, s) * 1000;
}

export function getCache<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function setCache<T>(key: string, value: T): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs() });
}

export function clearCache(): void {
  cache.clear();
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fetchJson<T>(url: string, opts?: { retries?: number; timeoutMs?: number; cacheKey?: string }): Promise<T> {
  const retries = opts?.retries ?? 3;
  const timeoutMs = opts?.timeoutMs ?? 10000;
  const cacheKey = opts?.cacheKey ?? url;
  const cached = getCache<T>(cacheKey);
  if (cached !== undefined) return cached;

  let lastErr: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { "User-Agent": "steam-card/1.0" } });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        lastErr = new SteamApiError(`Steam API ${res.status}`, 502);
        if (attempt < retries - 1) {
          await sleep(400 * Math.pow(2, attempt));
          continue;
        }
        throw lastErr;
      }
      if (!res.ok) {
        throw new SteamApiError(`Steam API ${res.status}`, 502);
      }
      const data = (await res.json()) as T;
      setCache(cacheKey, data);
      return data;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries - 1) {
        await sleep(400 * Math.pow(2, attempt));
        continue;
      }
    }
  }
  if (lastErr instanceof SteamApiError) throw lastErr;
  throw new SteamApiError("Steam API request failed", 502);
}

export async function fetchText(url: string, opts?: { retries?: number; timeoutMs?: number; cacheKey?: string }): Promise<string> {
  const retries = opts?.retries ?? 2;
  const timeoutMs = opts?.timeoutMs ?? 10000;
  const cacheKey = opts?.cacheKey ?? url;
  const cached = getCache<string>(cacheKey);
  if (cached !== undefined) return cached;

  let lastErr: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { "User-Agent": "steam-card/1.0" } });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setCache(cacheKey, text);
      return text;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries - 1) await sleep(300 * Math.pow(2, attempt));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Request failed");
}

export function requireApiKey(): string {
  const key = process.env.STEAM_API_KEY;
  if (!key || key === "your_key_here") {
    throw new SteamApiError("STEAM_API_KEY is not configured", 500, "MISSING_API_KEY");
  }
  return key;
}

const API = "https://api.steampowered.com";

export async function resolveVanityURL(vanity: string): Promise<string | null> {
  const key = requireApiKey();
  const url = `${API}/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(key)}&vanityurl=${encodeURIComponent(vanity)}`;
  const data = await fetchJson<{ response: { success: number; steamid?: string } }>(url, { cacheKey: `vanity:${vanity.toLowerCase()}` });
  if (data.response?.success === 1 && data.response.steamid) return data.response.steamid;
  return null;
}

export interface PlayerSummary {
  steamid: string;
  personaname: string;
  profileurl: string;
  avatarfull: string;
  personastate: number;
  communityvisibilitystate: number;
  loccountrycode?: string;
  timecreated?: number;
}

export async function getPlayerSummaries(steamId64: string): Promise<PlayerSummary | null> {
  const key = requireApiKey();
  const url = `${API}/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(key)}&steamids=${encodeURIComponent(steamId64)}`;
  const data = await fetchJson<{ response: { players: PlayerSummary[] } }>(url, { cacheKey: `summary:${steamId64}` });
  return data.response?.players?.[0] ?? null;
}

export async function getSteamLevel(steamId64: string): Promise<number | null> {
  const key = requireApiKey();
  const url = `${API}/IPlayerService/GetSteamLevel/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}`;
  try {
    const data = await fetchJson<{ response: { player_level?: number } }>(url, { cacheKey: `level:${steamId64}` });
    return typeof data.response?.player_level === "number" ? data.response.player_level : null;
  } catch {
    return null;
  }
}

export interface OwnedGame {
  appid: number;
  name?: string;
  playtime_forever: number;
  img_icon_url?: string;
  playtime_2weeks?: number;
}

export async function getOwnedGames(steamId64: string): Promise<{ game_count: number; games: OwnedGame[] } | null> {
  const key = requireApiKey();
  const url = `${API}/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}&include_appinfo=1&include_played_free_games=1`;
  try {
    const data = await fetchJson<{ response: { game_count?: number; games?: OwnedGame[] } }>(url, { cacheKey: `games:${steamId64}` });
    if (!data.response || (data.response.game_count === undefined && !data.response.games)) return null;
    return { game_count: data.response.game_count ?? data.response.games?.length ?? 0, games: data.response.games ?? [] };
  } catch {
    return null;
  }
}

export async function getFriendCount(steamId64: string): Promise<number | null> {
  const key = requireApiKey();
  const url = `${API}/ISteamUser/GetFriendList/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}&relationship=friend`;
  try {
    const data = await fetchJson<{ friendslist?: { friends?: unknown[] } }>(url, { cacheKey: `friends:${steamId64}` });
    const friends = data.friendslist?.friends;
    return Array.isArray(friends) ? friends.length : null;
  } catch {
    return null;
  }
}

export async function getPlayerBadges(steamId64: string): Promise<{ player_xp?: number; player_level?: number } | null> {
  const key = requireApiKey();
  const url = `${API}/IPlayerService/GetBadges/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}`;
  try {
    const data = await fetchJson<{ response: { player_xp?: number; player_level?: number } }>(url, { cacheKey: `badges:${steamId64}` });
    return data.response ?? null;
  } catch {
    return null;
  }
}

export async function getTotalAchievements(steamId64: string, games: OwnedGame[]): Promise<number | null> {
  // Only sample top played games to avoid rate limits
  const top = [...games].sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0)).slice(0, 5);
  if (top.length === 0) return null;
  const key = requireApiKey();
  let total = 0;
  let any = false;
  for (const g of top) {
    try {
      const url = `${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}&appid=${g.appid}`;
      const data = await fetchJson<{ playerstats?: { achievements?: { achieved: number }[]; success?: boolean } }>(url, { cacheKey: `ach:${steamId64}:${g.appid}`, retries: 1, timeoutMs: 8000 });
      const ach = data.playerstats?.achievements;
      if (Array.isArray(ach)) {
        total += ach.filter((a) => a.achieved === 1).length;
        any = true;
      }
    } catch {
      // ignore per-game failures
    }
  }
  return any ? total : null;
}

export async function getMemberSinceYear(steamId64: string): Promise<number | null> {
  const url = `https://steamcommunity.com/profiles/${encodeURIComponent(steamId64)}/?xml=1`;
  try {
    const xml = await fetchText(url, { cacheKey: `xml:${steamId64}` });
    // <memberSince>September 12, 2003</memberSince>
    const m = xml.match(/<memberSince>([^<]+)<\/memberSince>/i);
    if (!m) return null;
    const year = m[1].match(/(19|20)\d{2}/);
    return year ? Number(year[0]) : null;
  } catch {
    return null;
  }
}
