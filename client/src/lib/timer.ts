const PATTERN = /(\d+)(?:\s*[-–]\s*\d+)?\s*(minutes?|mins?|hours?|минут[аы]?|мин|часа|часов|час|сағат)(?![a-zа-яәғқңөұүһі])/i;

export const stepMinutes = (step: string): number | null => {
  const m = PATTERN.exec(step);
  if (!m) return null;
  const value = Number(m[1]);
  return /^(hour|час|сағат)/i.test(m[2]!) ? value * 60 : value;
};

export const fmtClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
