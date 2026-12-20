export type UnitCode = "G" | "ML" | "PCS";

export const toGrams = (quantity: number, unit: UnitCode, gramsPerPiece?: number | null): number =>
  unit === "PCS" ? quantity * (gramsPerPiece && gramsPerPiece > 0 ? gramsPerPiece : 100) : quantity;

export const fromGrams = (grams: number, unit: UnitCode, gramsPerPiece?: number | null): number =>
  unit === "PCS" ? grams / (gramsPerPiece && gramsPerPiece > 0 ? gramsPerPiece : 100) : grams;

export const defaultUnit = (product: { category: string; gramsPerPiece?: number | null }): UnitCode => {
  if (product.category === "beverages" || product.category === "oils") return "ML";
  if (product.gramsPerPiece && product.gramsPerPiece >= 30) return "PCS";
  return "G";
};

export const round1 = (n: number): number => Math.round(n * 10) / 10;
export const round0 = (n: number): number => Math.round(n);
export const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
