import { usePrefs } from "../state/prefs";
import type { Macros } from "../lib/types";
import { ProgressBar } from "./ui";

export const MacroBars = ({ totals, targets }: { totals: Macros; targets: Macros }) => {
  const { t } = usePrefs();
  const rows: { label: string; v: number; target: number; unit: string; tone: "brand" | "sky" | "amber" | "rose" }[] = [
    { label: t("macro.kcal"), v: totals.kcal, target: targets.kcal, unit: t("unit.kcal"), tone: "brand" },
    { label: t("macro.protein"), v: totals.protein, target: targets.protein, unit: "g", tone: "sky" },
    { label: t("macro.fat"), v: totals.fat, target: targets.fat, unit: "g", tone: "amber" },
    { label: t("macro.carbs"), v: totals.carbs, target: targets.carbs, unit: "g", tone: "rose" },
  ];
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
            <span>{r.label}</span>
            <span>
              {Math.round(r.v)} / {Math.round(r.target)} {r.unit}
            </span>
          </div>
          <ProgressBar value={r.v} max={r.target} tone={r.tone} label={r.label} />
        </div>
      ))}
    </div>
  );
};
