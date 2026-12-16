import en from "./en.json" with { type: "json" };
import ptBR from "./pt-BR.json" with { type: "json" };

export type Lang = "en" | "pt-BR";
export type Labels = typeof en;

const dicts: Record<Lang, Labels> = {
  en,
  "pt-BR": ptBR
};

export function getLabels(lang?: string): { lang: Lang; labels: Labels } {
  const normalized = normalizeLang(lang);
  return { lang: normalized, labels: dicts[normalized] };
}

export function normalizeLang(lang?: string): Lang {
  if (!lang) return (process.env.DEFAULT_LANG === "en" ? "en" : "pt-BR");
  const l = lang.toLowerCase();
  if (l === "en" || l === "en-us" || l === "en_us") return "en";
  if (l === "pt-br" || l === "pt_br" || l === "pt") return "pt-BR";
  return "pt-BR";
}

export function isSupportedLang(lang?: string): boolean {
  if (!lang) return true;
  const l = lang.toLowerCase();
  return ["en", "en-us", "en_us", "pt-br", "pt_br", "pt"].includes(l);
}
