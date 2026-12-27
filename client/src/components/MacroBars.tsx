import { usePrefs } from "../state/prefs";
import type { Macros } from "../lib/types";
import { ProgressBar } from "./ui";

export const MacroBars = ({ totals, targets }: { totals: Macros; targets: Macros; size?: number }) => {
  const { t } = usePrefs();
  const rows: { label: string; v: number; target: number; unit: string; tone: "brand" | "sky" | "amber" | "rose" }[] = [
    { label: t("macro.kcal"), v: totals.kcal, target: targets.kcal, unit: t("unit.kcal"), tone: "brand" },
    { label: t("macro.protein"), v: totals.protein, target: targets.protein, unit: t("unit.G"), tone: "sky" },
    { label: t("macro.fat"), v: totals.fat, target: targets.fat, unit: t("unit.G"), tone: "amber" },
    { label: t("macro.carbs"), v: totals.carbs, target: targets.carbs, unit: t("unit.G"), tone: "rose" },
  ];
  return (
    <div className="space-y-3.5">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span className="text-muted dark:text-slate-400">{r.label}</span>
            <span className="font-semibold tabular-nums">
              {Math.round(r.v)}
              <span className="font-normal text-muted dark:text-slate-500"> / {Math.round(r.target)} {r.unit}</span>
            </span>
          </div>
          <ProgressBar value={r.v} max={r.target} tone={r.tone} label={r.label} />
        </div>
      ))}
    </div>
  );
};
