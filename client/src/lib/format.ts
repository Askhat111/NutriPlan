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

export const fmtAmount = (amount: number, unit: Unit, units: UnitSystem = "metric"): string => {
  if (unit === "PCS") return `${round(amount, 1)} pcs`;
  if (unit === "G") {
    if (units === "imperial") return amount >= 454 ? `${round(amount / 453.592, 2)} lb` : `${round(amount / G_PER_OZ, 1)} oz`;
    return amount >= 1000 ? `${round(amount / 1000, 2)} kg` : `${round(amount, amount < 10 ? 1 : 0)} g`;
  }
  if (units === "imperial") return `${round(amount / ML_PER_FLOZ, 1)} fl oz`;
  return amount >= 1000 ? `${round(amount / 1000, 2)} l` : `${round(amount, amount < 10 ? 1 : 0)} ml`;
};

export const gramsToDisplay = (grams: number, units: UnitSystem): string => fmtAmount(grams, "G", units);

export const localName = (o: { name?: string; nameRu?: string | null; title?: string; titleRu?: string | null }, lang: Lang): string => {
  if (o.title !== undefined) return lang === "ru" && o.titleRu ? o.titleRu : o.title;
  return lang === "ru" && o.nameRu ? o.nameRu : (o.name ?? "");
};

export const todayIso = (): string => new Date().toISOString().slice(0, 10);

export const addDaysIso = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const daysUntil = (iso: string | null): number | null => {
  if (!iso) return null;
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${todayIso()}T00:00:00Z`)) / 86400000);
};

export const fmtDate = (iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string =>
  new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export const pct = (value: number, target: number): number => (target <= 0 ? 0 : Math.round((value / target) * 100));

export const uid = (): string => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
