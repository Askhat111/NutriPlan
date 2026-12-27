import clsx from "clsx";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ApiError } from "../lib/api";
import { usePrefs } from "../state/prefs";

export const Spinner = ({ className }: { className?: string }) => (
  <svg className={clsx("h-4 w-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
  loading?: boolean;
}

export const Button = ({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }: BtnProps) => (
  <button
    type="button"
    {...rest}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={clsx(`btn-${variant}`, size === "sm" && "btn-sm", className)}
  >
    {loading && <Spinner />}
    {children}
  </button>
);

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => <div className={clsx("card", className)}>{children}</div>;

export const Field = ({ label, error, hint, htmlFor, children }: { label: string; error?: string; hint?: string; htmlFor: string; children: ReactNode }) => (
  <div>
    <label htmlFor={htmlFor} className="label">
      {label}
    </label>
    {children}
    {hint && !error && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    {error && (
      <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert" id={`${htmlFor}-error`}>
        {error}
      </p>
    )}
  </div>
);

export const Skeleton = ({ className }: { className?: string }) => <div className={clsx("skeleton", className)} aria-hidden="true" />;

export const SkeletonList = ({ rows = 3, height = "h-24" }: { rows?: number; height?: string }) => (
  <div className="space-y-3" role="status" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} className={height} />
    ))}
  </div>
);

export const EmptyState = ({ emoji, title, text, action }: { emoji: string; title: string; text?: string; action?: ReactNode }) => (
  <div className="card flex flex-col items-start gap-1.5 px-6 py-7">
    <div className="mb-1 text-2xl" aria-hidden="true">
      {emoji}
    </div>
    <h3 className="font-semibold text-ink dark:text-white">{title}</h3>
    {text && <p className="max-w-xl text-sm text-muted dark:text-slate-400">{text}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const errorText = (e: unknown, fallback: string): string => {
  if (e instanceof ApiError) {
    if (e.issues?.length) return `${e.message}: ${e.issues.map((i) => i.message).join(", ")}`;
    return e.message;
  }
  return e instanceof Error ? e.message : fallback;
};

export const ErrorState = ({ error, onRetry }: { error: unknown; onRetry?: () => void }) => {
  const { t } = usePrefs();
  return (
    <div className="card flex flex-col items-center gap-3 border-red-200 px-6 py-10 text-center dark:border-red-900/50" role="alert">
      <div className="text-4xl" aria-hidden="true">
        😕
      </div>
      <h3 className="text-lg font-semibold">{t("error.title")}</h3>
      <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">{errorText(error, t("error.generic"))}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
};

export const Badge = ({ children, tone = "slate", className }: { children: ReactNode; tone?: "slate" | "green" | "amber" | "red" | "blue" | "violet"; className?: string }) => {
  const tones = {
    slate: "bg-ink/5 text-muted dark:bg-white/10 dark:text-slate-300",
    green: "bg-brand-50 text-brand-700 dark:bg-[#1A9A87]/20 dark:text-[#8fe3d5]",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-200",
    red: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-200",
    blue: "bg-sky-50 text-protein dark:bg-sky-900/30 dark:text-sky-200",
    violet: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-200",
  };
  return <span className={clsx("badge", tones[tone], className)}>{children}</span>;
};

export const AiBadge = () => {
  const { t } = usePrefs();
  return <Badge tone="violet">✨ {t("recipe.aiBadge")}</Badge>;
};

export const ProgressBar = ({ value, max, tone = "brand", label }: { value: number; max: number; tone?: "brand" | "amber" | "sky" | "rose"; label?: string }) => {
  const p = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const colors = { brand: "bg-brand-600", amber: "bg-fat", sky: "bg-protein", rose: "bg-carbs" };
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10 dark:bg-white/10"
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-label={label}
    >
      <div className={clsx("h-full rounded-full transition-[width] duration-700 ease-out", colors[tone])} style={{ width: `${p}%` }} />
    </div>
  );
};

export const Modal = ({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx("card animate-pop max-h-[92vh] w-full overflow-y-auto rounded-b-none p-5 shadow-lift sm:rounded-b-lg", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm rounded-lg" aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Segmented = <T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) => (
  <div role="radiogroup" aria-label={label} className="inline-flex gap-1">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={value === o.value}
        onClick={() => onChange(o.value)}
        className={clsx(
          "rounded-md border px-3.5 py-2 text-sm font-medium transition",
          value === o.value ? "border-brand-600 bg-brand-50 text-brand-700 dark:border-[#1A9A87] dark:bg-[#1A9A87]/15 dark:text-[#8fe3d5]" : "border-transparent text-muted hover:text-ink dark:text-slate-400 dark:hover:text-white",
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export const Chip = ({ on, onClick, children }: { on?: boolean; onClick?: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={clsx("chip", on && "chip-on")}>
    {children}
  </button>
);

export const MacroPills = ({ kcal, protein, fat, carbs, compact }: { kcal: number; protein: number; fat: number; carbs: number; compact?: boolean }) => {
  const { t } = usePrefs();
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="badge bg-ink text-white dark:bg-white dark:text-ink">{Math.round(kcal)} {t("unit.kcal")}</span>
      <span className="badge bg-protein/10 text-[#3550d6] dark:bg-protein/20 dark:text-[#a3b3ff]">{t("macro.p")} {Math.round(protein)}</span>
      {!compact && <span className="badge bg-fat/20 text-[#9a6a00] dark:bg-fat/20 dark:text-[#f7d27a]">{t("macro.f")} {Math.round(fat)}</span>}
      {!compact && <span className="badge bg-carbs/10 text-[#c2432a] dark:bg-carbs/20 dark:text-[#f4a393]">{t("macro.c")} {Math.round(carbs)}</span>}
    </div>
  );
};

export const MatchBadge = ({ percent }: { percent: number }) => {
  const { t } = usePrefs();
  const tone = percent >= 80 ? "green" : percent >= 40 ? "amber" : "red";
  return <Badge tone={tone}>{t("recipe.match", { n: percent })}</Badge>;
};

export const Disclaimer = ({ className }: { className?: string }) => {
  const { t } = usePrefs();
  return (
    <p className={clsx("text-xs leading-relaxed text-muted dark:text-slate-400", className)} role="note">
      {t("disclaimer")}
    </p>
  );
};

export const PageHeader = ({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 className="page-title">{title}</h1>
      {subtitle && <p className="mt-1 text-[13px] text-muted dark:text-slate-400">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
