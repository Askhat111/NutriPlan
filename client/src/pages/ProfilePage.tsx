import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Card, Chip, ErrorState, Field, PageHeader, SkeletonList } from "../components/ui";
import { useProfile, useSaveProfile } from "../hooks/queries";
import { api } from "../lib/api";
import { cmToIn, inToCm, kgToLb, lbToKg, round } from "../lib/format";
import { ACTIVITIES, ALLERGENS, GOALS, GOAL_EMOJI, type Activity, type Goal, type Sex, type Targets } from "../lib/types";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

interface FormValues {
  sex: Sex;
  age: number;
  height: number;
  weight: number;
  activity: Activity;
  goal: Goal;
  allergies: string[];
  dislikedFoods: string[];
  mealsPerDay: number;
}

const TagInput = ({ value, onChange, placeholder, label, id }: { value: string[]; onChange: (v: string[]) => void; placeholder: string; label: string; id: string }) => {
  const [text, setText] = useState("");
  const add = () => {
    const v = text.trim();
    if (v && !value.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setText("");
  };
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          className="input"
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button variant="secondary" onClick={add} aria-label="Add">
          +
        </Button>
      </div>
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {value.map((v) => (
            <li key={v}>
              <button type="button" className="chip chip-on" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${v}`}>
                {v} ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default function ProfilePage() {
  const { t, units } = usePrefs();
  const imperial = units === "imperial";
  const toast = useToast();
  const nav = useNavigate();
  const profile = useProfile();
  const save = useSaveProfile();

  const hMin = imperial ? 40 : 100;
  const hMax = imperial ? 98 : 250;
  const wMin = imperial ? 70 : 30;
  const wMax = imperial ? 660 : 300;

  const schema = useMemo(
    () =>
      z.object({
        sex: z.enum(["MALE", "FEMALE"]),
        age: z.coerce.number({ invalid_type_error: t("val.number") }).int(t("val.int")).min(14, t("val.range", { min: 14, max: 100 })).max(100, t("val.range", { min: 14, max: 100 })),
        height: z.coerce.number({ invalid_type_error: t("val.number") }).min(hMin, t("val.range", { min: hMin, max: hMax })).max(hMax, t("val.range", { min: hMin, max: hMax })),
        weight: z.coerce.number({ invalid_type_error: t("val.number") }).min(wMin, t("val.range", { min: wMin, max: wMax })).max(wMax, t("val.range", { min: wMin, max: wMax })),
        activity: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"]),
        goal: z.enum(GOALS as [Goal, ...Goal[]]),
        allergies: z.array(z.string()),
        dislikedFoods: z.array(z.string()),
        mealsPerDay: z.coerce.number().int().min(1).max(6),
      }),
    [t, hMin, hMax, wMin, wMax],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: { sex: "FEMALE", age: 30, height: imperial ? 66 : 168, weight: imperial ? 143 : 65, activity: "LIGHT", goal: "MAINTENANCE", allergies: [], dislikedFoods: [], mealsPerDay: 3 },
  });

  useEffect(() => {
    const p = profile.data?.profile;
    if (p) {
      reset({
        sex: p.sex,
        age: p.age,
        height: imperial ? round(cmToIn(p.heightCm), 1) : round(p.heightCm),
        weight: imperial ? round(kgToLb(p.weightKg), 1) : round(p.weightKg, 1),
        activity: p.activity,
        goal: p.goal,
        allergies: p.allergies,
        dislikedFoods: p.dislikedFoods,
        mealsPerDay: p.mealsPerDay,
      });
    }
  }, [profile.data, imperial, reset]);

  const watched = useWatch({ control });
  const previewBody = {
    sex: watched.sex,
    age: Number(watched.age),
    heightCm: imperial ? inToCm(Number(watched.height)) : Number(watched.height),
    weightKg: imperial ? lbToKg(Number(watched.weight)) : Number(watched.weight),
    activity: watched.activity,
    goal: watched.goal,
  };
  const valid = previewBody.age >= 14 && previewBody.heightCm >= 100 && previewBody.weightKg >= 30 && Boolean(previewBody.sex && previewBody.activity && previewBody.goal);
  const targets = useQuery({
    queryKey: ["targets", previewBody.sex, previewBody.age, Math.round(previewBody.heightCm), Math.round(previewBody.weightKg * 10), previewBody.activity, previewBody.goal],
    queryFn: () => api<{ targets: Targets }>("/engine/targets", { body: previewBody }),
    enabled: valid,
    placeholderData: (prev) => prev,
  });

  const onSubmit = async (v: FormValues) => {
    try {
      await save.mutateAsync({
        sex: v.sex,
        age: Number(v.age),
        heightCm: round(imperial ? inToCm(Number(v.height)) : Number(v.height), 1),
        weightKg: round(imperial ? lbToKg(Number(v.weight)) : Number(v.weight), 1),
        activity: v.activity,
        goal: v.goal,
        allergies: v.allergies,
        dislikedFoods: v.dislikedFoods,
        mealsPerDay: Number(v.mealsPerDay),
      });
      toast.push(t("profile.saved"));
      nav("/app");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : t("error.generic"), "error");
    }
  };

  if (profile.isLoading) return <SkeletonList rows={4} height="h-32" />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <PageHeader title={t("profile.title")} subtitle={t("profile.subtitle")} />
        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="font-bold">{t("profile.body")}</h2>
          <fieldset>
            <legend className="label">{t("profile.sex")}</legend>
            <div className="flex gap-3">
              {(["FEMALE", "MALE"] as Sex[]).map((s) => (
                <label key={s} className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-medium has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 dark:border-[#25322C] dark:has-[:checked]:bg-brand-900/30">
                  <input type="radio" value={s} className="accent-brand-600" {...register("sex")} />
                  {t(`sex.${s}` as never)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("profile.age")} htmlFor="age" error={errors.age?.message}>
              <input id="age" type="number" inputMode="numeric" className="input" aria-invalid={Boolean(errors.age)} {...register("age")} />
            </Field>
            <Field label={`${t("profile.height")} (${imperial ? t("unit.in") : t("unit.cm")})`} htmlFor="height" error={errors.height?.message}>
              <input id="height" type="number" step="0.1" inputMode="decimal" className="input" aria-invalid={Boolean(errors.height)} {...register("height")} />
            </Field>
            <Field label={`${t("profile.weight")} (${imperial ? t("unit.lb") : t("unit.kg")})`} htmlFor="weight" error={errors.weight?.message}>
              <input id="weight" type="number" step="0.1" inputMode="decimal" className="input" aria-invalid={Boolean(errors.weight)} {...register("weight")} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("profile.activity")} htmlFor="activity">
              <select id="activity" className="input" {...register("activity")}>
                {ACTIVITIES.map((a) => (
                  <option key={a} value={a}>
                    {t(`activity.${a}` as never)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("profile.meals")} htmlFor="mealsPerDay" error={errors.mealsPerDay?.message}>
              <select id="mealsPerDay" className="input" {...register("mealsPerDay")}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-bold">{t("profile.goal")}</h2>
          <Controller
            control={control}
            name="goal"
            render={({ field }) => (
              <div role="radiogroup" aria-label={t("profile.goal")} className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {GOALS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={field.value === g}
                    onClick={() => field.onChange(g)}
                    className={`rounded-lg border p-3 text-left transition ${field.value === g ? "border-brand-600 bg-brand-50 dark:bg-brand-900/30" : "border-line hover:border-brand-300 dark:border-[#25322C]"}`}
                  >
                    <div className="text-2xl" aria-hidden="true">
                      {GOAL_EMOJI[g]}
                    </div>
                    <div className="mt-1 text-sm font-bold">{t(`goal.${g}` as never)}</div>
                  </button>
                ))}
              </div>
            )}
          />
        </Card>

        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="font-bold">{t("profile.restrictions")}</h2>
          <Controller
            control={control}
            name="allergies"
            render={({ field }) => (
              <fieldset>
                <legend className="label">{t("profile.allergies")}</legend>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => (
                    <Chip key={a} on={field.value.includes(a)} onClick={() => field.onChange(field.value.includes(a) ? field.value.filter((x) => x !== a) : [...field.value, a])}>
                      {t(`allergen.${a}` as never)}
                    </Chip>
                  ))}
                </div>
              </fieldset>
            )}
          />
          <Controller control={control} name="dislikedFoods" render={({ field }) => <TagInput id="disliked" label={t("profile.disliked")} placeholder={t("profile.dislikedPlaceholder")} value={field.value} onChange={field.onChange} />} />
        </Card>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="space-y-4 p-5">
          <h2 className="font-bold">{t("profile.yourTargets")}</h2>
          {targets.data ? (
            <>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                  <div className="text-xs text-slate-500">BMR</div>
                  <div className="text-xl font-bold">{targets.data.targets.bmr}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                  <div className="text-xs text-slate-500">TDEE</div>
                  <div className="text-xl font-bold">{targets.data.targets.tdee}</div>
                </div>
              </div>
              <div className="rounded-lg bg-brand-600 p-4 text-center text-white">
                <div className="text-xs font-semibold opacity-90">{t("profile.dailyTarget")}</div>
                <div className="text-4xl font-extrabold">{targets.data.targets.kcal}</div>
                <div className="text-sm opacity-90">{t("unit.kcal")}</div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-sky-50 p-2 dark:bg-sky-900/30">
                  <div className="font-bold">{targets.data.targets.protein} {t("unit.G")}</div>
                  <div className="text-xs text-slate-500">{t("macro.protein")}</div>
                </div>
                <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-900/30">
                  <div className="font-bold">{targets.data.targets.fat} {t("unit.G")}</div>
                  <div className="text-xs text-slate-500">{t("macro.fat")}</div>
                </div>
                <div className="rounded-lg bg-rose-50 p-2 dark:bg-rose-900/30">
                  <div className="font-bold">{targets.data.targets.carbs} {t("unit.G")}</div>
                  <div className="text-xs text-slate-500">{t("macro.carbs")}</div>
                </div>
              </div>
              <p className="text-xs text-slate-500">{t("profile.formula")}</p>
            </>
          ) : (
            <SkeletonList rows={2} height="h-20" />
          )}
          <Button type="submit" loading={isSubmitting} disabled={!isDirty && Boolean(profile.data?.profile)} className="w-full">
            {t("common.save")}
          </Button>
        </Card>
      </aside>
    </form>
  );
}
