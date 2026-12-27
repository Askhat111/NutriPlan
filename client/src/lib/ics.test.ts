import { describe, expect, it } from "vitest";
import { buildIcs } from "./ics";

const events = [{ date: "2026-12-28", slot: "BREAKFAST" as const, title: "Oats, banana; nuts" }];

describe("calendar export", () => {
  it("writes one escaped event per meal at the slot time", () => {
    const ics = buildIcs(events, "20261228T000000Z");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261228T080000\r\n");
    expect(ics).toContain("SUMMARY:Oats\\, banana\\; nuts\r\n");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});
