import "dotenv/config";
import express from "express";
import archiver from "archiver";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FORMATS, DEFAULT_FORMAT, getFormat, listFormats } from "./formats.js";
import { getLabels, isSupportedLang } from "./i18n/index.js";
import { resolveProfileInput, ResolveError } from "./steam/resolve.js";
import { renderCardPng, closeBrowser } from "./render/screenshot.js";
import { ProfileError } from "./steam/mapProfile.js";
import { getBadgesFromBadgesPage, getCache, getProfileBadges, setCache, SteamApiError } from "./steam/client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
export default app;
app.disable("x-powered-by");

const publicDir = path.resolve(process.cwd(), "public");
app.use(express.static(publicDir));

function sendError(res: express.Response, status: number, code: string, message: string) {
  res.status(status).json({ error: code, message });
}

function getProfileParam(req: express.Request): string {
  const p = req.query.profile;
  if (typeof p !== "string" || !p.trim()) throw new ResolveError("Missing 'profile' parameter", 400, "MISSING_PROFILE");
  return p.trim();
}

function getLangParam(req: express.Request): string {
  const l = typeof req.query.lang === "string" ? req.query.lang : (process.env.DEFAULT_LANG || "pt-BR");
  if (!isSupportedLang(l)) throw new ResolveError("Unsupported lang", 400, "INVALID_LANG");
  return getLabels(l).lang;
}

function getBadgeParam(req: express.Request): string {
  return typeof req.query.badge === "string" && req.query.badge.trim() ? req.query.badge.trim() : "profile";
}

app.get("/api/formats", (_req, res) => {
  res.json({ formats: listFormats(), default: DEFAULT_FORMAT });
});

app.get("/api/badges", async (req, res) => {
  try {
    const steamId64 = await resolveProfileInput(getProfileParam(req));
    const profileUrl = `https://steamcommunity.com/profiles/${steamId64}`;
    const [favorite, all] = await Promise.all([
      getProfileBadges(profileUrl),
      getBadgesFromBadgesPage(profileUrl)
    ]);
    const seen = new Set<string>();
    const badges = [...favorite, ...all].filter((b) => {
      if (seen.has(b.name)) return false;
      seen.add(b.name);
      return true;
    });
    res.json({ badges });
  } catch (err: any) {
    if (err instanceof ResolveError) return sendError(res, err.status, err.code, err.message);
    console.error(err);
    return sendError(res, 500, "INTERNAL_ERROR", "Unexpected error");
  }
});

app.get("/api/card", async (req, res) => {
  try {
    const profileInput = getProfileParam(req);
    const formatName = typeof req.query.format === "string" ? req.query.format : DEFAULT_FORMAT;
    const format = getFormat(formatName);
    if (!format) return sendError(res, 400, "UNKNOWN_FORMAT", `Format '${formatName}' is not supported.`);
    const lang = getLangParam(req);
    const badge = getBadgeParam(req);

    const steamId64 = await resolveProfileInput(profileInput);
    const cacheKey = `png:${steamId64}:${format.name}:${lang}:${badge}`;
    const cached = getCache<{ png: Buffer; partial: boolean; isPrivate: boolean }>(cacheKey);
    if (cached) {
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "public, max-age=60");
      if (cached.partial) res.setHeader("X-Card-Partial", "true");
      return res.send(cached.png);
    }

    const result = await renderCardPng(steamId64, format, lang, badge);
    setCache(cacheKey, result);
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Disposition", `inline; filename="steam-card-${format.name}.png"`);
    if (result.partial) res.setHeader("X-Card-Partial", "true");
    res.send(result.png);
  } catch (err: any) {
    if (err instanceof ResolveError) return sendError(res, err.status, err.code, err.message);
    if (err instanceof ProfileError) return sendError(res, err.status, err.code, err.message);
    if (err instanceof SteamApiError) return sendError(res, err.status || 502, err.code, err.message);
    console.error(err);
    return sendError(res, 500, "INTERNAL_ERROR", "Unexpected error");
  }
});

app.get("/api/card/zip", async (req, res) => {
  try {
    const profileInput = getProfileParam(req);
    const lang = getLangParam(req);
    const badge = getBadgeParam(req);
    const steamId64 = await resolveProfileInput(profileInput);

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="steam-cards-${steamId64}.zip"`);

    const archive = archiver("zip", { zlib: { level: 9 } });
    archive.on("error", (err) => {
      console.error(err);
      if (!res.headersSent) sendError(res, 500, "ZIP_ERROR", "Failed to build zip");
      else res.end();
    });
    archive.pipe(res);

    for (const format of listFormats()) {
      const cacheKey = `png:${steamId64}:${format.name}:${lang}:${badge}`;
      let cached = getCache<{ png: Buffer; partial: boolean; isPrivate: boolean }>(cacheKey);
      if (!cached) {
        cached = await renderCardPng(steamId64, format, lang, badge);
        setCache(cacheKey, cached);
      }
      archive.append(cached.png, { name: `steam-card-${format.name}.png` });
    }

    await archive.finalize();
  } catch (err: any) {
    if (err instanceof ResolveError) return sendError(res, err.status, err.code, err.message);
    if (err instanceof ProfileError) return sendError(res, err.status, err.code, err.message);
    if (err instanceof SteamApiError) return sendError(res, err.status || 502, err.code, err.message);
    console.error(err);
    if (!res.headersSent) return sendError(res, 500, "INTERNAL_ERROR", "Unexpected error");
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(publicDir, "index.html"));
});

export function startServer(port = Number(process.env.PORT || 3000)) {
  const server = app.listen(port, () => {
    console.log(`steam-card listening on http://localhost:${port}`);
  });

  async function shutdown() {
    await closeBrowser().catch(() => {});
    server.close(() => process.exit(0));
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  startServer();
}
