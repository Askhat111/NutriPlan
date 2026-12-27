import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AiDialog } from "../components/AiDialog";
import { RecipeCard, tagKey } from "../components/RecipeCard";
import { Button, Chip, EmptyState, ErrorState, PageHeader, Segmented, SkeletonList } from "../components/ui";
import { useFavoriteIds, useRecipes } from "../hooks/queries";
import { GOALS, GOAL_EMOJI, type Goal, type RecipeFilters } from "../lib/types";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

const DIETS = ["vegetarian", "vegan", "gluten_free", "dairy_free", "quick", "high_protein", "low_carb"];

export default function RecipesPage() {
  const { t } = usePrefs();
  const nav = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [goal, setGoal] = useState<Goal | "">("");
  const [diet, setDiet] = useState<string[]>([]);
  const [maxTime, setMaxTime] = useState<number | undefined>(undefined);
  const [source, setSource] = useState<"" | "SEED" | "AI">("");
  const [favorites, setFavorites] = useState(false);
  const [sort, setSort] = useState<NonNullable<RecipeFilters["sort"]>>("title");
  const [page, setPage] = useState(1);
  const [ai, setAi] = useState(false);

  const filters: RecipeFilters = { q: q.trim() || undefined, goal, diet, maxTime, source, favorites, sort, page };
  const recipes = useRecipes(filters);
  const favIds = useFavoriteIds();
  const favSet = new Set(favIds.data ?? []);

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  const total = recipes.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 24));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("recipes.title")}
        subtitle={t("recipes.subtitle")}
        actions={
          <Button onClick={() => setAi(true)}>
            ✨ {t("recipes.generateFromPantry")}
          </Button>
        }
      />

      <div className="card space-y-4 p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label htmlFor="rq" className="label">
              {t("recipes.search")}
            </label>
            <input id="rq" type="search" className="input" value={q} placeholder={t("recipes.searchPlaceholder")} onChange={(e) => reset(setQ)(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rgoal" className="label">
              {t("profile.goal")}
            </label>
            <select id="rgoal" className="input" value={goal} onChange={(e) => reset(setGoal)(e.target.value as Goal | "")}>
              <option value="">{t("recipes.any")}</option>
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {GOAL_EMOJI[g]} {t(`goal.${g}` as never)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rsort" className="label">
              {t("recipes.sort")}
            </label>
            <select id="rsort" className="input" value={sort} onChange={(e) => reset(setSort)(e.target.value as typeof sort)}>
              <option value="title">{t("recipes.sortTitle")}</option>
              <option value="time">{t("recipes.sortTime")}</option>
              <option value="kcal">{t("recipes.sortKcal")}</option>
              <option value="match">{t("recipes.sortMatch")}</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("recipes.diet")}>
          {DIETS.map((d) => {
            const k = tagKey(d);
            return (
              <Chip key={d} on={diet.includes(d)} onClick={() => reset(setDiet)(diet.includes(d) ? diet.filter((x) => x !== d) : [...diet, d])}>
                {k ? t(k) : d}
              </Chip>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Segmented
            label={t("recipes.maxTime")}
            value={String(maxTime ?? 0)}
            onChange={(v) => reset(setMaxTime)(Number(v) || undefined)}
            options={[
              { value: "0", label: t("recipes.any") },
              { value: "15", label: `≤15 ${t("unit.min")}` },
              { value: "30", label: `≤30 ${t("unit.min")}` },
              { value: "45", label: `≤45 ${t("unit.min")}` },
            ]}
          />
          <Segmented
            label={t("recipes.source")}
            value={source}
            onChange={(v) => reset(setSource)(v)}
            options={[
              { value: "", label: t("recipes.any") },
              { value: "SEED", label: t("recipes.curated") },
              { value: "AI", label: `✨ ${t("recipe.aiBadge")}` },
            ]}
          />
          <Chip on={favorites} onClick={() => reset(setFavorites)(!favorites)}>
            ❤️ {t("recipes.favorites")}
          </Chip>
        </div>
      </div>

      {recipes.isLoading && <SkeletonList rows={4} height="h-48" />}
      {recipes.isError && <ErrorState error={recipes.error} onRetry={() => recipes.refetch()} />}
      {recipes.isSuccess && recipes.data.recipes.length === 0 && <EmptyState emoji="🔍" title={t("recipes.empty")} text={t("recipes.emptyText")} />}
      {recipes.data && recipes.data.recipes.length > 0 && (
        <>
          <p className="text-sm text-slate-500" aria-live="polite">
            {total} {t("recipes.found")}
          </p>
          <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recipes.data.recipes.map((r) => (
              <RecipeCard key={r.id} recipe={r} favorite={favSet.has(r.id)} match={r.matchPercent} />
            ))}
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                ←
              </Button>
              <span className="text-sm">
                {page} / {pages}
              </span>
              <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                →
              </Button>
            </div>
          )}
        </>
      )}

      <AiDialog
        open={ai}
        onClose={() => setAi(false)}
        useLabel={t("ai.open")}
        onUse={(r) => {
          setAi(false);
          toast.push(t("recipes.saved"));
          nav(`/app/recipes/${r.recipe.id}`);
        }}
      />
    </div>
  );
}
