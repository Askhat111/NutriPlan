import { buildIcs } from "../lib/ics";
import { fmtDate, localName } from "../lib/format";
import type { PlanView } from "../lib/types";
import { usePrefs } from "../state/prefs";
import { Button } from "./ui";

export const PlanExportButtons = ({ plan }: { plan: PlanView }) => {
  const { t, lang } = usePrefs();
  const download = () => {
    const events = plan.days.flatMap((d) => d.meals.map((m) => ({ date: d.date, slot: m.slot, title: m.recipe ? localName(m.recipe, lang) : m.slot })));
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const url = URL.createObjectURL(new Blob([buildIcs(events, stamp)], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutriplan-${plan.startDate}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <Button variant="secondary" onClick={download}>
        📅 {t("plan.ics")}
      </Button>
      <Button variant="secondary" onClick={() => window.print()}>
        🖨 {t("plan.pdf")}
      </Button>
    </>
  );
};

export const PlanPrint = ({ plan }: { plan: PlanView }) => {
  const { t, lang } = usePrefs();
  return (
    <section className="print-only">
      <h1 className="mb-4 text-2xl font-bold">{t("plan.title")}</h1>
      {plan.days.map((d) => (
        <div key={d.dayIndex} className="mb-3 break-inside-avoid">
          <h2 className="font-bold">
            {fmtDate(d.date, lang, { weekday: "long", day: "numeric", month: "long" })} · {Math.round(d.totals.kcal)} {t("unit.kcal")}
          </h2>
          <ul>
            {d.meals.map((m) => (
              <li key={m.id}>
                {m.recipe ? localName(m.recipe, lang) : m.slot} · {Math.round(m.kcal)} {t("unit.kcal")}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
};
