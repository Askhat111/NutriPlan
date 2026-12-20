import { Link } from "react-router-dom";

export const Logo = ({ to = "/" }: { to?: string }) => (
  <Link to={to} className="flex items-center gap-2 font-extrabold tracking-tight text-slate-900 dark:text-white" aria-label="NutriPlan">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg shadow-sm" aria-hidden="true">
      🥗
    </span>
    <span className="text-lg">
      Nutri<span className="text-brand-500">Plan</span>
    </span>
  </Link>
);
