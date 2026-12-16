import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser } from "playwright";
import type { FormatPreset } from "../formats.js";
import { getLabels } from "../i18n/index.js";
import { mapProfile } from "../steam/mapProfile.js";
import { makeQrDataUrl } from "../utils/qr.js";
import { renderCardHtml } from "./card.js";

let browserPromise: Promise<Browser> | null = null;
let cssCache: string | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    if (process.env.VERCEL) {
      const chromiumBinary = (await import("@sparticuz/chromium")).default;
      browserPromise = chromium.launch({
        args: chromiumBinary.args,
        executablePath: await chromiumBinary.executablePath(),
        headless: true
      });
    } else {
      browserPromise = chromium.launch({ args: ["--no-sandbox"] });
    }
  }
  return browserPromise;
}

async function getCss(): Promise<string> {
  if (cssCache) return cssCache;
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, "layouts.css"),
    path.resolve(process.cwd(), "src/render/layouts.css"),
    path.resolve(process.cwd(), "dist/render/layouts.css")
  ];
  for (const p of candidates) {
    try {
      cssCache = await fs.readFile(p, "utf8");
      return cssCache;
    } catch {
      // try next
    }
  }
  throw new Error("layouts.css not found");
}

export async function closeBrowser(): Promise<void> {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    browserPromise = null;
    if (b) await b.close().catch(() => {});
  }
}

export interface RenderResult {
  png: Buffer;
  partial: boolean;
  isPrivate: boolean;
}

export async function renderCardPng(steamId64: string, format: FormatPreset, lang: string, badge?: string): Promise<RenderResult> {
  const profile = await mapProfile(steamId64, { badge });
  const { labels } = getLabels(lang);
  const addFriendUrl = `https://s.team/p/${profile.friendCode}`;
  const qrDataUrl = await makeQrDataUrl(addFriendUrl);
  const css = await getCss();
  const html = renderCardHtml({ profile, format, labels, qrDataUrl, css });

  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: format.width, height: format.height },
    deviceScaleFactor: 1
  });
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(async () => { await (document as any).fonts?.ready; });
    await page.waitForTimeout(500);
    await page.evaluate(async () => {
      const imgs = Array.from(document.images);
      await Promise.all(imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); });
      }));
      await (document as any).fonts?.ready;
    });
    const png = await page.screenshot({ type: "png", fullPage: false });
    return { png: Buffer.from(png), partial: profile.partial, isPrivate: profile.isPrivate };
  } finally {
    await context.close();
  }
}
