export const GLASS_ML = 250;
export const BOTTLE_ML = 500;

export const pushStep = (steps: number[], ml: number): number[] => [...steps, ml];

export const popStep = (steps: number[], total: number): { delta: number; steps: number[] } => ({
  delta: -Math.min(total, steps.at(-1) ?? GLASS_ML),
  steps: steps.slice(0, -1),
});

const KEY = "np_water_steps";

export const loadSteps = (scope: string): number[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { scope: string; steps: number[] } | null;
    return saved?.scope === scope ? saved.steps : [];
  } catch {
    return [];
  }
};

export const saveSteps = (scope: string, steps: number[]): void => localStorage.setItem(KEY, JSON.stringify({ scope, steps }));
