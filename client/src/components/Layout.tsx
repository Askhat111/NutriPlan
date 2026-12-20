import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { Logo } from "./Logo";
import { LangToggle, ThemeToggle } from "./Toggles";
import { Disclaimer } from "./ui";
import type { Keys } from "../i18n";

const MAIN: { to: string; key: Keys; icon: string; end?: boolean }[] = [
  { to: "/app", key: "nav.home", icon: "🏠", end: true },
  { to: "/app/plan", key: "nav.plan", icon: "📅" },
  { to: "/app/pantry", key: "nav.pantry", icon: "🧺" },
  { to: "/app/recipes", key: "nav.recipes", icon: "🍳" },
  { to: "/app/shopping", key: "nav.shopping", icon: "🛒" },
];

const UserMenu = () => {
  const { t } = usePrefs();
  const { status, user, logout, leaveGuest } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);
  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800";
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 items-center gap-2 rounded-xl bg-brand-50 px-3 text-sm font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-200"
      >
        <span aria-hidden="true">👤</span>
        <span className="hidden max-w-[8rem] truncate sm:inline">{status === "guest" ? t("auth.guest") : user?.email}</span>
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 z-40 mt-2 w-56 p-1.5 shadow-lift">
          <Link role="menuitem" to="/app/profile" className={item} onClick={() => setOpen(false)}>
            👤 {t("nav.profile")}
          </Link>
          <Link role="menuitem" to="/app/progress" className={item} onClick={() => setOpen(false)}>
            📈 {t("nav.progress")}
          </Link>
          <Link role="menuitem" to="/app/cook" className={item} onClick={() => setOpen(false)}>
            🥘 {t("nav.cook")}
          </Link>
          <Link role="menuitem" to="/app/settings" className={item} onClick={() => setOpen(false)}>
            ⚙️ {t("nav.settings")}
          </Link>
          <hr className="my-1 border-slate-100 dark:border-slate-800" />
          {status === "guest" ? (
            <>
              <Link role="menuitem" to="/register" className={item} onClick={() => setOpen(false)}>
                ✨ {t("auth.createAccount")}
              </Link>
              <button
                role="menuitem"
                type="button"
                className={item}
                onClick={() => {
                  leaveGuest();
                  nav("/");
                }}
              >
                🚪 {t("auth.leaveGuest")}
              </button>
            </>
          ) : (
            <button
              role="menuitem"
              type="button"
              className={item}
              onClick={async () => {
                await logout();
                nav("/");
              }}
            >
              🚪 {t("auth.logout")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default function Layout() {
  const { t } = usePrefs();
  const { status } = useAuth();
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        {t("common.skip")}
      </a>
      <header className="no-print sticky top-0 z-30 border-b border-slate-100 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Logo to="/app" />
          <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Main">
            {MAIN.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  clsx(
                    "rounded-xl px-3 py-2 text-sm font-semibold transition",
                    isActive ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                  )
                }
              >
                {t(n.key)}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LangToggle />
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
        {status === "guest" && (
          <div className="border-t border-amber-100 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-200">
            {t("auth.guestBanner")}{" "}
            <Link to="/register" className="font-bold underline">
              {t("auth.createAccount")}
            </Link>
          </div>
        )}
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 md:py-8">
        <Outlet />
        <div className="mt-10 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Disclaimer />
        </div>
      </main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95" aria-label="Mobile">
        {MAIN.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => clsx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", isActive ? "text-brand-600" : "text-slate-500 dark:text-slate-400")}
          >
            <span className="text-xl" aria-hidden="true">
              {n.icon}
            </span>
            {t(n.key)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
