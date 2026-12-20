import { usePrefs } from "../state/prefs";
import type { Lang } from "../lib/types";
import { useAuth } from "../state/auth";
import { api } from "../lib/api";

export const ThemeToggle = () => {
  const { dark, toggleDark, t } = usePrefs();
  return (
    <button type="button" onClick={toggleDark} className="btn-ghost h-10 w-10 rounded-xl p-0 text-lg" aria-label={t("common.toggleTheme")} aria-pressed={dark} title={t("common.toggleTheme")}>
      {dark ? "☀️" : "🌙"}
    </button>
  );
};

export const LangToggle = () => {
  const { lang, setLang, t } = usePrefs();
  const { status } = useAuth();
  const switchTo = async (l: Lang) => {
    setLang(l);
    if (status === "authed") await api("/settings", { method: "PATCH", body: { language: l } }).catch(() => undefined);
  };
  return (
    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold dark:bg-slate-800" role="group" aria-label={t("common.language")}>
      {(["en", "ru"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => switchTo(l)}
          aria-pressed={lang === l}
          className={`rounded-lg px-2.5 py-1.5 uppercase transition ${lang === l ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-white" : "text-slate-500"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
};
