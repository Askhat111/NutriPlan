import { addDays } from "./planner/dates.js";

export interface DayStat {
  date: string;
  total: number;
  eaten: number;
}

export interface Adherence {
  overallPercent: number;
  streak: number;
  daily: { date: string; total: number; eaten: number; percent: number }[];
}

export const ADHERENCE_THRESHOLD = 0.5;

export const computeAdherence = (stats: DayStat[], todayIso: string): Adherence => {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const past = stats.filter((s) => s.date <= todayIso && s.total > 0).sort((a, b) => a.date.localeCompare(b.date));
  const total = past.reduce((a, s) => a + s.total, 0);
  const eaten = past.reduce((a, s) => a + s.eaten, 0);
  const ok = (d: string): boolean => {
    const s = byDate.get(d);
    return Boolean(s && s.total > 0 && s.eaten / s.total >= ADHERENCE_THRESHOLD);
  };
  let cursor = todayIso;
  if (!ok(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (ok(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return {
    overallPercent: total === 0 ? 0 : Math.round((eaten / total) * 100),
    streak,
    daily: past.slice(-14).map((s) => ({ ...s, percent: Math.round((s.eaten / s.total) * 100) })),
  };
};
