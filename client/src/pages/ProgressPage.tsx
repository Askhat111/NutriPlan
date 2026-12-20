import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, EmptyState, ErrorState, Field, PageHeader, SkeletonList } from "../components/ui";
import { useAddWeight, useProfile, useProgress, useRemoveWeight } from "../hooks/queries";
import { fmtDate, kgToLb, lbToKg, round, todayIso } from "../lib/format";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

export default function ProgressPage() {
  const { t, lang, units } = usePrefs();
  const toast = useToast();
  const progress = useProgress();
  const profile = useProfile();
  const add = useAddWeight();
  const remove = useRemoveWeight();
  const imperial = units === "imperial";
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(todayIso());

  if (progress.isLoading) return <SkeletonList rows={3} height="h-48" />;
  if (progress.isError) return <ErrorState error={progress.error} onRetry={() => progress.refetch()} />;
  const data = progress.data!;

  const conv = (kg: number) => round(imperial ? kgToLb(kg) : kg, 1);
  const wUnit = imperial ? t("unit.lb") : t("unit.kg");
  const points = data.weights.map((w) => ({ date: fmtDate(w.date, lang, { day: "numeric", month: "short" }), weight: conv(w.weightKg) }));
  const first = data.weights[0];
  const last = data.weights[data.weights.length - 1];
  const delta = first && last ? conv(last.weightKg) - conv(first.weightKg) : 0;
  const goalWeight = profile.data?.profile?.weightKg;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(weight);
    const min = imperial ? 70 : 30;
    const max = imperial ? 660 : 300;
    if (!Number.isFinite(v) || v < min || v > max) {
      toast.push(t("val.range", { min, max }), "error");
      return;
    }
    await add.mutateAsync({ weightKg: round(imperial ? lbToKg(v) : v, 1), date });
    setWeight("");
    toast.push(t("progress.logged"));
  };

  const daily = data.adherence.daily.map((d) => ({ date: fmtDate(d.date, lang, { day: "numeric", month: "short" }), percent: d.percent }));

  return (
    <div className="space-y-6">
      <PageHeader title={t("progress.title")} subtitle={t("progress.subtitle")} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase text-slate-400">{t("progress.adherence")}</p>
          <p className="mt-1 text-4xl font-extrabold text-brand-600">{data.adherence.overallPercent}%</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase text-slate-400">{t("dash.streak")}</p>
          <p className="mt-1 text-4xl font-extrabold">🔥 {data.adherence.streak}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase text-slate-400">{t("progress.change")}</p>
          <p className="mt-1 text-4xl font-extrabold">
            {delta > 0 ? "+" : ""}
            {round(delta, 1)} <span className="text-base font-medium text-slate-400">{wUnit}</span>
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-3 font-bold">{t("progress.weightChart")}</h2>
          {points.length < 2 ? (
            <EmptyState emoji="⚖️" title={t("progress.noWeight")} text={t("progress.noWeightText")} />
          ) : (
            <div className="h-72" role="img" aria-label={t("progress.weightChart")}>
              <ResponsiveContainer>
                <AreaChart data={points} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22A06B" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#22A06B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b833" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis domain={["dataMin - 2", "dataMax + 2"]} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 8px 24px rgba(0,0,0,.12)" }} />
                  {goalWeight && <ReferenceLine y={conv(goalWeight)} stroke="#64748b" strokeDasharray="5 4" />}
                  <Area type="monotone" dataKey="weight" name={wUnit} stroke="#22A06B" strokeWidth={3} fill="url(#wg)" dot={{ r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 font-bold">{t("progress.logWeight")}</h2>
          <form onSubmit={submit} className="space-y-3">
            <Field label={`${t("profile.weight")} (${wUnit})`} htmlFor="w-val">
              <input id="w-val" type="number" step="0.1" inputMode="decimal" className="input" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </Field>
            <Field label={t("progress.date")} htmlFor="w-date">
              <input id="w-date" type="date" max={todayIso()} className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Button type="submit" loading={add.isPending} className="w-full">
              {t("progress.add")}
            </Button>
          </form>
          {data.weights.length > 0 && (
            <ul className="mt-4 max-h-48 space-y-1 overflow-y-auto text-sm">
              {[...data.weights].reverse().map((w) => (
                <li key={w.id} className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800">
                  <span>{fmtDate(w.date, lang, { day: "numeric", month: "short", year: "numeric" })}</span>
                  <span className="flex items-center gap-2 font-semibold">
                    {conv(w.weightKg)} {wUnit}
                    <button type="button" className="text-slate-400 hover:text-rose-500" onClick={() => remove.mutate(w.id)} aria-label={t("common.delete")}>
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 font-bold">{t("progress.adherenceChart")}</h2>
        {daily.length === 0 ? (
          <EmptyState emoji="📅" title={t("progress.noPlan")} text={t("progress.noPlanText")} />
        ) : (
          <div className="h-56" role="img" aria-label={t("progress.adherenceChart")}>
            <ResponsiveContainer>
              <BarChart data={daily} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b833" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 8px 24px rgba(0,0,0,.12)" }} />
                <Bar dataKey="percent" name="%" fill="#22A06B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
