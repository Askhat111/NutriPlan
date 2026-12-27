import type { Lang, Unit, UnitSystem } from "./types";

export const round = (n: number, d = 0): number => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

export const G_PER_OZ = 28.3495;
export const ML_PER_FLOZ = 29.5735;
export const LB_PER_KG = 2.20462;
export const CM_PER_IN = 2.54;

export const kgToLb = (kg: number): number => kg * LB_PER_KG;
export const lbToKg = (lb: number): number => lb / LB_PER_KG;
export const cmToIn = (cm: number): number => cm / CM_PER_IN;
export const inToCm = (i: number): number => i * CM_PER_IN;

export const fmtWeight = (kg: number, units: UnitSystem): string =>
  units === "imperial" ? `${round(kgToLb(kg), 1)} lb` : `${round(kg, 1)} kg`;

export const fmtHeight = (cm: number, units: UnitSystem): string => {
  if (units === "metric") return `${round(cm)} cm`;
  const totalIn = Math.round(cmToIn(cm));
  return `${Math.floor(totalIn / 12)}'${totalIn % 12}"`;
};

const UNIT_LABELS: Record<Lang, { g: string; kg: string; ml: string; l: string; pcs: string; lb: string; oz: string; floz: string }> = {
  en: { g: "g", kg: "kg", ml: "ml", l: "l", pcs: "pcs", lb: "lb", oz: "oz", floz: "fl oz" },
  ru: { g: "г", kg: "кг", ml: "мл", l: "л", pcs: "шт", lb: "фунт", oz: "унц", floz: "жидк. унц" },
  kk: { g: "г", kg: "кг", ml: "мл", l: "л", pcs: "дана", lb: "фунт", oz: "унц", floz: "сұйық унц" },
};

export const fmtAmount = (amount: number, unit: Unit, units: UnitSystem = "metric", lang: Lang = "en"): string => {
  const u = UNIT_LABELS[lang];
  if (unit === "PCS") return `${round(amount, 1)} ${u.pcs}`;
  if (unit === "G") {
    if (units === "imperial") return amount >= 454 ? `${round(amount / 453.592, 2)} ${u.lb}` : `${round(amount / G_PER_OZ, 1)} ${u.oz}`;
    return amount >= 1000 ? `${round(amount / 1000, 2)} ${u.kg}` : `${round(amount, amount < 10 ? 1 : 0)} ${u.g}`;
  }
  if (units === "imperial") return `${round(amount / ML_PER_FLOZ, 1)} ${u.floz}`;
  return amount >= 1000 ? `${round(amount / 1000, 2)} ${u.l}` : `${round(amount, amount < 10 ? 1 : 0)} ${u.ml}`;
};

export const isRuLike = (lang: Lang): boolean => lang === "ru" || lang === "kk";

export const gramsToDisplay = (grams: number, units: UnitSystem): string => fmtAmount(grams, "G", units);

export const localName = (o: { name?: string; nameRu?: string | null; title?: string; titleRu?: string | null }, lang: Lang): string => {
  if (o.title !== undefined) return isRuLike(lang) && o.titleRu ? o.titleRu : o.title;
  return isRuLike(lang) && o.nameRu ? o.nameRu : (o.name ?? "");
};

export const todayIso = (): string => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const addDaysIso = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const daysUntil = (iso: string | null): number | null => {
  if (!iso) return null;
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${todayIso()}T00:00:00Z`)) / 86400000);
};

const KK_MONTHS_LONG = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
const KK_MONTHS_SHORT = ["қаң", "ақп", "нау", "сәу", "мам", "мау", "шіл", "там", "қыр", "қаз", "қар", "жел"];
const KK_WEEKDAYS_LONG = ["жексенбі", "дүйсенбі", "сейсенбі", "сәрсенбі", "бейсенбі", "жұма", "сенбі"];
const KK_WEEKDAYS_SHORT = ["жс", "дс", "сс", "ср", "бс", "жм", "сб"];

const fmtDateKk = (iso: string, opts: Intl.DateTimeFormatOptions): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  const dateParts = [
    opts.day ? String(d.getUTCDate()) : null,
    opts.month ? (opts.month === "long" ? KK_MONTHS_LONG : KK_MONTHS_SHORT)[d.getUTCMonth()] : null,
    opts.year ? String(d.getUTCFullYear()) : null,
  ].filter((p): p is string => p !== null);
  const weekday = opts.weekday ? (opts.weekday === "long" ? KK_WEEKDAYS_LONG : KK_WEEKDAYS_SHORT)[d.getUTCDay()] : null;
  return [weekday, dateParts.join(" ")].filter((p) => p).join(", ");
};

export const fmtDate = (iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string =>
  lang === "kk" ? fmtDateKk(iso, opts) : new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export const pct = (value: number, target: number): number => (target <= 0 ? 0 : Math.round((value / target) * 100));

export const uid = (): string => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
