import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { LangToggle, ThemeToggle } from "../components/Toggles";
import { Button, Chip, Disclaimer, ErrorState, MacroPills, MatchBadge, Skeleton } from "../components/ui";
import { api } from "../lib/api";
import { localName } from "../lib/format";
import { GOALS, GOAL_EMOJI, type Activity, type Goal, type PlanView, type Sex } from "../lib/types";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";

const DEMO_PANTRY: { name: string; emoji: string; ru: string }[] = [
  { name: "Chicken breast", emoji: "🍗", ru: "Куриная грудка" },
  { name: "White rice", emoji: "🍚", ru: "Рис" },
  { name: "Broccoli", emoji: "🥦", ru: "Брокколи" },
  { name: "Chicken egg", emoji: "🥚", ru: "Яйца" },
  { name: "Tomato", emoji: "🍅", ru: "Помидоры" },
  { name: "Rolled oats", emoji: "🥣", ru: "Овсянка" },
  { name: "Cottage cheese 5%", emoji: "🧀", ru: "Творог" },
  { name: "Potato", emoji: "🥔", ru: "Картофель" },
  { name: "Canned tuna", emoji: "🐟", ru: "Тунец" },
  { name: "Pasta", emoji: "🍝", ru: "Макароны" },
  { name: "Banana", emoji: "🍌", ru: "Банан" },
  { name: "Tofu", emoji: "🧈", ru: "Тофу" },
];

const Demo = ({ initialGoal }: { initialGoal: Goal }) => {
  const { t, lang } = usePrefs();
  const [goal, setGoal] = useState<Goal>(initialGoal);
  const [sex, setSex] = useState<Sex>("FEMALE");
  const [age, setAge] = useState(30);
  const [height, setHeight] = useState(168);
  const [weight, setWeight] = useState(65);
  const [activity, setActivity] = useState<Activity>("LIGHT");
  const [meals, setMeals] = useState(3);
  const [pantry, setPantry] = useState<string[]>(["Chicken breast", "White rice", "Broccoli"]);
  const run = useMutation({
    mutationFn: () =>
      api<{ plan: PlanView }>("/engine/demo", {
        body: { goal, days: 1, mealsPerDay: meals, profile: { sex, age, heightCm: height, weightKg: weight, activity, allergies: [], dislikedFoods: [] }, pantryNames: pantry },
      }),
  });
  const plan = run.data?.plan;
  const toggle = (n: string) => setPantry((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));

  return (
    <div className="card overflow-hidden">
      <div className="grid gap-0 lg:grid-cols-5">
        <form
          className="space-y-4 p-5 sm:p-6 lg:col-span-2"
          onSubmit={(e) => {
            e.preventDefault();
            run.mutate();
          }}
        >
          <div>
            <label className="label" htmlFor="demo-goal">
              {t("profile.goal")}
            </label>
            <select id="demo-goal" className="input" value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {GOAL_EMOJI[g]} {t(`goal.${g}` as never)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="demo-sex">
                {t("profile.sex")}
              </label>
              <select id="demo-sex" className="input" value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
                <option value="FEMALE">{t("sex.FEMALE")}</option>
                <option value="MALE">{t("sex.MALE")}</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="demo-age">
                {t("profile.age")}
              </label>
              <input id="demo-age" type="number" min={14} max={90} className="input" value={age} onChange={(e) => setAge(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="demo-h">
                {t("profile.height")} ({t("unit.cm")})
              </label>
              <input id="demo-h" type="number" min={120} max={220} className="input" value={height} onChange={(e) => setHeight(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="demo-w">
                {t("profile.weight")} ({t("unit.kg")})
              </label>
              <input id="demo-w" type="number" min={35} max={200} className="input" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="demo-act">
                {t("profile.activity")}
              </label>
              <select id="demo-act" className="input" value={activity} onChange={(e) => setActivity(e.target.value as Activity)}>
                {(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"] as Activity[]).map((a) => (
                  <option key={a} value={a}>
                    {t(`activity.${a}` as never)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="demo-meals">
                {t("profile.meals")}
              </label>
              <select id="demo-meals" className="input" value={meals} onChange={(e) => setMeals(Number(e.target.value))}>
                {[2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <fieldset>
            <legend className="label">{t("landing.demoPantry")}</legend>
            <div className="flex flex-wrap gap-2">
              {DEMO_PANTRY.map((p) => (
                <Chip key={p.name} on={pantry.includes(p.name)} onClick={() => toggle(p.name)}>
                  <span aria-hidden="true">{p.emoji}</span> {lang === "ru" ? p.ru : p.name}
                </Chip>
              ))}
            </div>
          </fieldset>
          <Button type="submit" loading={run.isPending} className="w-full">
            ✨ {t("landing.demoRun")}
          </Button>
        </form>
        <div className="border-t border-slate-100 bg-slate-50/60 p-5 sm:p-6 lg:col-span-3 lg:border-l lg:border-t-0 dark:border-slate-800 dark:bg-slate-900/40" aria-live="polite">
          {run.isPending && (
            <div className="space-y-3">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          )}
          {run.isError && <ErrorState error={run.error} onRetry={() => run.mutate()} />}
          {!plan && !run.isPending && !run.isError && (
            <div className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-2 text-center text-slate-500">
              <div className="text-5xl" aria-hidden="true">
                🍽️
              </div>
              <p className="max-w-xs text-sm">{t("landing.demoEmpty")}</p>
            </div>
          )}
          {plan && !run.isPending && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">{t("landing.demoResult")}</h3>
                <MacroPills kcal={plan.targets.kcal} protein={plan.targets.protein} fat={plan.targets.fat} carbs={plan.targets.carbs} />
              </div>
              {plan.days[0].meals.map((m) => (
                <div key={m.id} className="card flex items-center gap-4 p-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-3xl dark:bg-brand-900/30" aria-hidden="true">
                    {m.recipe?.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t(`slot.${m.slot}` as never)}</p>
                    <p className="truncate font-semibold">{m.recipe ? localName(m.recipe, lang) : ""}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <MacroPills kcal={m.kcal} protein={m.protein} fat={m.fat} carbs={m.carbs} compact />
                      <MatchBadge percent={m.matchPercent} />
                    </div>
                  </div>
                </div>
              ))}
              <div className="rounded-xl bg-brand-50 p-4 text-sm dark:bg-brand-900/30">
                <p className="font-semibold">{t("landing.demoTotal", { kcal: Math.round(plan.days[0].totals.kcal), target: Math.round(plan.targets.kcal) })}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{t("landing.demoShopping", { n: plan.shopping.length })}</p>
                <Link to="/register" className="btn-primary mt-3">
                  {t("landing.demoCta")}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function Landing() {
  const { t } = usePrefs();
  const { enterGuest } = useAuth();
  const nav = useNavigate();
  const [goal, setGoal] = useState<Goal>("WEIGHT_LOSS");
  const startGuest = () => {
    enterGuest();
    nav("/app/profile");
  };
  const steps = [
    { n: 1, icon: "🧺", title: t("landing.step1.title"), text: t("landing.step1.text") },
    { n: 2, icon: "🎯", title: t("landing.step2.title"), text: t("landing.step2.text") },
    { n: 3, icon: "📅", title: t("landing.step3.title"), text: t("landing.step3.text") },
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <LangToggle />
            <ThemeToggle />
            <Link to="/login" className="btn-ghost hidden sm:inline-flex">
              {t("auth.login")}
            </Link>
            <Link to="/register" className="btn-primary">
              {t("landing.cta")}
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_70%_-10%,rgba(34,160,107,0.18),transparent)]" aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-24">
          <div>
            <span className="badge bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">🌿 {t("landing.badge")}</span>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight text-slate-900 dark:text-white md:text-6xl">
              {t("landing.title1")} <span className="text-brand-500">{t("landing.title2")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-300">{t("landing.subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary px-6 py-3 text-base">
                {t("landing.cta")}
              </Link>
              <button type="button" onClick={startGuest} className="btn-secondary px-6 py-3 text-base">
                {t("auth.tryGuest")}
              </button>
              <a href="#demo" className="btn-ghost px-4 py-3 text-base">
                {t("landing.seeDemo")} ↓
              </a>
            </div>
          </div>
          <div className="relative mx-auto grid w-full max-w-md grid-cols-3 gap-3" aria-hidden="true">
            {["🥗", "🍳", "🍝", "🥑", "🍲", "🐟", "🥞", "🍅", "🥕"].map((e, i) => (
              <div key={i} className={`card flex aspect-square items-center justify-center text-5xl transition hover:scale-105 ${i % 2 ? "translate-y-4" : ""}`}>
                {e}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14" aria-labelledby="how">
        <h2 id="how" className="text-center text-3xl font-bold">
          {t("landing.how")}
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="card relative p-6">
              <span className="absolute -top-3 left-6 flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">{s.n}</span>
              <div className="text-4xl" aria-hidden="true">
                {s.icon}
              </div>
              <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10" aria-labelledby="goals">
        <h2 id="goals" className="text-center text-3xl font-bold">
          {t("landing.goals")}
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-500">{t("landing.goalsSub")}</p>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGoal(g);
                document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="card p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="text-3xl" aria-hidden="true">
                {GOAL_EMOJI[g]}
              </div>
              <h3 className="mt-2 font-bold">{t(`goal.${g}` as never)}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t(`goal.${g}.desc` as never)}</p>
            </button>
          ))}
        </div>
      </section>

      <section id="demo" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14" aria-labelledby="demo-title">
        <h2 id="demo-title" className="text-center text-3xl font-bold">
          {t("landing.demo")}
        </h2>
        <p className="mx-auto mb-8 mt-2 max-w-2xl text-center text-slate-500">{t("landing.demoSub")}</p>
        <Demo key={goal} initialGoal={goal} />
      </section>

      <footer className="border-t border-slate-100 py-8 dark:border-slate-800">
        <div className="mx-auto max-w-6xl space-y-3 px-4 text-center">
          <Logo />
          <Disclaimer className="mx-auto max-w-2xl" />
        </div>
      </footer>
    </div>
  );
}
