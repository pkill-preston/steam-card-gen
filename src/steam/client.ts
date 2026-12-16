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

const profilePageRequests = new Map<string, Promise<string>>();

function fetchProfilePage(profileUrl: string): Promise<string> {
  const url = profileUrl.replace(/\/?$/, "/");
  const pending = profilePageRequests.get(url);
  if (pending) return pending;

  const request = fetchText(url, { cacheKey: `profile-page:${url}`, timeoutMs: 10000 })
    .finally(() => profilePageRequests.delete(url));
  profilePageRequests.set(url, request);
  return request;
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

export interface BadgeInfo {
  player_xp?: number;
  player_level?: number;
  badgesCount?: number;
  badgeXp?: number;
}

export async function getPlayerBadges(steamId64: string): Promise<BadgeInfo | null> {
  const key = requireApiKey();
  const url = `${API}/IPlayerService/GetBadges/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}`;
  try {
    const data = await fetchJson<{ response: { player_xp?: number; player_level?: number; badges?: Array<{ badgeid?: number; xp?: number }> } }>(url, { cacheKey: `badges:${steamId64}` });
    const r = data.response as any;
    if (!r) return null;
    const badges = Array.isArray(r.badges) ? r.badges : [];
    return { player_xp: r.player_xp, player_level: r.player_level, badgesCount: badges.length || undefined, badgeXp: r.player_xp };
  } catch {
    return null;
  }
}

export interface ProfileBadge {
  id?: string;
  name: string;
  iconUrl?: string;
  xp?: string;
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d)))
    .replace(/\s+/g, " ")
    .trim();
}

function pickIcon(block: string): string | undefined {
  // Steam lazy-loads badge art via data-delayed-image; src is usually a transparent gif.
  const delayed = block.match(/data-delayed-image="(https:[^"]+)"/i)?.[1];
  if (delayed) return delayed;
  const src = block.match(/<img[^>]+src="(https:[^"]+)"/i)?.[1];
  return src && !/trans(?:\.gif|parent)|spacer/i.test(src) ? src : undefined;
}

export async function getProfileBadges(profileUrl: string): Promise<ProfileBadge[]> {
  try {
    const html = await fetchProfilePage(profileUrl);
    const start = html.search(/class="favorite_badge"(?![\w-])/i);
    if (start === -1) return [];
    const end = html.indexOf("</a>", start);
    const block = html.slice(start, end === -1 ? start + 3000 : end + 4);
    const name = block.match(/class="name[^"]*"[^>]*>\s*([^<]+?)\s*<\/div>/i)?.[1];
    if (!name) return [];
    const xp = block.match(/class="xp[^"]*"[^>]*>\s*([^<]+?)\s*<\/div>/i)?.[1];
    return [{ id: "profile", name: decodeHtml(name), iconUrl: pickIcon(block), xp: xp ? decodeHtml(xp) : undefined }];
  } catch {
    return [];
  }
}

export async function getProfileBackgroundFromProfile(profileUrl: string): Promise<string | null> {
  try {
    const html = await fetchProfilePage(profileUrl);
    const profileElement = html.match(/<div\b(?=[^>]*\bclass=["'][^"']*\bprofile_page\b[^"']*["'])[^>]*>/i)?.[0];
    const style = profileElement?.match(/\bstyle=(["'])(.*?)\1/i)?.[2];
    const imageUrl = style?.match(/background-image\s*:\s*url\(\s*(['"]?)(https?:\/\/[^'")]+)\1\s*\)/i)?.[2];
    return imageUrl ? decodeHtml(imageUrl) : null;
  } catch {
    return null;
  }
}

export async function getReviewCount(profileUrl: string): Promise<number | null> {
  try {
    const url = new URL("reviews/", profileUrl.replace(/\/?$/, "/"));
    url.searchParams.set("l", "english");
    const html = await fetchText(url.toString(), { cacheKey: `profile-reviews:${url}`, timeoutMs: 10000 });

    for (const [, block] of html.matchAll(/<div class="review_stat">([\s\S]*?)<\/div>\s*<\/div>/gi)) {
      const label = decodeHtml(block.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
      if (!/products\s+reviewed/i.test(label)) continue;

      const count = block.match(/class="giantNumber ellipsis"[^>]*>\s*([\d,.]+)\s*<\/div>/i)?.[1];
      if (!count) return null;
      const parsed = Number(count.replace(/[^\d]/g, ""));
      return Number.isSafeInteger(parsed) ? parsed : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getBadgesFromBadgesPage(profileUrl: string): Promise<ProfileBadge[]> {
  try {
    const url = profileUrl.replace(/\/?$/, "/") + "badges/";
    const html = await fetchText(url, { cacheKey: `badges-page:${url}`, timeoutMs: 10000 });
    const badges: ProfileBadge[] = [];
    const rows = html.split(/class="badge_row(?:\s|")/i).slice(1);
    for (const row of rows) {
      const title = row.match(/class="badge_info_title"[^>]*>\s*([^<]+?)\s*<\/div>/i);
      if (!title) continue;
      const name = decodeHtml(title[1]);
      const iconUrl = pickIcon(row.slice(0, title.index!));
      const after = row.slice(title.index! + title[0].length);
      const xp = after.match(/<div[^>]*>\s*([\d,]+\s*XP)\s*<\/div>/i)?.[1];
      badges.push({ id: name.toLowerCase(), name, iconUrl, xp: xp ? decodeHtml(xp) : undefined });
      if (badges.length >= 24) break;
    }
    return badges;
  } catch {
    return [];
  }
}

export async function getProfileBadge(profileUrl: string): Promise<ProfileBadge | null> {
  const badges = await getProfileBadges(profileUrl);
  return badges[0] ?? null;
}

export interface FavoriteGameInfo {
  name: string;
  appId: number;
  playtimeHours: number;
  artUrl: string;
  achievementsUnlocked: number | null;
  achievementsTotal: number | null;
}

export async function getFavoriteGameFromProfile(profileUrl: string): Promise<FavoriteGameInfo | null> {
  try {
    const html = await fetchProfilePage(profileUrl);
    const start = html.search(/class="favoritegame_showcase"/i);
    if (start === -1) return null;
    const block = html.slice(start, start + 8000);
    const appId = block.match(/steamcommunity\.com\/app\/(\d+)/i)?.[1];
    const name = block.match(/class="showcase_item_detail_title"[^>]*>[\s\S]*?>\s*([^<]+?)\s*<\/a>/i)?.[1];
    if (!appId || !name) return null;
    const hours = block.match(/class="showcase_stat"[^>]*>\s*<div class="value">([\d,]+)<\/div>\s*<div class="label">Hours played<\/div>/i)?.[1];
    const achievements = block.match(/([\d,]+)\s*\/\s*([\d,]+)\s*Achievements/i);
    return {
      name: decodeHtml(name),
      appId: Number(appId),
      playtimeHours: hours ? Number(hours.replace(/,/g, "")) : 0,
      artUrl: `https://steamcdn-a.akamaihd.net/steam/apps/${appId}/library_hero.jpg`,
      achievementsUnlocked: achievements ? Number(achievements[1].replace(/,/g, "")) : null,
      achievementsTotal: achievements ? Number(achievements[2].replace(/,/g, "")) : null
    };
  } catch {
    return null;
  }
}

export async function getTotalAchievements(steamId64: string, games: OwnedGame[]): Promise<{ unlocked: number; total: number } | null> {
  // Only sample top played games to avoid rate limits
  const top = [...games].sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0)).slice(0, 5);
  if (top.length === 0) return null;
  const key = requireApiKey();
  let unlocked = 0;
  let total = 0;
  let any = false;
  for (const g of top) {
    try {
      const url = `${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamId64)}&appid=${g.appid}`;
      const data = await fetchJson<{ playerstats?: { achievements?: { achieved: number }[]; success?: boolean } }>(url, { cacheKey: `ach:${steamId64}:${g.appid}`, retries: 1, timeoutMs: 8000 });
      const ach = data.playerstats?.achievements;
      if (Array.isArray(ach)) {
        unlocked += ach.filter((a) => a.achieved === 1).length;
        total += ach.length;
        any = true;
      }
    } catch {
      // ignore per-game failures
    }
  }
  return any ? { unlocked, total } : null;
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
