import { useAddWater, useWater } from "../hooks/queries";
import { fmtAmount, todayIso } from "../lib/format";
import { BOTTLE_ML, GLASS_ML, loadSteps, popStep, pushStep, saveSteps } from "../lib/water";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";
import { Button, ProgressBar } from "./ui";

export const waterGoalMl = (weightKg: number | undefined): number => {
  const raw = weightKg ? weightKg * 35 : 2000;
  return Math.min(4000, Math.max(1500, Math.round(raw / 100) * 100));
};

export const WaterCard = ({ weightKg }: { weightKg?: number }) => {
  const { t, lang, units } = usePrefs();
  const toast = useToast();
  const date = todayIso();
  const { status } = useAuth();
  const scope = `${status}:${date}`;
  const water = useWater(date);
  const add = useAddWater();
  const ml = water.data ?? 0;
  const goal = waterGoalMl(weightKg);

  const drink = async (amount: number) => {
    const before = ml;
    await add.mutateAsync({ date, deltaMl: amount });
    saveSteps(scope, pushStep(loadSteps(scope), amount));
    if (before < goal && before + amount >= goal) toast.push(t("water.reached"));
  };

  const undo = async () => {
    const { delta, steps } = popStep(loadSteps(scope), ml);
    await add.mutateAsync({ date, deltaMl: delta });
    saveSteps(scope, steps);
  };

  return (
    <div className="card p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted dark:text-slate-400">{t("water.title")}</p>
          <p className="mt-3 text-3xl font-bold leading-none tabular-nums text-sky-600 dark:text-sky-400">{fmtAmount(ml, "ML", units, lang)}</p>
          <p className="mt-2 text-[13px] text-muted dark:text-slate-400">{t("water.of", { v: fmtAmount(ml, "ML", units, lang), goal: fmtAmount(goal, "ML", units, lang) })}</p>
        </div>
        <span className="text-3xl" aria-hidden="true">
          💧
        </span>
      </div>
      <div className="mt-4">
        <ProgressBar value={ml} max={goal} tone="sky" label={t("water.title")} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => drink(GLASS_ML)} disabled={add.isPending}>
          {t("water.glass")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => drink(BOTTLE_ML)} disabled={add.isPending}>
          {t("water.bottle")}
        </Button>
        <Button size="sm" variant="ghost" onClick={undo} disabled={add.isPending || ml === 0}>
          {t("water.undo")}
        </Button>
      </div>
      <p className="mt-3 text-[12px] text-muted dark:text-slate-400">{t("water.hint")}</p>
    </div>
  );
};
