import { flushSync } from "react-dom";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { detectLang, translate, type Keys } from "../i18n";
import type { Lang, Theme, UnitSystem } from "../lib/types";

interface Prefs {
  lang: Lang;
  units: UnitSystem;
  dark: boolean;
  theme: Theme;
  setTheme: (t: Theme) => void;
  setLang: (l: Lang) => void;
  setUnits: (u: UnitSystem) => void;
  toggleDark: () => void;
  t: (key: Keys, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<Prefs | null>(null);

const pointer = { x: window.innerWidth - 80, y: 36 };
window.addEventListener(
  "pointerdown",
  (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  },
  true,
);

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

const readTheme = (): Theme => {
  const saved = localStorage.getItem("np_theme");
  return saved === "light" || saved === "dark" ? saved : "system";
};

export const PrefsProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(detectLang);
  const [units, setUnitsState] = useState<UnitSystem>(() => (localStorage.getItem("np_units") === "imperial" ? "imperial" : "metric"));
  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [systemDark, setSystemDark] = useState<boolean>(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const dark = theme === "system" ? systemDark : theme === "dark";

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0C1310" : "#22A06B");
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem("np_lang", l);
    setLangState(l);
  }, []);
  const setUnits = useCallback((u: UnitSystem) => {
    localStorage.setItem("np_units", u);
    setUnitsState(u);
  }, []);
  const setTheme = useCallback(
    (next: Theme) => {
      const root = document.documentElement;
      const nextDark = next === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : next === "dark";
      const commit = () => {
        localStorage.setItem("np_theme", next);
        root.classList.toggle("dark", nextDark);
        flushSync(() => setThemeState(next));
      };
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce || nextDark === dark) {
        commit();
        return;
      }
      const doc = document as ViewTransitionDoc;
      if (!doc.startViewTransition) {
        root.classList.add("theme-fading");
        commit();
        window.setTimeout(() => root.classList.remove("theme-fading"), 450);
        return;
      }
      const { x, y } = pointer;
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      const transition = doc.startViewTransition(commit);
      void transition.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 700, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      });
    },
    [dark],
  );
  const toggleDark = useCallback(() => setTheme(dark ? "light" : "dark"), [dark, setTheme]);
  const t = useCallback((key: Keys, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const value = useMemo(() => ({ lang, units, dark, theme, setTheme, setLang, setUnits, toggleDark, t }), [lang, units, dark, theme, setTheme, setLang, setUnits, toggleDark, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const usePrefs = (): Prefs => {
  const v = useContext(Ctx);
  if (!v) throw new Error("PrefsProvider missing");
  return v;
};
