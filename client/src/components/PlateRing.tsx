import type { Macros } from "../lib/types";

const RINGS = [
  { key: "kcal", color: "#1FA06A" },
  { key: "protein", color: "#4C6FFF" },
  { key: "fat", color: "#F7B733" },
  { key: "carbs", color: "#EE6A4D" },
] as const;

export const PlateRing = ({ totals, targets, size = 220, label, sub, animate = true }: { totals: Macros; targets: Macros; size?: number; label?: string; sub?: string; animate?: boolean }) => {
  const stroke = Math.max(8, size * 0.058);
  const gap = stroke * 0.55;
  const c = size / 2;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        {RINGS.map((r, i) => {
          const radius = c - stroke / 2 - i * (stroke + gap);
          const len = 2 * Math.PI * radius;
          const target = targets[r.key];
          const p = target > 0 ? Math.min(1, totals[r.key] / target) : 0;
          return (
            <g key={r.key} transform={`rotate(-90 ${c} ${c})`}>
              <circle cx={c} cy={c} r={radius} fill="none" stroke={r.color} strokeOpacity={0.16} strokeWidth={stroke} />
              <circle
                className={animate ? "ring-arc" : undefined}
                style={{ ["--ring-len" as string]: len, animationDelay: `${i * 90}ms` }}
                cx={c}
                cy={c}
                r={radius}
                fill="none"
                stroke={r.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${len * p} ${len}`}
              />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display font-bold leading-none tabular-nums" style={{ fontSize: size * 0.17 }}>
          {Math.round(totals.kcal)}
        </span>
        {sub && (
          <span className="mt-1 text-ink/55 dark:text-white/55" style={{ fontSize: Math.max(11, size * 0.055) }}>
            {sub}
          </span>
        )}
      </div>
    </div>
  );
};
