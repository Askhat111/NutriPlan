import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { SkeletonList, Spinner } from "./components/ui";
import { useAuth } from "./state/auth";

const Landing = lazy(() => import("./pages/Landing"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const PantryPage = lazy(() => import("./pages/PantryPage"));
const PlanPage = lazy(() => import("./pages/PlanPage"));
const ShoppingPage = lazy(() => import("./pages/ShoppingPage"));
const RecipesPage = lazy(() => import("./pages/RecipesPage"));
const RecipeDetailPage = lazy(() => import("./pages/RecipeDetailPage"));
const CookablePage = lazy(() => import("./pages/CookablePage"));
const ProgressPage = lazy(() => import("./pages/ProgressPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

const Splash = () => (
  <div className="flex min-h-screen items-center justify-center text-brand-600" role="status" aria-label="Loading">
    <Spinner className="h-8 w-8" />
  </div>
);

const Protected = ({ children }: { children: ReactNode }) => {
  const { status } = useAuth();
  if (status === "loading") return <Splash />;
  if (status === "anon") return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const Public = ({ children }: { children: ReactNode }) => {
  const { status } = useAuth();
  if (status === "loading") return <Splash />;
  return <>{children}</>;
};

const Home = () => {
  const { status } = useAuth();
  if (status === "loading") return <Splash />;
  if (status === "authed" || status === "guest") return <Navigate to="/app" replace />;
  return <Landing />;
};

export default function App() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl p-6"><SkeletonList rows={4} /></div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/welcome" element={<Public><Landing /></Public>} />
        <Route path="/login" element={<Public><AuthPage mode="login" /></Public>} />
        <Route path="/register" element={<Public><AuthPage mode="register" /></Public>} />
        <Route
          path="/app"
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="pantry" element={<PantryPage />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="shopping" element={<ShoppingPage />} />
          <Route path="recipes" element={<RecipesPage />} />
          <Route path="recipes/:id" element={<RecipeDetailPage />} />
          <Route path="cook" element={<CookablePage />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
