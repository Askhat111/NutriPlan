import { Link } from "react-router-dom";

export const Logo = ({ to = "/" }: { to?: string }) => (
  <Link to={to} className="flex items-center gap-2.5 font-bold tracking-tight" aria-label="NutriPlan">
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#1FA06A" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeDasharray="38 60" strokeLinecap="round" transform="rotate(-90 16 16)" />
      <circle cx="16" cy="16" r="3.4" fill="#F7B733" />
    </svg>
    <span className="text-[1.1rem]">NutriPlan</span>
  </Link>
);
