import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { WaterCard } from "../components/WaterCard";
import { Badge, EmptyState, ErrorState, MacroPills, PageHeader, ProgressBar, SkeletonList } from "../components/ui";
import { usePantry, usePatchMeal, usePlan, useProfile, useProgress } from "../hooks/queries";
import { daysUntil, fmtDate, localName, todayIso } from "../lib/format";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";

const Section = ({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="border-t border-line py-7 dark:border-[#25322C]">
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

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

  const targets = profile.data.targets!;
  const today = plan.data?.days.find((d) => d.date === todayIso());
  const eaten = today
    ? today.meals.filter((m) => m.eaten).reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, fat: a.fat + m.fat, carbs: a.carbs + m.carbs }), { kcal: 0, protein: 0, fat: 0, carbs: 0 })
    : { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  const expiring = (pantry.data ?? [])
    .filter((i) => !i.alwaysHave && i.expiresAt)
    .map((i) => ({ item: i, days: daysUntil(i.expiresAt)! }))
    .filter((x) => x.days <= 3)
    .sort((a, b) => a.days - b.days);

  const macroStats = [
    { label: t("macro.protein"), v: eaten.protein, target: targets.protein, color: "text-protein" },
    { label: t("macro.fat"), v: eaten.fat, target: targets.fat, color: "text-fat" },
    { label: t("macro.carbs"), v: eaten.carbs, target: targets.carbs, color: "text-carbs" },
  ];

  return (
    <div>
      <PageHeader
        title={`${t("dash.hello")}${user ? `, ${user.email.split("@")[0]}` : ""}`}
        subtitle={fmtDate(todayIso(), lang, { weekday: "long", day: "numeric", month: "long" })}
        actions={
          <Link to="/app/plan" className="btn-primary">
            <Icon name="plan" size={16} /> {plan.data ? t("dash.openPlan") : t("dash.createPlan")}
          </Link>
        }
      />

      <div className="card grid divide-y divide-line md:grid-cols-[1.2fr_2fr] md:divide-x md:divide-y-0 dark:divide-[#25322C]">
        <div className="p-6">
          <p className="text-sm text-muted dark:text-slate-400">{t("macro.kcal")}</p>
          <p className="mt-3 text-5xl font-bold leading-none tabular-nums">{Math.round(eaten.kcal)}</p>
          <p className="mt-3 text-[13px] text-muted dark:text-slate-400">
            {t("dash.targets")}: {Math.round(targets.kcal)} {t("unit.kcal")}
          </p>
          <div className="mt-3">
            <ProgressBar value={eaten.kcal} max={targets.kcal} label={t("macro.kcal")} />
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-line dark:divide-[#25322C]">
          {macroStats.map((m) => (
            <div key={m.label} className="p-6">
              <p className="text-sm text-muted dark:text-slate-400">{m.label}</p>
              <p className={`mt-4 text-2xl font-semibold tabular-nums ${m.color}`}>{Math.round(m.v)} {t("unit.G")}</p>
              <p className="mt-1 text-[13px] text-muted dark:text-slate-400">/ {Math.round(m.target)} {t("unit.G")}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 pb-7 text-[13px] text-muted dark:text-slate-400">{t("dash.targetsHint")}</p>

      <Section
        title={t("dash.today")}
        subtitle={today ? `${today.meals.filter((m) => m.eaten).length}/${today.meals.length} ${t("plan.eaten").toLowerCase()}` : undefined}
        action={
          <Link to="/app/plan" className="text-sm font-semibold text-brand-700 hover:underline dark:text-[#6fd6c6]">
            {t("dash.openPlan")}
          </Link>
        }
      >
        {!plan.data && (
          <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-semibold">{t("dash.noPlan")}</p>
              <p className="text-sm text-muted dark:text-slate-400">{t("dash.noPlanText")}</p>
            </div>
            <Link to="/app/plan" className="btn-primary">
              {t("dash.createPlan")}
            </Link>
          </div>
        )}
        {plan.data && !today && <p className="text-sm text-muted dark:text-slate-400">{t("dash.noToday")}</p>}
        {today && (
          <ul className="stagger space-y-2.5">
            {today.meals.map((m) => (
              <li key={m.id} className="card flex items-center gap-4 p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-brand-50 text-2xl dark:bg-[#1A9A87]/15" aria-hidden="true">
                  {m.recipe?.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted dark:text-slate-400">{t(`slot.${m.slot}` as never)}</p>
                  <Link to={`/app/recipes/${m.recipeId}`} className={`block truncate font-semibold hover:text-brand-700 ${m.eaten ? "line-through opacity-60" : ""}`}>
                    {m.recipe ? localName(m.recipe, lang) : ""}
                  </Link>
                  <div className="mt-1">
                    <MacroPills kcal={m.kcal} protein={m.protein} fat={m.fat} carbs={m.carbs} compact />
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#006B5E]"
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
      </Section>

      <Section
        title={t("dash.expiring")}
        action={
          <Link to="/app/pantry" className="text-sm font-semibold text-brand-700 hover:underline dark:text-[#6fd6c6]">
            {t("nav.pantry")}
          </Link>
        }
      >
        {pantry.isLoading && <SkeletonList rows={2} height="h-12" />}
        {!pantry.isLoading && expiring.length === 0 && <p className="text-sm text-muted dark:text-slate-400">{t("dash.nothingExpiring")}</p>}
        <ul className="space-y-2">
          {expiring.slice(0, 5).map(({ item, days }) => (
            <li key={item.id} className="card flex items-center justify-between px-4 py-3 text-sm">
              <span>
                <span aria-hidden="true">{item.product.emoji} </span>
                {localName(item.product, lang)}
              </span>
              <Badge tone={days < 0 ? "red" : "amber"}>{days < 0 ? t("pantry.expired") : days === 0 ? t("pantry.today") : t("pantry.inDays", { n: days })}</Badge>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t("water.title")}>
        <WaterCard weightKg={profile.data.profile.weightKg} />
      </Section>

      <Section title={t("dash.quick")}>
        <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { to: "/app/cook", icon: "cook", label: t("nav.cook") },
              { to: "/app/shopping", icon: "shopping", label: t("nav.shopping") },
              { to: "/app/recipes", icon: "recipes", label: t("nav.recipes") },
              { to: "/app/progress", icon: "progress", label: `${t("nav.progress")} · ${progress.data?.adherence.streak ?? 0} ${t("dash.streak")}` },
            ] as const
          ).map((l) => (
            <Link key={l.to} to={l.to} className="card flex items-center gap-3 p-4 font-medium transition hover:border-brand-600">
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-[#1A9A87]/15 dark:text-[#8fe3d5]">
                <Icon name={l.icon} size={18} />
              </span>
              <span className="text-sm">{l.label}</span>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}
