import { en, type Keys } from "./en";
import { ru } from "./ru";
import type { Lang } from "../lib/types";

export type { Keys };

const dicts: Record<Lang, Record<Keys, string>> = { en, ru };

export const translate = (lang: Lang, key: Keys, vars?: Record<string, string | number>): string => {
  let s = dicts[lang][key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

export const detectLang = (): Lang => {
  const saved = localStorage.getItem("np_lang");
  if (saved === "en" || saved === "ru") return saved;
  return navigator.language?.toLowerCase().startsWith("ru") ? "ru" : "en";
};
