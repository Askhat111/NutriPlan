import { usePrefs } from "../state/prefs";
import type { Macros } from "../lib/types";
import { PlateRing } from "./PlateRing";

export const MacroBars = ({ totals, targets, size = 168 }: { totals: Macros; targets: Macros; size?: number }) => {
  const { t } = usePrefs();
  const rows = [
    { label: t("macro.kcal"), v: totals.kcal, target: targets.kcal, unit: t("unit.kcal"), color: "#1FA06A" },
    { label: t("macro.protein"), v: totals.protein, target: targets.protein, unit: "g", color: "#4C6FFF" },
    { label: t("macro.fat"), v: totals.fat, target: targets.fat, unit: "g", color: "#F7B733" },
    { label: t("macro.carbs"), v: totals.carbs, target: targets.carbs, unit: "g", color: "#EE6A4D" },
  ];
  return (
    <div className="flex flex-col items-center gap-5">
      <PlateRing totals={totals} targets={targets} size={size} sub={t("unit.kcal")} label={rows.map((r) => `${r.label} ${Math.round(r.v)}/${Math.round(r.target)}`).join(", ")} />
      <ul className="w-full min-w-0 space-y-2.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
            <span className="flex-1 truncate text-ink/70 dark:text-slate-300">{r.label}</span>
            <span className="font-semibold tabular-nums">
              {Math.round(r.v)}
              <span className="font-normal text-ink/45 dark:text-slate-500"> / {Math.round(r.target)} {r.unit}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
