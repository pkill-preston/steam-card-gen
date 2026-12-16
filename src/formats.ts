export type LayoutMode = "wide" | "square" | "portrait" | "story";

export interface FormatPreset {
  name: string;
  width: number;
  height: number;
  ratio: string;
  layout: LayoutMode;
  use: string;
}

export const FORMATS: Record<string, FormatPreset> = {
  "ig-square": { name: "ig-square", width: 1080, height: 1080, ratio: "1:1", layout: "square", use: "Square (1:1) — Instagram and Facebook feed" },
  "ig-portrait": { name: "ig-portrait", width: 1080, height: 1350, ratio: "4:5", layout: "portrait", use: "Portrait (4:5) — Instagram and Threads feed" },
  "og-card": { name: "og-card", width: 1200, height: 630, ratio: "1.91:1", layout: "wide", use: "Landscape (1.91:1) — link previews and feeds" },
  "ig-landscape": { name: "ig-landscape", width: 1080, height: 566, ratio: "1.91:1", layout: "wide", use: "Landscape feed (1.91:1) — Instagram and Facebook" },
  desktop: { name: "desktop", width: 1920, height: 1080, ratio: "16:9", layout: "wide", use: "Desktop wallpaper (16:9)" },
  "ig-story": { name: "ig-story", width: 1080, height: 1920, ratio: "9:16", layout: "story", use: "Vertical full-screen (9:16) — Stories and Reels" },
  "pinterest-pin": { name: "pinterest-pin", width: 1000, height: 1500, ratio: "2:3", layout: "portrait", use: "Pinterest pin (2:3)" }
};

export const DEFAULT_FORMAT = "ig-square";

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
