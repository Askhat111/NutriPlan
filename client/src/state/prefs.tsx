import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { detectLang, translate, type Keys } from "../i18n";
import type { Lang, UnitSystem } from "../lib/types";

interface Prefs {
  lang: Lang;
  units: UnitSystem;
  dark: boolean;
  setLang: (l: Lang) => void;
  setUnits: (u: UnitSystem) => void;
  toggleDark: () => void;
  t: (key: Keys, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<Prefs | null>(null);

export const PrefsProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(detectLang);
  const [units, setUnitsState] = useState<UnitSystem>(() => (localStorage.getItem("np_units") === "imperial" ? "imperial" : "metric"));
  const [dark, setDark] = useState<boolean>(() => document.documentElement.classList.contains("dark"));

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
  const toggleDark = useCallback(() => {
    setDark((d) => {
      const next = !d;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("np_theme", next ? "dark" : "light");
      return next;
    });
  }, []);
  const t = useCallback((key: Keys, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const value = useMemo(() => ({ lang, units, dark, setLang, setUnits, toggleDark, t }), [lang, units, dark, setLang, setUnits, toggleDark, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const usePrefs = (): Prefs => {
  const v = useContext(Ctx);
  if (!v) throw new Error("PrefsProvider missing");
  return v;
};
