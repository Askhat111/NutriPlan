import { Link } from "react-router-dom";
import { MacroBars } from "../components/MacroBars";
import { Badge, Card, EmptyState, ErrorState, MacroPills, PageHeader, SkeletonList } from "../components/ui";
import { usePantry, usePatchMeal, usePlan, useProfile, useProgress } from "../hooks/queries";
import { daysUntil, fmtDate, localName, todayIso } from "../lib/format";
import { GOAL_EMOJI } from "../lib/types";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";

export default function Dashboard() {
  const { t, lang } = usePrefs();
  const { user } = useAuth();
  const profile = useProfile();
  const plan = usePlan();
  const pantry = usePantry();
  const progress = useProgress();
  const patch = usePatchMeal();

  if (profile.isLoading || plan.isLoading) return <SkeletonList rows={4} height="h-32" />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;

  if (!profile.data?.profile) {
    return (
      <EmptyState
        emoji="👋"
        title={t("dash.welcome")}
        text={t("dash.onboard")}
        action={
          <Link to="/app/profile" className="btn-primary">
            {t("dash.setupProfile")}
          </Link>
        }
      />
    );
  }

  const p = profile.data.profile;
  const targets = profile.data.targets!;
  const today = plan.data?.days.find((d) => d.date === todayIso());
  const eatenTotals = today
    ? today.meals.filter((m) => m.eaten).reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, fat: a.fat + m.fat, carbs: a.carbs + m.carbs }), { kcal: 0, protein: 0, fat: 0, carbs: 0 })
    : { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  const expiring = (pantry.data ?? [])
    .filter((i) => !i.alwaysHave && i.expiresAt)
    .map((i) => ({ item: i, days: daysUntil(i.expiresAt)! }))
    .filter((x) => x.days <= 3)
    .sort((a, b) => a.days - b.days);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${GOAL_EMOJI[p.goal]} ${t("dash.hello")}${user ? `, ${user.email.split("@")[0]}` : ""}`}
        subtitle={fmtDate(todayIso(), lang, { weekday: "long", day: "numeric", month: "long" })}
        actions={
          <Link to="/app/plan" className="btn-primary">
            📅 {plan.data ? t("dash.openPlan") : t("dash.createPlan")}
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold">{t("dash.today")}</h2>
            {today && (
              <Badge tone="green">
                {today.meals.filter((m) => m.eaten).length}/{today.meals.length} {t("plan.eaten").toLowerCase()}
              </Badge>
            )}
          </div>
          {!plan.data && (
            <EmptyState
              emoji="🍽️"
              title={t("dash.noPlan")}
              text={t("dash.noPlanText")}
              action={
                <Link to="/app/plan" className="btn-primary">
                  {t("dash.createPlan")}
                </Link>
              }
            />
          )}
          {plan.data && !today && (
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {t("dash.noToday")}{" "}
              <Link to="/app/plan" className="font-semibold text-brand-600 underline">
                {t("dash.openPlan")}
              </Link>
            </div>
          )}
          {today && (
            <ul className="space-y-3">
              {today.meals.map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${{ BREAKFAST: "tile-butter", LUNCH: "tile-sprout", DINNER: "tile-berry", SNACK: "tile-tomato" }[m.slot]}`} aria-hidden="true">
                    {m.recipe?.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-400">{t(`slot.${m.slot}` as never)}</p>
                    <Link to={`/app/recipes/${m.recipeId}`} className={`block truncate font-semibold hover:text-brand-600 ${m.eaten ? "line-through opacity-60" : ""}`}>
                      {m.recipe ? localName(m.recipe, lang) : ""}
                    </Link>
                    <MacroPills kcal={m.kcal} protein={m.protein} fat={m.fat} carbs={m.carbs} compact />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-brand-500"
                      checked={m.eaten}
                      onChange={(e) => patch.mutate({ mealId: m.id, patch: { eaten: e.target.checked } })}
                      aria-label={`${t("plan.eaten")}: ${m.recipe ? localName(m.recipe, lang) : ""}`}
                    />
                    <span className="hidden sm:inline">{t("plan.eaten")}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-4 font-bold">{t("dash.targets")}</h2>
            <MacroBars totals={eatenTotals} targets={targets} />
            <p className="mt-3 text-xs text-slate-500">{t("dash.targetsHint")}</p>
          </Card>
          <Card className="flex items-center gap-4 p-5">
            <div className="text-4xl" aria-hidden="true">
              🔥
            </div>
            <div>
              <div className="text-3xl font-extrabold">{progress.data?.adherence.streak ?? 0}</div>
              <div className="text-sm text-slate-500">{t("dash.streak")}</div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">⏳ {t("dash.expiring")}</h2>
            <Link to="/app/pantry" className="text-sm font-semibold text-brand-600">
              {t("nav.pantry")} →
            </Link>
          </div>
          {pantry.isLoading && <SkeletonList rows={2} height="h-10" />}
          {!pantry.isLoading && expiring.length === 0 && <p className="text-sm text-slate-500">{t("dash.nothingExpiring")}</p>}
          <ul className="space-y-2">
            {expiring.slice(0, 5).map(({ item, days }) => (
              <li key={item.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-sm dark:bg-amber-900/20">
                <span>
                  {item.product.emoji} {localName(item.product, lang)}
                </span>
                <Badge tone={days < 0 ? "red" : "amber"}>{days < 0 ? t("pantry.expired") : days === 0 ? t("pantry.today") : t("pantry.inDays", { n: days })}</Badge>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-bold">⚡ {t("dash.quick")}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/app/cook" className="btn-secondary">
              🥘 {t("nav.cook")}
            </Link>
            <Link to="/app/shopping" className="btn-secondary">
              🛒 {t("nav.shopping")}
            </Link>
            <Link to="/app/recipes" className="btn-secondary">
              🍳 {t("nav.recipes")}
            </Link>
            <Link to="/app/progress" className="btn-secondary">
              📈 {t("nav.progress")}
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
