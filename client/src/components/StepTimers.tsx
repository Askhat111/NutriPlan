import { useEffect, useRef, useState } from "react";
import { fmtClock } from "../lib/timer";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";
import { Button } from "./ui";

const beep = () => {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  osc.frequency.value = 880;
  osc.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.8);
  osc.onended = () => void ctx.close();
};

export const useStepTimers = () => {
  const { t } = usePrefs();
  const toast = useToast();
  const [ends, setEnds] = useState<Record<number, number>>({});
  const [now, setNow] = useState(Date.now());
  const fired = useRef(new Set<number>());
  const running = Object.keys(ends).length > 0;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    for (const [step, end] of Object.entries(ends)) {
      if (end <= now && !fired.current.has(end)) {
        fired.current.add(end);
        beep();
        toast.push(t("timer.done", { n: Number(step) + 1 }));
      }
    }
  }, [ends, now, t, toast]);

  return {
    left: (step: number): number | null => (ends[step] === undefined ? null : Math.max(0, Math.ceil((ends[step]! - now) / 1000))),
    start: (step: number, minutes: number) => {
      setNow(Date.now());
      setEnds((e) => ({ ...e, [step]: Date.now() + minutes * 60000 }));
    },
    stop: (step: number) =>
      setEnds((e) => {
        const next = { ...e };
        delete next[step];
        return next;
      }),
  };
};

export const StepTimer = ({ minutes, left, onStart, onStop }: { minutes: number; left: number | null; onStart: () => void; onStop: () => void }) => {
  const { t } = usePrefs();
  if (left === null) {
    return (
      <Button variant="secondary" onClick={onStart}>
        ⏱ {t("timer.start", { n: minutes })}
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <span className="text-4xl font-bold tabular-nums" role="timer">
        {fmtClock(left)}
      </span>
      <Button variant="ghost" onClick={onStop}>
        {t("timer.reset")}
      </Button>
    </div>
  );
};
