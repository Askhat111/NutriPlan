import { Link } from "react-router-dom";

export const LogoMark = ({ size = 30, color = "#006B5E" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 3 29 28H21.5L16 16.5 10.5 28H3z" fill={color} />
    <circle cx="16" cy="22.5" r="2.6" fill="#F7B733" />
  </svg>
);

export const Logo = ({ to = "/", color, markColor }: { to?: string; color?: string; markColor?: string }) => (
  <Link to={to} className={`flex items-center gap-2 text-[1.35rem] font-bold tracking-tight ${color ?? "text-brand-700 dark:text-white"}`} aria-label="NutriPlan">
    <LogoMark color={markColor} />
    <span>NutriPlan</span>
  </Link>
);
