export type IcsSlot = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";

export interface IcsEvent {
  date: string;
  slot: IcsSlot;
  title: string;
}

const SLOT_TIME: Record<IcsSlot, string> = { BREAKFAST: "080000", LUNCH: "130000", SNACK: "163000", DINNER: "190000" };

const escapeText = (s: string): string => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

export const buildIcs = (events: IcsEvent[], stamp: string): string =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NutriPlan//Meal plan//EN",
    ...events.flatMap((e, i) => [
      "BEGIN:VEVENT",
      `UID:${e.date}-${e.slot}-${i}@nutriplan`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${e.date.replace(/-/g, "")}T${SLOT_TIME[e.slot]}`,
      "DURATION:PT30M",
      `SUMMARY:${escapeText(e.title)}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
