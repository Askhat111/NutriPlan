import { useEffect, useState } from "react";
import { useGenerateRecipe, useQuota } from "../hooks/queries";
import { localName } from "../lib/format";
import type { GeneratedRecipe, Macros, Slot } from "../lib/types";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { Link } from "react-router-dom";
import { AiBadge, Button, ErrorState, MacroPills, Modal, Skeleton } from "./ui";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultSlot?: Slot;
  target?: Macros;
  useLabel?: string;
  onUse: (result: GeneratedRecipe) => void;
}

const SLOTS: Slot[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"];

export const AiDialog = ({ open, onClose, defaultSlot = "DINNER", target, useLabel, onUse }: Props) => {
  const { t, lang } = usePrefs();
  const { status } = useAuth();
  const [slot, setSlot] = useState<Slot>(defaultSlot);
  const [maxMinutes, setMaxMinutes] = useState(40);
  const [cuisine, setCuisine] = useState("");
  const [variation, setVariation] = useState(0);
  const [result, setResult] = useState<GeneratedRecipe | null>(null);
  const gen = useGenerateRecipe();
  const quota = useQuota();

  useEffect(() => {
    if (open) {
      setSlot(defaultSlot);
      setResult(null);
      gen.reset();
    }
  }, [open]);

  const run = (v: number) => {
    gen.mutate(
      { slot, maxMinutes, cuisine: cuisine.trim() || undefined, language: lang, variation: v || undefined, target: target ? { kcal: Math.round(target.kcal), protein: Math.round(target.protein), fat: Math.round(target.fat), carbs: Math.round(target.carbs) } : undefined },
      { onSuccess: (r) => setResult(r) },
    );
  };

  if (status !== "authed") {
    return (
      <Modal open={open} onClose={onClose} title={t("ai.title")}>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{t("ai.needAccount")}</p>
        <Link to="/register" className="btn-primary">
          {t("auth.createAccount")}
        </Link>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={`✨ ${t("ai.title")}`}>
      <div className="space-y-4">
        {!result && !gen.isPending && (
          <>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t("ai.intro")}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ai-slot" className="label">
                  {t("ai.slot")}
                </label>
                <select id="ai-slot" className="input" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
                  {SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {t(`slot.${s}` as never)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ai-time" className="label">
                  {t("ai.maxTime")}
                </label>
                <input id="ai-time" type="number" min={5} max={240} className="input" value={maxMinutes} onChange={(e) => setMaxMinutes(Number(e.target.value) || 30)} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ai-cuisine" className="label">
                  {t("ai.cuisine")}
                </label>
                <input id="ai-cuisine" className="input" value={cuisine} maxLength={40} placeholder={t("ai.cuisinePlaceholder")} onChange={(e) => setCuisine(e.target.value)} />
              </div>
            </div>
            {target && (
              <p className="text-xs text-slate-500">
                {t("ai.target")}: <MacroPills kcal={target.kcal} protein={target.protein} fat={target.fat} carbs={target.carbs} />
              </p>
            )}
            {quota.data && (
              <p className="text-xs text-slate-500">
                {t("ai.quota", { n: quota.data.remaining, limit: quota.data.limit })}
                {!quota.data.enabled && ` · ${t("ai.noKey")}`}
              </p>
            )}
            <Button onClick={() => run(variation)} className="w-full">
              ✨ {t("ai.generate")}
            </Button>
          </>
        )}

        {gen.isPending && (
          <div className="space-y-3" role="status" aria-live="polite">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{t("ai.loading")}</p>
            <Skeleton className="h-16" />
            <Skeleton className="h-24" />
            <Skeleton className="h-10" />
          </div>
        )}

        {gen.isError && <ErrorState error={gen.error} onRetry={() => run(variation)} />}

        {result && !gen.isPending && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-4xl" aria-hidden="true">
                {result.recipe.emoji}
              </span>
              <div>
                <h3 className="font-bold">{localName(result.recipe, lang)}</h3>
                <div className="mt-1 flex flex-wrap gap-2">
                  {result.source === "fallback" ? <span className="badge bg-amber-50 text-amber-700">{t("ai.fallback")}</span> : <AiBadge />}
                  {result.source === "cache" && <span className="badge bg-slate-100 text-slate-600">{t("ai.cached")}</span>}
                  <span className="text-xs text-slate-500">⏱ {result.recipe.timeMinutes} {t("unit.min")}</span>
                </div>
              </div>
            </div>
            <MacroPills kcal={result.recipe.kcal} protein={result.recipe.protein} fat={result.recipe.fat} carbs={result.recipe.carbs} />
            {result.source === "fallback" && <p className="text-xs text-amber-700 dark:text-amber-300">{t("ai.fallbackHint")}</p>}
            <ul className="list-inside list-disc text-sm text-slate-600 dark:text-slate-300">
              {result.recipe.ingredients.slice(0, 8).map((i) => (
                <li key={i.id}>
                  {localName(i, lang)} {i.fromPantry ? "✓" : "🛒"}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => onUse(result)}>{useLabel ?? t("ai.open")}</Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const v = variation + 1;
                  setVariation(v);
                  setResult(null);
                  run(v);
                }}
              >
                {t("ai.another")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
