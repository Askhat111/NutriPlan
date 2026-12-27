import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FavoriteButton, tagKey } from "../components/RecipeCard";
import { StepTimer, useStepTimers } from "../components/StepTimers";
import { AiBadge, Badge, Button, Card, Disclaimer, ErrorState, Field, MacroPills, MatchBadge, Modal, Skeleton } from "../components/ui";
import { useCook, useDeleteRecipe, useRecipe, useRecipeMatch, useUpdateRecipe } from "../hooks/queries";
import { estimateCost, fmtMoney } from "../lib/cost";
import { fmtAmount, localName, round } from "../lib/format";
import { stepMinutes } from "../lib/timer";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

const CookingMode = ({ steps, title, onClose, onFinish }: { steps: string[]; title: string; onClose: () => void; onFinish: () => void }) => {
  const { t } = usePrefs();
  const [i, setI] = useState(0);
  const timers = useStepTimers();
  const minutes = stepMinutes(steps[i] ?? "");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((v) => Math.min(steps.length - 1, v + 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length, onClose]);
  const last = i === steps.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white p-4 dark:bg-slate-950 sm:p-8" role="dialog" aria-modal="true" aria-label={t("recipe.cookingMode")}>
      <div className="flex items-center justify-between">
        <p className="font-bold">{title}</p>
        <Button variant="ghost" onClick={onClose} aria-label={t("common.cancel")}>
          ✕
        </Button>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1}>
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${((i + 1) / steps.length) * 100}%` }} />
      </div>
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center text-center">
        <p className="mb-4 text-sm font-semibold text-brand-600">
          {t("recipe.step")} {i + 1} / {steps.length}
        </p>
        <p className="text-2xl font-semibold leading-relaxed sm:text-3xl" aria-live="polite">
          {steps[i]}
        </p>
        {minutes !== null && (
          <div className="mt-6">
            <StepTimer minutes={minutes} left={timers.left(i)} onStart={() => timers.start(i, minutes)} onStop={() => timers.stop(i)} />
          </div>
        )}
      </div>
      <div className="mx-auto flex w-full max-w-2xl gap-3">
        <Button variant="secondary" className="flex-1 py-4" disabled={i === 0} onClick={() => setI(i - 1)}>
          ← {t("recipe.prev")}
        </Button>
        {last ? (
          <Button className="flex-1 py-4" onClick={onFinish}>
            ✅ {t("recipe.finish")}
          </Button>
        ) : (
          <Button className="flex-1 py-4" onClick={() => setI(i + 1)}>
            {t("recipe.next")} →
          </Button>
        )}
      </div>
    </div>
  );
};

export default function RecipeDetailPage() {
  const { id } = useParams();
  const { t, lang, units } = usePrefs();
  const toast = useToast();
  const nav = useNavigate();
  const q = useRecipe(id);
  const cook = useCook();
  const del = useDeleteRecipe();
  const update = useUpdateRecipe();
  const [servings, setServings] = useState<number | null>(null);
  const [cooking, setCooking] = useState(false);
  const [confirmCook, setConfirmCook] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editSteps, setEditSteps] = useState("");

  const r = q.data?.recipe;
  const n = servings ?? r?.servings ?? 1;
  const match = useRecipeMatch(id, n);
  const factor = r ? n / r.servings : 1;
  const steps = (lang === "ru" ? r?.stepsRu : lang === "kk" ? r?.stepsKk : null) ?? r?.steps ?? [];
  const editable = r && r.source !== "SEED" && r.ownerId !== null;

  const total = useMemo(() => (r ? { kcal: r.kcal * n, protein: r.protein * n, fat: r.fat * n, carbs: r.carbs * n } : null), [r, n]);

  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.isError || !r || !total) return <ErrorState error={q.error ?? new Error("not found")} onRetry={() => q.refetch()} />;

  const doCook = async () => {
    try {
      await cook.mutateAsync({ recipeId: r.id, servings: n });
      toast.push(t("recipe.cooked"));
      setConfirmCook(false);
      setCooking(false);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : t("error.generic"), "error");
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/app/recipes" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
        ← {t("nav.recipes")}
      </Link>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-6 p-5 sm:flex-row sm:p-6">
          <div className="flex h-32 w-32 shrink-0 items-center justify-center self-start rounded-3xl bg-gradient-to-br from-brand-50 to-emerald-100 text-7xl dark:from-brand-900/40 dark:to-slate-800" aria-hidden="true">
            {r.emoji}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {r.source === "AI" && <AiBadge />}
              {r.cuisine && <Badge tone="blue">{r.cuisine}</Badge>}
              {r.tags.map((x) => {
                const k = tagKey(x);
                return k ? (
                  <Badge key={x} tone="green">
                    {t(k)}
                  </Badge>
                ) : null;
              })}
            </div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-extrabold leading-tight">{localName(r, lang)}</h1>
              <FavoriteButton id={r.id} active={q.data!.favorite} />
            </div>
            {r.description && <p className="text-slate-600 dark:text-slate-300">{r.description}</p>}
            <p className="text-sm text-slate-500">
              ⏱ {r.timeMinutes} {t("unit.min")}
            </p>
            <div>
              <p className="mb-1 text-xs font-semibold text-slate-400">{t("recipe.totalFor", { n })}</p>
              <MacroPills kcal={total.kcal} protein={total.protein} fat={total.fat} carbs={total.carbs} />
              {r.nutrients && (
                <p className="mt-2 text-xs text-slate-500" title={t("nutrients.note")}>
                  {t("nutrients.line", { fiber: round(r.nutrients.fiber * n, 1), sugar: round(r.nutrients.sugar * n, 1), salt: round(r.nutrients.salt * n, 1) })}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={() => setCooking(true)} disabled={r.steps.length === 0}>
                👩‍🍳 {t("recipe.startCooking")}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmCook(true)}>
                🍽 {t("recipe.cookDeduct")}
              </Button>
              {editable && (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditTitle(r.title);
                      setEditSteps(r.steps.join("\n"));
                      setEditing(true);
                    }}
                  >
                    ✏️ {t("recipe.edit")}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      if (window.confirm(t("recipe.deleteConfirm"))) {
                        await del.mutateAsync(r.id);
                        nav("/app/recipes");
                      }
                    }}
                  >
                    🗑 {t("common.delete")}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="space-y-4 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">{t("recipe.ingredients")}</h2>
            {match.data && <MatchBadge percent={match.data.matchPercent} />}
          </div>
          <p className="text-sm text-slate-500" title={t("cost.note")}>
            {t("recipe.cost")} {fmtMoney(estimateCost(r.ingredients.map((i) => ({ category: i.category, grams: i.grams * factor }))) / n, lang)} {t("cost.perServing")}
          </p>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">{t("recipe.servings")}</span>
            <div className="inline-flex items-center rounded-lg border border-line dark:border-[#25322C]">
              <button type="button" className="h-9 w-9 text-lg font-bold" onClick={() => setServings(Math.max(1, n - 1))} aria-label={t("recipe.fewer")}>
                −
              </button>
              <span className="w-8 text-center font-bold" aria-live="polite">
                {n}
              </span>
              <button type="button" className="h-9 w-9 text-lg font-bold" onClick={() => setServings(Math.min(20, n + 1))} aria-label={t("recipe.more")}>
                +
              </button>
            </div>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {r.ingredients.map((ing) => {
              const missing = match.data?.missing.some((m) => m.productId === ing.productId);
              return (
                <li key={ing.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    <span aria-hidden="true">{ing.emoji} </span>
                    {localName(ing, lang)}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{fmtAmount(round(ing.amount * factor, ing.unit === "PCS" ? 1 : 0), ing.unit, units, lang)}</span>
                    {match.data && (missing ? <span title={t("plan.missing")}>🛒</span> : <span title={t("recipe.have")}>✅</span>)}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="p-5 lg:col-span-3">
          <h2 className="mb-3 font-bold">{t("recipe.steps")}</h2>
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                <p className="pt-0.5">{s}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Disclaimer />

      {cooking && <CookingMode steps={steps} title={localName(r, lang)} onClose={() => setCooking(false)} onFinish={() => { setCooking(false); setConfirmCook(true); }} />}

      <Modal open={confirmCook} onClose={() => setConfirmCook(false)} title={t("recipe.cookDeduct")}>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{t("recipe.cookConfirm", { n })}</p>
        <div className="flex gap-2">
          <Button loading={cook.isPending} onClick={doCook}>
            {t("recipe.cookDeduct")}
          </Button>
          <Button variant="ghost" onClick={() => setConfirmCook(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      </Modal>

      <Modal open={editing} onClose={() => setEditing(false)} title={t("recipe.edit")} wide>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const steps = editSteps.split("\n").map((s) => s.trim()).filter(Boolean);
            if (!editTitle.trim() || steps.length === 0) {
              toast.push(t("val.required"), "error");
              return;
            }
            await update.mutateAsync({ id: r.id, patch: { title: editTitle.trim(), steps } });
            setEditing(false);
            toast.push(t("profile.saved"));
          }}
        >
          <Field label={t("recipe.title")} htmlFor="e-title">
            <input id="e-title" className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </Field>
          <Field label={t("recipe.steps")} htmlFor="e-steps" hint={t("recipe.stepsHint")}>
            <textarea id="e-steps" rows={8} className="input" value={editSteps} onChange={(e) => setEditSteps(e.target.value)} />
          </Field>
          <Button type="submit" loading={update.isPending}>
            {t("common.save")}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
