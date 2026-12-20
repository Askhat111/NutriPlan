import { Link } from "react-router-dom";
import { localName } from "../lib/format";
import type { RecipeSummary } from "../lib/types";
import { useToggleFavorite } from "../hooks/queries";
import { usePrefs } from "../state/prefs";
import { AiBadge, Badge, MacroPills, MatchBadge } from "./ui";
import type { Keys } from "../i18n";

const TAG_KEYS: Record<string, Keys> = {
  vegetarian: "tag.vegetarian",
  vegan: "tag.vegan",
  gluten_free: "tag.gluten_free",
  dairy_free: "tag.dairy_free",
  quick: "tag.quick",
  high_protein: "tag.high_protein",
  low_carb: "tag.low_carb",
  weight_loss: "tag.weight_loss",
  muscle_gain: "tag.muscle_gain",
  healthy: "tag.healthy",
  budget: "tag.budget",
};

const HEAD_TILE: Record<string, string> = { BREAKFAST: "tile-butter", LUNCH: "tile-sprout", DINNER: "tile-berry", SNACK: "tile-tomato" };

export const tagKey = (tag: string): Keys | null => TAG_KEYS[tag] ?? null;

export const FavoriteButton = ({ id, active }: { id: string; active: boolean }) => {
  const { t } = usePrefs();
  const toggle = useToggleFavorite();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle.mutate(id);
      }}
      aria-pressed={active}
      aria-label={active ? t("recipe.unfavorite") : t("recipe.favorite")}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-lg shadow-sm transition hover:scale-110 dark:bg-slate-800/90"
    >
      {active ? "❤️" : "🤍"}
    </button>
  );
};

export const RecipeCard = ({ recipe, favorite, match }: { recipe: RecipeSummary; favorite?: boolean; match?: number | null }) => {
  const { t, lang } = usePrefs();
  const shownTags = recipe.tags.filter((x) => TAG_KEYS[x]).slice(0, 3);
  return (
    <Link to={`/app/recipes/${recipe.id}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className={`relative flex h-28 items-center justify-center text-6xl ${HEAD_TILE[recipe.mealSlots[0]] ?? "tile-sprout"}`}>
        <span aria-hidden="true">{recipe.emoji}</span>
        <div className="absolute right-2 top-2">
          <FavoriteButton id={recipe.id} active={favorite ?? recipe.favorite ?? false} />
        </div>
        {recipe.source === "AI" && (
          <div className="absolute left-2 top-2">
            <AiBadge />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug group-hover:text-brand-700 dark:group-hover:text-brand-300">{localName(recipe, lang)}</h3>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>⏱ {recipe.timeMinutes} {t("unit.min")}</span>
          {match !== undefined && match !== null && <MatchBadge percent={match} />}
        </div>
        <MacroPills kcal={recipe.kcal} protein={recipe.protein} fat={recipe.fat} carbs={recipe.carbs} />
        {shownTags.length > 0 && (
          <div className="mt-auto flex flex-wrap gap-1 pt-1">
            {shownTags.map((x) => (
              <Badge key={x}>{t(TAG_KEYS[x])}</Badge>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
};
