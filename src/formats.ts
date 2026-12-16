export type LayoutMode = "wide" | "square" | "portrait" | "story" | "banner";

export interface FormatPreset {
  name: string;
  width: number;
  height: number;
  ratio: string;
  layout: LayoutMode;
  use: string;
}

export const FORMATS: Record<string, FormatPreset> = {
  "ig-portrait": { name: "ig-portrait", width: 1080, height: 1350, ratio: "4:5", layout: "portrait", use: "Instagram and Threads feed posts" },
  "ig-square": { name: "ig-square", width: 1080, height: 1080, ratio: "1:1", layout: "square", use: "Instagram and Facebook feed posts" },
  "ig-story": { name: "ig-story", width: 1080, height: 1920, ratio: "9:16", layout: "story", use: "Instagram Stories, Reels, TikTok" },
  "fb-post": { name: "fb-post", width: 1200, height: 630, ratio: "1.91:1", layout: "wide", use: "Facebook and LinkedIn link posts" },
  "x-post": { name: "x-post", width: 1600, height: 900, ratio: "16:9", layout: "wide", use: "X / Twitter posts with images" },
  "x-header": { name: "x-header", width: 1500, height: 500, ratio: "3:1", layout: "banner", use: "X / Twitter profile banner" },
  "linkedin-banner": { name: "linkedin-banner", width: 1584, height: 396, ratio: "4:1", layout: "banner", use: "LinkedIn profile banner" },
  "og-card": { name: "og-card", width: 1200, height: 630, ratio: "1.91:1", layout: "wide", use: "Website share cards (Open Graph)" },
  "desktop": { name: "desktop", width: 1920, height: 1080, ratio: "16:9", layout: "wide", use: "Original card size, wallpapers" },
  "ig-landscape": { name: "ig-landscape", width: 1080, height: 566, ratio: "1.91:1", layout: "wide", use: "Instagram landscape posts" },
  "fb-square": { name: "fb-square", width: 1080, height: 1080, ratio: "1:1", layout: "square", use: "Facebook square posts" },
  "x-square": { name: "x-square", width: 1200, height: 1200, ratio: "1:1", layout: "square", use: "X / Twitter square posts" },
  "linkedin-post": { name: "linkedin-post", width: 1200, height: 627, ratio: "1.91:1", layout: "wide", use: "LinkedIn posts" },
  "pinterest-pin": { name: "pinterest-pin", width: 1000, height: 1500, ratio: "2:3", layout: "portrait", use: "Pinterest pins" },
  "youtube-thumb": { name: "youtube-thumb", width: 1280, height: 720, ratio: "16:9", layout: "wide", use: "YouTube thumbnails" }
};

export const DEFAULT_FORMAT = "desktop";

export function getFormat(name?: string): FormatPreset | undefined {
  if (!name) return FORMATS[DEFAULT_FORMAT];
  return FORMATS[name];
}

export function listFormats(): FormatPreset[] {
  return Object.values(FORMATS);
}

export function formatListText(): string {
  const header = "name\t\tsize\t\tratio\tlayout\tuse";
  const rows = listFormats().map((f) => `${f.name.padEnd(16)}\t${f.width}x${f.height}\t${f.ratio}\t${f.layout}\t${f.use}`);
  return [header, ...rows].join("\n");
}

if (process.argv.includes("--list")) {
  console.log(formatListText());
}
