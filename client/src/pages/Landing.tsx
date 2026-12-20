import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { PlateRing } from "../components/PlateRing";
import { LangToggle } from "../components/Toggles";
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
                    <p className="text-xs font-semibold text-slate-400">{t(`slot.${m.slot}` as never)}</p>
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

const SAMPLE_TARGETS = { kcal: 1910, protein: 102, fat: 64, carbs: 243 };
const SAMPLE_TOTALS = { kcal: 1468, protein: 92, fat: 51, carbs: 172 };
const SAMPLE_MEALS = [
  { slot: "BREAKFAST", emoji: "🍳", en: "Shakshuka", ru: "Шакшука", kcal: 550, tile: "tile-butter" },
  { slot: "LUNCH", emoji: "🍲", en: "Red lentil soup", ru: "Суп из красной чечевицы", kcal: 707, tile: "tile-tomato" },
  { slot: "SNACK", emoji: "🍎", en: "Apple with peanut butter", ru: "Яблоко с арахисовой пастой", kcal: 211, tile: "tile-sprout" },
] as const;

export default function Landing() {
  const { t, lang } = usePrefs();
  const { enterGuest } = useAuth();
  const nav = useNavigate();
  const [goal, setGoal] = useState<Goal>("WEIGHT_LOSS");
  const startGuest = () => {
    enterGuest();
    nav("/app/profile");
  };
  const steps = [
    { n: "1", icon: "🧺", title: t("landing.step1.title"), text: t("landing.step1.text") },
    { n: "2", icon: "🎯", title: t("landing.step2.title"), text: t("landing.step2.text") },
    { n: "3", icon: "📅", title: t("landing.step3.title"), text: t("landing.step3.text") },
  ];

  return (
    <div className="dark min-h-screen overflow-x-clip bg-[#06120D] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[52rem] overflow-hidden" aria-hidden="true">
        <div className="absolute left-1/2 top-[8rem] h-[34rem] w-[62rem] -translate-x-1/2 rounded-full bg-brand-500/25 blur-[120px]" />
        <div className="absolute left-[58%] top-[26rem] h-[22rem] w-[30rem] -translate-x-1/2 rounded-full bg-fat/20 blur-[110px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_60%,#06120D)]" />
      </div>

      <header className="sticky top-4 z-30 px-4">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full border border-white/10 bg-[#0B1C15]/70 pl-5 pr-2 backdrop-blur-xl">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Sections">
            <a href="#how" className="rounded-full px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white">
              {t("landing.how")}
            </a>
            <a href="#goals" className="rounded-full px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white">
              {t("landing.goals")}
            </a>
            <a href="#demo" className="rounded-full px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white">
              {t("landing.seeDemo")}
            </a>
          </nav>
          <div className="flex items-center gap-1.5">
            <LangToggle />
            <Link to="/login" className="btn-ghost hidden !text-white/80 hover:!bg-white/5 sm:inline-flex">
              {t("auth.login")}
            </Link>
            <Link to="/register" className="btn-primary !rounded-full">
              {t("landing.cta")}
            </Link>
          </div>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-5xl px-4 pb-10 pt-16 text-center md:pt-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-white/80">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
          {t("landing.badge")}
        </span>
        <h1 className="mt-7 text-balance text-[2.6rem] font-bold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
          {t("landing.title1")}
          <br />
          <span className="font-serif font-medium italic text-[#F6C45B]">{t("landing.title2")}</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/70 md:text-lg">{t("landing.subtitle")}</p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link to="/register" className="btn !min-h-[3.25rem] !rounded-xl bg-[#F6C45B] px-7 text-base text-[#2a1d00] hover:bg-[#ffd36f]">
            {t("landing.cta")}
          </Link>
          <button type="button" onClick={startGuest} className="btn !min-h-[3.25rem] rounded-xl px-7 text-base text-white ring-1 ring-white/20 hover:bg-white/10">
            {t("auth.tryGuest")}
          </button>
        </div>

        <div className="mx-auto mt-16 max-w-4xl rounded-[1.75rem] border border-white/10 bg-white/[0.05] p-3 text-left shadow-[0_40px_120px_-30px_rgba(31,160,106,0.55)] backdrop-blur sm:p-5">
          <div className="grid items-center gap-6 rounded-2xl bg-[#0B1C15] p-5 sm:grid-cols-[auto_1fr] sm:p-7">
            <div className="mx-auto">
              <PlateRing totals={SAMPLE_TOTALS} targets={SAMPLE_TARGETS} size={208} sub={`/ ${SAMPLE_TARGETS.kcal} ${t("unit.kcal")}`} label={t("dash.today")} />
            </div>
            <div>
              <p className="mb-3 text-sm font-semibold text-white/60">{t("dash.today")}</p>
              <ul className="space-y-2.5">
                {SAMPLE_MEALS.map((m) => (
                  <li key={m.en} className="flex items-center gap-3 rounded-xl bg-white/[0.05] p-2.5 pr-4">
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${m.tile}`} aria-hidden="true">
                      {m.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-white/50">{t(`slot.${m.slot}` as never)}</span>
                      <span className="block truncate font-semibold">{lang === "ru" ? m.ru : m.en}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-white/80">
                      {m.kcal} {t("unit.kcal")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 py-20" aria-labelledby="how-title">
        <h2 id="how-title" className="max-w-xl text-3xl font-bold tracking-tight md:text-4xl">
          {t("landing.how")}
        </h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="bg-[#08170F] p-7">
              <div className="flex items-center justify-between">
                <span className="font-serif text-5xl italic text-[#F6C45B]">{s.n}</span>
                <span className="text-3xl" aria-hidden="true">
                  {s.icon}
                </span>
              </div>
              <h3 className="mt-6 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="goals" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 py-12" aria-labelledby="goals-title">
        <h2 id="goals-title" className="max-w-xl text-3xl font-bold tracking-tight md:text-4xl">
          {t("landing.goals")}
        </h2>
        <p className="mt-3 max-w-xl text-white/65">{t("landing.goalsSub")}</p>
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGoal(g);
                document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="group flex flex-col items-start justify-start rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-left transition hover:border-brand-400/60 hover:bg-white/[0.07]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-2xl transition group-hover:scale-110" aria-hidden="true">
                {GOAL_EMOJI[g]}
              </span>
              <h3 className="mt-4 font-bold">{t(`goal.${g}` as never)}</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/55">{t(`goal.${g}.desc` as never)}</p>
            </button>
          ))}
        </div>
      </section>

      <section id="demo" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 py-20" aria-labelledby="demo-title">
        <h2 id="demo-title" className="max-w-xl text-3xl font-bold tracking-tight md:text-4xl">
          {t("landing.demo")}
        </h2>
        <p className="mb-8 mt-3 max-w-xl text-white/65">{t("landing.demoSub")}</p>
        <Demo key={goal} initialGoal={goal} />
      </section>

      <footer className="relative z-10 border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 md:flex-row md:items-center md:justify-between">
          <Logo />
          <Disclaimer className="max-w-xl !text-white/50" />
        </div>
      </footer>
    </div>
  );
}
