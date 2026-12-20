import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Logo";
import { LangToggle } from "./Toggles";
import { Disclaimer } from "./ui";
import type { Keys } from "../i18n";

const MAIN: { to: string; key: Keys; icon: IconName; end?: boolean }[] = [
  { to: "/app", key: "nav.home", icon: "home", end: true },
  { to: "/app/plan", key: "nav.plan", icon: "plan" },
  { to: "/app/pantry", key: "nav.pantry", icon: "pantry" },
  { to: "/app/recipes", key: "nav.recipes", icon: "recipes" },
  { to: "/app/shopping", key: "nav.shopping", icon: "shopping" },
];

const RAIL_EXTRA: { to: string; key: Keys; icon: IconName }[] = [
  { to: "/app/progress", key: "nav.progress", icon: "progress" },
  { to: "/app/cook", key: "nav.cook", icon: "cook" },
  { to: "/app/settings", key: "nav.settings", icon: "settings" },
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
  const item = "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm hover:bg-brand-50 dark:hover:bg-white/5";
  const initial = (status === "guest" ? "G" : user?.email?.[0] ?? "U").toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={status === "guest" ? t("auth.guest") : user?.email}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 hover:bg-brand-200 dark:bg-[#1A9A87]/25 dark:text-[#8fe3d5]"
      >
        {initial}
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 z-40 mt-2 w-60 p-1.5 shadow-lift">
          <p className="truncate px-3 py-2 text-xs text-muted">{status === "guest" ? t("auth.guest") : user?.email}</p>
          <Link role="menuitem" to="/app/profile" className={item} onClick={() => setOpen(false)}>
            <Icon name="user" size={16} /> {t("nav.profile")}
          </Link>
          <Link role="menuitem" to="/app/progress" className={item} onClick={() => setOpen(false)}>
            <Icon name="progress" size={16} /> {t("nav.progress")}
          </Link>
          <Link role="menuitem" to="/app/cook" className={item} onClick={() => setOpen(false)}>
            <Icon name="cook" size={16} /> {t("nav.cook")}
          </Link>
          <hr className="my-1 border-line dark:border-[#25322C]" />
          {status === "guest" ? (
            <>
              <Link role="menuitem" to="/register" className={item} onClick={() => setOpen(false)}>
                <Icon name="sparkle" size={16} /> {t("auth.createAccount")}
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
                <Icon name="logout" size={16} /> {t("auth.leaveGuest")}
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
              <Icon name="logout" size={16} /> {t("auth.logout")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default function Layout() {
  const { t, dark, toggleDark } = usePrefs();
  const { status } = useAuth();
  const iconBtn = "flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-ink/5 hover:text-ink dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white";
  return (
    <div className="min-h-screen pb-16 md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
        {t("common.skip")}
      </a>
      <header className="no-print sticky top-0 z-30 border-b border-line bg-white dark:border-[#25322C] dark:bg-[#0C1310]">
        <div className="flex h-[72px] items-stretch gap-4 px-4 md:px-6">
          <div className="flex items-center">
            <Logo to="/app" />
          </div>
          <nav className="absolute left-1/2 top-0 hidden h-[72px] -translate-x-1/2 items-stretch gap-1 lg:flex" aria-label="Main">
            {MAIN.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  clsx(
                    "flex items-center border-b-2 px-3 text-[15px] font-medium transition",
                    isActive ? "border-brand-600 text-brand-700 dark:border-[#1A9A87] dark:text-[#6fd6c6]" : "border-transparent text-ink/80 hover:text-brand-700 dark:text-slate-300 dark:hover:text-white",
                  )
                }
              >
                {t(n.key)}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 self-center">
            <LangToggle />
            <button type="button" onClick={toggleDark} className={iconBtn} aria-label={t("common.toggleTheme")} aria-pressed={dark}>
              <Icon name={dark ? "sun" : "moon"} size={19} />
            </button>
            <Link to="/app/settings" className={clsx(iconBtn, "hidden sm:flex")} aria-label={t("nav.settings")}>
              <Icon name="settings" size={19} />
            </Link>
            <UserMenu />
          </div>
        </div>
        {status === "guest" && (
          <div className="border-t border-line bg-brand-50 px-4 py-1.5 text-center text-xs text-brand-800 dark:border-[#25322C] dark:bg-[#1A9A87]/10 dark:text-[#8fe3d5]">
            {t("auth.guestBanner")}{" "}
            <Link to="/register" className="font-semibold underline">
              {t("auth.createAccount")}
            </Link>
          </div>
        )}
      </header>

      <aside className="no-print fixed bottom-0 left-0 top-[72px] z-20 hidden w-[72px] flex-col items-center gap-3 border-r border-line bg-white pt-5 md:flex dark:border-[#25322C] dark:bg-[#0C1310]" aria-label="Sections">
        {[...MAIN, ...RAIL_EXTRA].map((n, i) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={"end" in n ? Boolean(n.end) : undefined}
            title={t(n.key)}
            aria-label={t(n.key)}
            className={({ isActive }) =>
              clsx(
                "flex h-10 w-10 items-center justify-center rounded-md border transition",
                i === MAIN.length && "mt-3",
                isActive ? "border-brand-600 bg-brand-50 text-brand-700 dark:border-[#1A9A87] dark:bg-[#1A9A87]/15 dark:text-[#6fd6c6]" : "border-transparent text-muted hover:bg-ink/5 hover:text-ink dark:text-slate-400 dark:hover:bg-white/5",
              )
            }
          >
            <Icon name={n.icon} size={20} />
          </NavLink>
        ))}
      </aside>

      <main id="main" className="md:pl-[72px]">
        <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-10 md:py-8 xl:px-20">
          <Outlet />
          <div className="mt-12 border-t border-line pt-4 dark:border-[#25322C]">
            <Disclaimer />
          </div>
        </div>
      </main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-[#25322C] dark:bg-[#0C1310]" aria-label="Mobile">
        {MAIN.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => clsx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", isActive ? "text-brand-700 dark:text-[#6fd6c6]" : "text-muted dark:text-slate-400")}
          >
            <Icon name={n.icon} size={20} />
            {t(n.key)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
