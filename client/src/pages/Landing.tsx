import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogoMark } from "../components/Logo";
import { Icon } from "../components/Icon";
import { LangToggle } from "../components/Toggles";
import { Button, Chip, Disclaimer, ErrorState, MacroPills, MatchBadge, Skeleton } from "../components/ui";
import { api } from "../lib/api";
import { isRuLike, localName } from "../lib/format";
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
                  <span aria-hidden="true">{p.emoji}</span> {isRuLike(lang) ? p.ru : p.name}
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

const BG =
  "radial-gradient(100% 1100px at 50% 1000px, rgba(2,151,222,0.44), transparent 85%), radial-gradient(90% 1400px at 0% 42%, rgba(2,151,222,0.376), transparent 85%), radial-gradient(75% 1200px at 100% 62%, rgba(252,115,77,0.345), transparent 85%), radial-gradient(70% 700px at 50% 760px, rgba(252,115,77,0.30), transparent 85%), radial-gradient(80% 900px at 15% 3200px, rgba(2,151,222,0.30), transparent 85%)";

const PARTICLES = [
  ["7%", "170px", 8],
  ["93%", "210px", 10],
  ["12%", "560px", 6],
  ["87%", "470px", 12],
  ["4%", "820px", 8],
  ["96%", "900px", 8],
] as const;

const Eyebrow = ({ children, center }: { children: React.ReactNode; center?: boolean }) => (
  <p className={`text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80 ${center ? "text-center" : ""}`}>{children}</p>
);

const SerifLine = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <span className={`font-serif font-normal italic ${className}`}>{children}</span>;

const NavLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} className="rounded-xl px-4 py-2.5 text-[15px] font-medium text-white/90 transition hover:bg-white/10">
    {children}
  </a>
);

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
    { icon: "basket", title: t("landing.step1.title"), text: t("landing.step1.text") },
    { icon: "target", title: t("landing.step2.title"), text: t("landing.step2.text") },
    { icon: "plan", title: t("landing.step3.title"), text: t("landing.step3.text") },
  ] as const;
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  const pickGoal = (g: Goal) => {
    setGoal(g);
    document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="landing dark relative min-h-screen overflow-x-clip bg-night text-slate-50">
      <div className="pointer-events-none absolute inset-0" style={{ background: BG }} aria-hidden="true" />
      {PARTICLES.map(([x, y, size], i) => (
        <span key={i} className="pointer-events-none absolute bg-white/15" style={{ left: x, top: y, width: size, height: size }} aria-hidden="true" />
      ))}

      <header className="sticky top-5 z-30 px-4">
        <div className="mx-auto flex h-[78px] max-w-[1216px] items-center justify-between rounded-full border border-white/10 bg-[#07111a]/85 pl-4 pr-3 backdrop-blur-xl sm:pl-7 sm:pr-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight sm:gap-2.5 sm:text-[1.4rem]" aria-label="NutriPlan">
            <LogoMark size={28} color="#FC734D" />
            <span className="hidden min-[380px]:inline">NutriPlan</span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Sections">
            <NavLink href="#top">{t("nav.home")}</NavLink>
            <NavLink href="#goals">{t("landing.goals")}</NavLink>
            <NavLink href="#how">{t("landing.how")}</NavLink>
            <NavLink href="#demo">{t("landing.seeDemo")}</NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <LangToggle />
            <Link to="/login" className="inline-flex h-[46px] items-center rounded-lg bg-white px-3 text-[15px] font-semibold text-[#0b2a5b] hover:bg-slate-100 sm:px-5">
              {t("auth.login")}
            </Link>
            <Link to="/register" className="hidden h-[46px] items-center gap-2 rounded-lg bg-coral px-5 sm:inline-flex text-[15px] font-semibold text-[#1c0c06] hover:bg-[#ff8761]">
              {t("landing.cta")} <Icon name="arrow" size={16} strokeWidth={2.2} />
            </Link>
          </div>
        </div>
      </header>

      <section id="top" className="hero-in relative z-10 mx-auto max-w-[1216px] px-4 pb-24 pt-20 text-center md:pt-28">
        <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/85">
          <Icon name="sparkle" size={15} /> {t("landing.badge")}
        </p>
        <h1 className="mx-auto mt-8 max-w-[980px] text-balance text-[2.75rem] font-[450] leading-[1.08] tracking-[-0.035em] text-white sm:text-6xl md:text-[5.25rem]">
          {t("landing.title1")}
          <br />
          <SerifLine className="text-coral">{t("landing.title2")}</SerifLine>
        </h1>
        <p className="mx-auto mt-7 max-w-[640px] text-lg leading-relaxed text-slate-200">{t("landing.subtitle")}</p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link to="/register" className="inline-flex h-[52px] items-center gap-2.5 rounded-lg bg-coral px-6 text-base font-semibold text-[#1c0c06] hover:bg-[#ff8761]">
            {t("landing.cta")} <Icon name="arrow" size={17} strokeWidth={2.2} />
          </Link>
          <button type="button" onClick={startGuest} className="inline-flex h-[52px] items-center gap-2.5 rounded-lg border border-white/25 bg-white/10 px-6 text-base font-semibold text-white hover:bg-white/15">
            {t("auth.tryGuest")} <Icon name="arrowRight" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="relative mx-auto mt-20 h-[270px] w-[230px]" aria-hidden="true">
          <div className="absolute inset-0 rotate-[-8deg] rounded-2xl border border-white/20" />
          <div className="absolute inset-0 rotate-[7deg] rounded-2xl border border-white/20" />
          <div className="float-card absolute inset-0 flex flex-col items-center justify-center gap-5 rounded-2xl border border-sky-500/40 bg-[#0a131c] shadow-lift" style={{ ["--r" as string]: "3deg" }}>
            <Icon name="plate" size={72} className="text-coral" strokeWidth={1.4} />
          </div>
          <p className="absolute -bottom-9 left-1/2 w-72 -translate-x-1/2 text-[11px] font-medium uppercase tracking-[0.28em] text-white/55">{t("landing.stack")}</p>
        </div>
      </section>

      <section id="goals" className="relative z-10 mx-auto max-w-[1216px] scroll-mt-28 px-4 py-16" aria-labelledby="goals-title">
        <div className="reveal flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>{t("landing.goalsEyebrow")}</Eyebrow>
            <h2 id="goals-title" className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-slate-200 md:text-[2.6rem]">
              {t("landing.goals")}
            </h2>
          </div>
          <a href="#demo" className="inline-flex items-center gap-2 text-base font-medium text-sky-300 underline underline-offset-4 hover:text-white">
            {t("landing.seeDemo")} <Icon name="arrow" size={16} />
          </a>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GOALS.map((g, gi) => (
            <button key={g} type="button" onClick={() => pickGoal(g)} style={{ ["--d" as string]: `${gi * 90}ms` }} className="reveal group flex flex-col rounded-xl border border-glassline bg-glass p-2 text-left shadow-lift transition hover:-translate-y-1 hover:border-sky-500/60">
              <div className="relative flex h-36 items-start overflow-hidden rounded-lg bg-[#123339]/80 p-4">
                <span className="relative z-10 text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">{t(`goal.${g}` as never)}</span>
                <svg className="absolute -bottom-12 left-1/2 -translate-x-1/2" width="180" height="180" viewBox="0 0 180 180" fill="none" aria-hidden="true">
                  <circle cx="90" cy="90" r="70" stroke="rgba(252,115,77,0.35)" strokeWidth="16" />
                </svg>
                <span className="absolute bottom-4 right-5 text-5xl transition group-hover:scale-110" aria-hidden="true">
                  {GOAL_EMOJI[g]}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4 pt-5">
                <h3 className="text-xl font-semibold text-white">{t(`goal.${g}` as never)}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{t(`goal.${g}.desc` as never)}</p>
                <div className="mt-5 flex items-center justify-between border-t border-glassline pt-4">
                  <span className="text-sm text-slate-400">{t("landing.seeDemo")}</span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-coral/15 text-coral transition group-hover:bg-coral group-hover:text-[#1c0c06]">
                    <Icon name="arrow" size={17} />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section id="how" className="relative z-10 mx-auto grid max-w-[1216px] scroll-mt-28 gap-14 px-4 py-24 lg:grid-cols-2" aria-labelledby="how-title">
        <div className="reveal">
          <Eyebrow>{t("landing.stepsEyebrow")}</Eyebrow>
          <h2 id="how-title" className="mt-4 text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-white md:text-[2.8rem]">
            {t("landing.stepsTitle1")}
            <br />
            <SerifLine>{t("landing.stepsTitle2")}</SerifLine>
          </h2>
          <p className="mt-6 max-w-sm text-slate-300">{t("landing.stepsSub")}</p>
        </div>
        <ol className="space-y-8">
          {steps.map((s, i) => (
            <li key={s.title} className="reveal reveal-left flex gap-5" style={{ marginLeft: `${i * 34}px`, ["--d" as string]: `${i * 120}ms` }}>
              <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-coral/15 text-coral">
                <Icon name={s.icon} size={22} />
              </span>
              <div>
                <p className="text-sm text-slate-400">{`0${i + 1}`}</p>
                <h3 className="text-xl font-semibold text-white">{s.title}</h3>
                <p className="mt-1.5 max-w-md leading-relaxed text-slate-400">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="demo" className="relative z-10 mx-auto max-w-[1216px] scroll-mt-28 px-4 py-10" aria-labelledby="demo-title">
        <div className="reveal rounded-2xl border border-glassline bg-gradient-to-br from-[#101a24] to-[#16161c] p-6 shadow-lift md:p-12">
          <Eyebrow>{t("landing.demoEyebrow")}</Eyebrow>
          <h2 id="demo-title" className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-white md:text-5xl">
            {t("landing.demo")}
          </h2>
          <p className="mb-10 mt-4 max-w-xl text-slate-300">{t("landing.demoSub")}</p>
          <Demo key={goal} initialGoal={goal} />
        </div>
      </section>

      <section className="reveal relative z-10 mx-auto max-w-[1216px] px-4 py-28 text-center">
        <Eyebrow center>{t("landing.finalEyebrow")}</Eyebrow>
        <h2 className="mx-auto mt-5 max-w-3xl text-balance text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-5xl">
          {t("landing.finalTitle1")}
          <br />
          <SerifLine>{t("landing.finalTitle2")}</SerifLine>
        </h2>
        <p className="mx-auto mt-6 max-w-lg text-slate-300">{t("landing.finalText")}</p>
        <Link to="/register" className="mt-9 inline-flex h-[52px] items-center gap-2.5 rounded-lg bg-coral px-7 text-base font-semibold text-[#1c0c06] hover:bg-[#ff8761]">
          {t("landing.cta")} <Icon name="arrow" size={17} strokeWidth={2.2} />
        </Link>
      </section>

      <footer className="relative z-10 border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-[1216px] flex-col gap-5 px-4 md:flex-row md:items-center md:justify-between">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold" aria-label="NutriPlan">
            <LogoMark size={24} color="#FC734D" />
            NutriPlan
          </Link>
          <Disclaimer className="max-w-xl !text-slate-400" />
        </div>
      </footer>
    </div>
  );
}
