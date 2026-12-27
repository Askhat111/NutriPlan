import { en, type Keys } from "./en";
import { kk } from "./kk";
import { ru } from "./ru";
import type { Lang } from "../lib/types";

export type { Keys };

const dicts: Record<Lang, Record<Keys, string>> = { en, ru, kk };

export const translate = (lang: Lang, key: Keys, vars?: Record<string, string | number>): string => {
  let s = dicts[lang][key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

export const mealsLabel = (lang: Lang, count: number): string => {
  const form = new Intl.PluralRules(lang).select(count);
  return translate(lang, form === "one" ? "plan.mealsOne" : form === "few" ? "plan.mealsFew" : "plan.mealsShort");
};

export const detectLang = (): Lang => {
  const saved = localStorage.getItem("np_lang");
  if (saved === "en" || saved === "ru" || saved === "kk") return saved;
  const nav = navigator.language?.toLowerCase() ?? "";
  if (nav.startsWith("kk")) return "kk";
  return nav.startsWith("ru") ? "ru" : "en";
};
