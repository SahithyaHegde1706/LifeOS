import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import AppLayout from "./components/AppLayout";

const DashboardPage = lazy(() => import("./components/DashboardPage"));
const ActivitiesPage = lazy(() => import("./components/ActivitiesPage"));
const HabitsPage = lazy(() => import("./components/HabitsPage"));
const GoalsPage = lazy(() => import("./components/GoalsPage"));
const PlannerPage = lazy(() => import("./components/PlannerPage"));
const AnalyticsPage = lazy(() => import("./components/AnalyticsPage"));
const CoachPage = lazy(() => import("./components/CoachPage"));
const SimulatorPage = lazy(() => import("./components/SimulatorPage"));
const NotificationsPage = lazy(() => import("./components/NotificationsPage"));
const AuthPage = lazy(() => import("./components/AuthPages"));
const LandingPage = lazy(() => import("./LandingPage"));

const comingSoonRoutes = [
  { path: "calendar", title: "Calendar", description: "Bring your plans and daily rhythms together." },
  { path: "settings", title: "Settings", description: "Personalize your LifeOS experience." },
];

function ComingSoonPage({ title, description }: { title: string; description: string }) {
  return (
    <section className="coming-soon-card" aria-labelledby="coming-soon-title">
      <span className="app-kicker">LIFEOS · {title.toUpperCase()}</span>
      <div className="coming-soon-mark" aria-hidden="true">✦</div>
      <h2 id="coming-soon-title">{title}, in focus.</h2>
      <p>{description}</p>
      <span className="coming-soon-badge">Coming soon</span>
    </section>
  );
}

function RequireAuth() {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <div className="route-loading" role="status">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function GuestOnly() {
  const { user, status } = useAuth();
  if (status === "loading") return <div className="route-loading" role="status">Checking your session…</div>;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<div className="route-loading" role="status">Loading LifeOS…</div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route element={<GuestOnly />}>
              <Route path="login" element={<AuthPage mode="login" />} />
              <Route path="register" element={<AuthPage mode="register" />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="activities" element={<ActivitiesPage />} />
                <Route path="habits" element={<HabitsPage />} />
                <Route path="goals" element={<GoalsPage />} />
                <Route path="planner" element={<PlannerPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="simulator" element={<SimulatorPage />} />
                <Route path="coach" element={<CoachPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                {comingSoonRoutes.map(({ path, title, description }) => (
                  <Route
                    key={path}
                    path={path}
                    element={<ComingSoonPage title={title} description={description} />}
                  />
                ))}
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
