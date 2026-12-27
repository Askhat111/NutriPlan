import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AiDialog } from "../components/AiDialog";
import { MacroBars } from "../components/MacroBars";
import { PlanExportButtons, PlanPrint } from "../components/PlanExport";
import { AiBadge, Badge, Button, Card, EmptyState, ErrorState, Field, MacroPills, MatchBadge, Modal, PageHeader, Segmented, Skeleton, SkeletonList } from "../components/ui";
import { useAlternatives, useDeletePlan, useGeneratePlan, usePantry, usePatchMeal, usePlan, useProfile, useRegenerateDay, useSwapMeal } from "../hooks/queries";
import { mealsLabel } from "../i18n";
import { estimateCost, fmtMoney, shoppingItemGrams } from "../lib/cost";
import { fmtDate, localName, todayIso } from "../lib/format";
import { GOALS, GOAL_EMOJI, type Goal, type PlanView, type ViewMeal } from "../lib/types";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

const SLOT_TILE: Record<string, string> = { BREAKFAST: "tile-butter", LUNCH: "tile-sprout", DINNER: "tile-berry", SNACK: "tile-tomato" };
const COLORS = { kcal: "#006B5E", protein: "#3B6FD8", fat: "#D99A1E", carbs: "#E0603F" };

const SwapDialog = ({ meal, onClose }: { meal: ViewMeal | null; onClose: () => void }) => {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const alts = useAlternatives(meal?.id ?? null);
  const swap = useSwapMeal();
  const [ai, setAi] = useState(false);

  const choose = async (recipeId: string) => {
    if (!meal) return;
    try {
      await swap.mutateAsync({ mealId: meal.id, recipeId });
      toast.push(t("plan.swapped"));
      onClose();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : t("error.generic"), "error");
    }
  };

  return (
    <>
      <Modal open={Boolean(meal) && !ai} onClose={onClose} title={t("plan.swapTitle")} wide>
        <div className="space-y-3">
          <Button variant="secondary" className="w-full border-violet-200 text-violet-700 dark:border-violet-800 dark:text-violet-200" onClick={() => setAi(true)}>
            ✨ {t("plan.generateNew")}
          </Button>
          {alts.isLoading && <SkeletonList rows={4} height="h-16" />}
          {alts.isError && <ErrorState error={alts.error} onRetry={() => alts.refetch()} />}
          {alts.isSuccess && alts.data.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{t("plan.noAlternatives")}</p>}
          <ul className="space-y-2">
            {alts.data?.map((a) => (
              <li key={a.recipeId}>
                <button
                  type="button"
                  disabled={swap.isPending}
                  onClick={() => choose(a.recipeId)}
                  className="flex w-full items-center gap-3 rounded-lg border border-line p-3 text-left transition hover:border-brand-300 hover:bg-brand-50/50 dark:border-[#25322C] dark:hover:bg-brand-900/20"
                >
                  <span className="text-3xl" aria-hidden="true">
                    {a.recipe.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold">
                      <span className="truncate">{localName(a.recipe, lang)}</span>
                      {a.recipe.source === "AI" && <AiBadge />}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <MacroPills kcal={a.recipe.kcal * a.servings} protein={a.recipe.protein * a.servings} fat={a.recipe.fat * a.servings} carbs={a.recipe.carbs * a.servings} compact />
                      <span className="text-xs text-slate-500">× {a.servings}</span>
                    </span>
                  </span>
                  <MatchBadge percent={a.match} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
      <AiDialog
        open={Boolean(meal) && ai}
        onClose={() => setAi(false)}
        defaultSlot={meal?.slot}
        target={meal ? { kcal: meal.kcal, protein: meal.protein, fat: meal.fat, carbs: meal.carbs } : undefined}
        useLabel={t("plan.useThis")}
        onUse={async (r) => {
          setAi(false);
          await choose(r.recipe.id);
        }}
      />
    </>
  );
};

const MealCard = ({ meal, onSwap }: { meal: ViewMeal; onSwap: () => void }) => {
  const { t, lang } = usePrefs();
  const patch = usePatchMeal();
  const r = meal.recipe;
  return (
    <Card className={clsx("p-4 transition", meal.eaten && "opacity-70")}>
      <div className="flex items-start gap-4">
        <div className={clsx("flex h-16 w-16 shrink-0 items-center justify-center rounded-lg text-4xl", SLOT_TILE[meal.slot])} aria-hidden="true">
          {r?.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400">{t(`slot.${meal.slot}` as never)}</span>
            {meal.locked && <Badge tone="amber">🔒 {t("plan.locked")}</Badge>}
            {r?.source === "AI" && <AiBadge />}
          </div>
          {r && (
            <Link to={`/app/recipes/${r.id}`} className={clsx("mt-0.5 block font-bold leading-snug hover:text-brand-600", meal.eaten && "line-through")}>
              {localName(r, lang)}
            </Link>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <MacroPills kcal={meal.kcal} protein={meal.protein} fat={meal.fat} carbs={meal.carbs} />
            <span className="text-xs text-slate-500">
              {t("plan.servings")}: {meal.servings}
            </span>
            <MatchBadge percent={meal.matchPercent} />
          </div>
          {meal.missing.length > 0 && (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              🛒 {t("plan.missing")}: {meal.missing.map((m) => localName(m, lang)).join(", ")}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 dark:border-[#25322C]">
        <Button size="sm" variant="secondary" onClick={onSwap} disabled={meal.locked}>
          🔄 {t("plan.swap")}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => patch.mutate({ mealId: meal.id, patch: { locked: !meal.locked } })} aria-pressed={meal.locked}>
          {meal.locked ? "🔓" : "🔒"} {meal.locked ? t("plan.unlock") : t("plan.lock")}
        </Button>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={meal.eaten} onChange={(e) => patch.mutate({ mealId: meal.id, patch: { eaten: e.target.checked } })} />
          {t("plan.eaten")}
        </label>
      </div>
    </Card>
  );
};

const DayChart = ({ plan, dayIndex }: { plan: PlanView; dayIndex: number }) => {
  const { t } = usePrefs();
  const day = plan.days.find((d) => d.dayIndex === dayIndex);
  if (!day) return null;
  const data = [
    { name: t("macro.protein"), planned: Math.round(day.totals.protein), target: plan.targets.protein, fill: COLORS.protein },
    { name: t("macro.fat"), planned: Math.round(day.totals.fat), target: plan.targets.fat, fill: COLORS.fat },
    { name: t("macro.carbs"), planned: Math.round(day.totals.carbs), target: plan.targets.carbs, fill: COLORS.carbs },
  ];
  return (
    <div className="h-64 w-full" role="img" aria-label={t("plan.chartDay")}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b833" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} unit={t("unit.G")} />
          <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 8px 24px rgba(0,0,0,.12)" }} />
          <Legend />
          <Bar dataKey="planned" name={t("plan.planned")} fill={COLORS.kcal} radius={[6, 6, 0, 0]} />
          <Bar dataKey="target" name={t("plan.target")} fill="#cbd5e1" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

const WeekChart = ({ plan }: { plan: PlanView }) => {
  const { t, lang } = usePrefs();
  const data = plan.days.map((d) => ({
    name: fmtDate(d.date, lang, { weekday: "short", day: "numeric" }),
    kcal: Math.round(d.totals.kcal),
    protein: Math.round((d.totals.protein / plan.targets.protein) * 100),
    fat: Math.round((d.totals.fat / plan.targets.fat) * 100),
    carbs: Math.round((d.totals.carbs / plan.targets.carbs) * 100),
  }));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-600 dark:text-slate-300">{t("plan.weekKcal")}</h3>
        <div className="h-64" role="img" aria-label={t("plan.weekKcal")}>
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b833" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 8px 24px rgba(0,0,0,.12)" }} />
              <ReferenceLine y={plan.targets.kcal} stroke="#64748b" strokeDasharray="5 4" label={{ value: t("plan.target"), fontSize: 11, fill: "#64748b", position: "insideTopRight" }} />
              <Bar dataKey="kcal" name={t("macro.kcal")} fill={COLORS.kcal} radius={[6, 6, 0, 0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-600 dark:text-slate-300">{t("plan.weekMacros")}</h3>
        <div className="h-64" role="img" aria-label={t("plan.weekMacros")}>
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b833" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 8px 24px rgba(0,0,0,.12)" }} />
              <Legend />
              <ReferenceLine y={100} stroke="#64748b" strokeDasharray="5 4" />
              <Line type="monotone" dataKey="protein" name={t("macro.protein")} stroke={COLORS.protein} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="fat" name={t("macro.fat")} stroke={COLORS.fat} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="carbs" name={t("macro.carbs")} stroke={COLORS.carbs} strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

const Generator = ({ onDone, defaults }: { onDone: () => void; defaults: { goal: Goal; mealsPerDay: number } }) => {
  const { t } = usePrefs();
  const toast = useToast();
  const gen = useGeneratePlan();
  const [goal, setGoal] = useState<Goal>(defaults.goal);
  const [days, setDays] = useState(7);
  const [meals, setMeals] = useState(defaults.mealsPerDay);
  const [pantryOnly, setPantryOnly] = useState(false);
  const [startDate, setStartDate] = useState(todayIso());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await gen.mutateAsync({ goal, days, mealsPerDay: meals, pantryOnly, startDate });
      toast.push(t("plan.created"));
      onDone();
    } catch (err) {
      toast.push(err instanceof Error ? err.message : t("error.generic"), "error");
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={submit} className="space-y-5">
        <h2 className="text-lg font-bold">{t("plan.generator")}</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <Field label={t("profile.goal")} htmlFor="g-goal">
            <select id="g-goal" className="input" value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {GOAL_EMOJI[g]} {t(`goal.${g}` as never)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`${t("plan.days")}: ${days}`} htmlFor="g-days">
            <input id="g-days" type="range" min={1} max={14} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full accent-brand-600" aria-valuetext={`${days}`} />
          </Field>
          <Field label={t("profile.meals")} htmlFor="g-meals">
            <select id="g-meals" className="input" value={meals} onChange={(e) => setMeals(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("plan.startDate")} htmlFor="g-start">
            <input id="g-start" type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
        </div>
        <fieldset>
          <legend className="label">{t("plan.mode")}</legend>
          <Segmented
            label={t("plan.mode")}
            value={pantryOnly ? "pantry" : "shop"}
            onChange={(v) => setPantryOnly(v === "pantry")}
            options={[
              { value: "shop", label: `🛒 ${t("plan.allowShopping")}` },
              { value: "pantry", label: `🧺 ${t("plan.pantryOnly")}` },
            ]}
          />
          <p className="mt-2 text-xs text-slate-500">{pantryOnly ? t("plan.pantryOnlyHint") : t("plan.allowShoppingHint")}</p>
        </fieldset>
        <Button type="submit" loading={gen.isPending} className="w-full sm:w-auto">
          ✨ {t("plan.generate")}
        </Button>
      </form>
    </Card>
  );
};

export default function PlanPage() {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const profile = useProfile();
  const plan = usePlan();
  const pantry = usePantry();
  const regen = useRegenerateDay();
  const del = useDeletePlan();
  const [showForm, setShowForm] = useState(false);
  const [dayIndex, setDayIndex] = useState(0);
  const [swapMeal, setSwapMeal] = useState<string | null>(null);

  useEffect(() => {
    if (plan.data) {
      const idx = plan.data.days.findIndex((d) => d.date === todayIso());
      setDayIndex((cur) => (cur < plan.data!.days.length ? (idx >= 0 && cur === 0 ? idx : cur) : 0));
    }
  }, [plan.data?.id, plan.data?.days.length]);

  const day = useMemo(() => plan.data?.days.find((d) => d.dayIndex === dayIndex), [plan.data, dayIndex]);
  const swapTarget = day?.meals.find((m) => m.id === swapMeal) ?? null;

  if (profile.isLoading || plan.isLoading) return <SkeletonList rows={3} height="h-40" />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  if (!profile.data?.profile) {
    return (
      <EmptyState
        emoji="📝"
        title={t("plan.needProfile")}
        text={t("plan.needProfileText")}
        action={
          <Link to="/app/profile" className="btn-primary">
            {t("dash.setupProfile")}
          </Link>
        }
      />
    );
  }

  const p = profile.data.profile;
  const view = plan.data;

  return (
    <>
    {view && <PlanPrint plan={view} />}
    <div className={clsx("space-y-6", view && "no-print")}>
      <PageHeader
        title={t("plan.title")}
        subtitle={view ? `${GOAL_EMOJI[view.goal]} ${t(`goal.${view.goal}` as never)} · ${view.days.length} ${t("plan.daysShort")} · ${view.mealsPerDay} ${mealsLabel(lang, view.mealsPerDay)}` : t("plan.subtitle")}
        actions={
          view && (
            <>
              <Button variant="secondary" onClick={() => setShowForm((s) => !s)}>
                ✨ {t("plan.newPlan")}
              </Button>
              <Link to="/app/shopping" className="btn-secondary">
                🛒 {t("nav.shopping")} ({view.shopping.length})
              </Link>
              <PlanExportButtons plan={view} />
            </>
          )
        }
      />

      {(!view || showForm) && <Generator defaults={{ goal: p.goal, mealsPerDay: p.mealsPerDay }} onDone={() => { setShowForm(false); setDayIndex(0); }} />}
      {plan.isError && <ErrorState error={plan.error} onRetry={() => plan.refetch()} />}
      {!view && !plan.isError && <EmptyState emoji="📅" title={t("plan.empty")} text={t("plan.emptyText")} />}

      {view && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-semibold text-slate-400">{t("plan.pantryUsage")}</p>
              <p className="mt-1 text-3xl font-extrabold text-brand-600">{view.pantryUsagePercent}%</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-slate-400">{t("plan.avgKcal")}</p>
              <p className="mt-1 text-3xl font-extrabold">
                {Math.round(view.weeklyTotals.kcal / view.days.length)} <span className="text-sm font-medium text-slate-400">/ {Math.round(view.targets.kcal)}</span>
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-slate-400">{t("plan.toBuy")}</p>
              <p className="mt-1 text-3xl font-extrabold">{view.shopping.length}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold text-slate-400">{t("plan.costToBuy")}</p>
              <p className="mt-1 text-3xl font-extrabold">{fmtMoney(estimateCost(view.shopping.map((s) => ({ category: s.category, grams: shoppingItemGrams(s) }))), lang)}</p>
              <p className="mt-1 text-[11px] text-slate-400">{t("cost.note")}</p>
            </Card>
          </div>
          {(pantry.data ?? []).length === 0 && (
            <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
              {t("plan.emptyPantryHint")}{" "}
              <Link to="/app/pantry" className="font-semibold underline">
                {t("nav.pantry")}
              </Link>
            </p>
          )}

          <div className="-mx-4 overflow-x-auto px-4 pb-1" role="tablist" aria-label={t("plan.days")}>
            <div className="flex gap-2">
              {view.days.map((d) => {
                const diff = Math.abs(d.totals.kcal - view.targets.kcal) / view.targets.kcal;
                const eaten = d.meals.filter((m) => m.eaten).length;
                return (
                  <button
                    key={d.dayIndex}
                    role="tab"
                    aria-selected={d.dayIndex === dayIndex}
                    type="button"
                    onClick={() => setDayIndex(d.dayIndex)}
                    className={clsx(
                      "flex min-w-[4.5rem] flex-col items-center rounded-lg border px-3 py-2.5 transition",
                      d.dayIndex === dayIndex ? "border-brand-600 bg-brand-600 text-white " : "border-line bg-white hover:border-brand-300 dark:border-[#25322C] dark:bg-slate-900",
                    )}
                  >
                    <span className="text-xs font-semibold opacity-80">{fmtDate(d.date, lang, { weekday: "short" })}</span>
                    <span className="text-lg font-bold">{fmtDate(d.date, lang, { day: "numeric" })}</span>
                    <span className={clsx("mt-1 h-1.5 w-1.5 rounded-full", diff <= 0.05 ? "bg-emerald-300" : "bg-amber-300")} aria-hidden="true" />
                    <span className="text-[10px] opacity-80">{eaten}/{d.meals.length}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {day && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">{fmtDate(day.date, lang, { weekday: "long", day: "numeric", month: "long" })}</h2>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={regen.isPending}
                    onClick={async () => {
                      try {
                        await regen.mutateAsync(day.dayIndex);
                        toast.push(t("plan.regenerated"));
                      } catch (e) {
                        toast.push(e instanceof Error ? e.message : t("error.generic"), "error");
                      }
                    }}
                  >
                    🔁 {t("plan.regenDay")}
                  </Button>
                </div>
                {regen.isPending ? (
                  <div className="space-y-3">
                    {day.meals.map((m) => (
                      <Skeleton key={m.id} className="h-36" />
                    ))}
                  </div>
                ) : day.meals.length === 0 ? (
                  <EmptyState emoji="🍽️" title={t("plan.dayEmpty")} text={t("plan.dayEmptyText")} />
                ) : (
                  day.meals.map((m) => <MealCard key={m.id} meal={m} onSwap={() => setSwapMeal(m.id)} />)
                )}
              </div>
              <aside className="space-y-4">
                <Card className="p-5">
                  <h3 className="mb-4 font-bold">{t("plan.dayTotals")}</h3>
                  <MacroBars totals={day.totals} targets={view.targets} />
                </Card>
                <Card className="p-5">
                  <h3 className="mb-2 font-bold">{t("plan.chartDay")}</h3>
                  <DayChart plan={view} dayIndex={dayIndex} />
                </Card>
              </aside>
            </div>
          )}

          <Card className="p-5">
            <h2 className="mb-4 text-lg font-bold">{t("plan.weekly")}</h2>
            <WeekChart plan={view} />
          </Card>

          <div className="flex justify-end">
            <Button
              variant="ghost"
              onClick={async () => {
                if (window.confirm(t("plan.deleteConfirm"))) {
                  await del.mutateAsync();
                  toast.push(t("plan.deleted"));
                }
              }}
            >
              🗑 {t("plan.delete")}
            </Button>
          </div>
        </>
      )}

      <SwapDialog meal={swapTarget} onClose={() => setSwapMeal(null)} />
    </div>
    </>
  );
}
