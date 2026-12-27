import { Link } from "react-router-dom";
import { RecipeCard } from "../components/RecipeCard";
import { EmptyState, ErrorState, PageHeader, SkeletonList } from "../components/ui";
import { useCookable, useFavoriteIds, usePantry } from "../hooks/queries";
import { localName } from "../lib/format";
import { usePrefs } from "../state/prefs";

export default function CookablePage() {
  const { t, lang } = usePrefs();
  const cookable = useCookable();
  const pantry = usePantry();
  const fav = new Set(useFavoriteIds().data ?? []);

  if (cookable.isLoading || pantry.isLoading) return <SkeletonList rows={4} height="h-48" />;
  if (cookable.isError) return <ErrorState error={cookable.error} onRetry={() => cookable.refetch()} />;

  if ((pantry.data ?? []).length === 0) {
    return (
      <EmptyState
        emoji="🧺"
        title={t("cook.noPantry")}
        text={t("cook.noPantryText")}
        action={
          <Link to="/app/pantry" className="btn-primary">
            {t("nav.pantry")}
          </Link>
        }
      />
    );
  }

  const rows = cookable.data ?? [];
  const ready = rows.filter((r) => r.matchPercent >= 100);
  const almost = rows.filter((r) => r.matchPercent < 100);

  return (
    <div className="space-y-8">
      <PageHeader title={t("cook.title")} subtitle={t("cook.subtitle")} />

      <section aria-labelledby="ready">
        <h2 id="ready" className="mb-3 text-lg font-bold">
          ✅ {t("cook.ready")} ({ready.length})
        </h2>
        {ready.length === 0 ? (
          <p className="text-sm text-slate-500">{t("cook.noneReady")}</p>
        ) : (
          <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {ready.map((r) => (
              <RecipeCard key={r.recipeId} recipe={r.recipe} favorite={fav.has(r.recipeId)} match={r.matchPercent} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="almost">
        <h2 id="almost" className="mb-3 text-lg font-bold">
          🛒 {t("cook.almost")}
        </h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {almost.map((r) => (
            <div key={r.recipeId} className="space-y-2">
              <RecipeCard recipe={r.recipe} favorite={fav.has(r.recipeId)} match={r.matchPercent} />
              <p className="px-1 text-xs text-slate-500">
                {t("plan.missing")}: {r.missing.map((m) => localName(m, lang)).join(", ")}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
