import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";

const DashboardPage = lazy(() => import("./components/DashboardPage"));
const ActivitiesPage = lazy(() => import("./components/ActivitiesPage"));
const HabitsPage = lazy(() => import("./components/HabitsPage"));
const GoalsPage = lazy(() => import("./components/GoalsPage"));
const PlannerPage = lazy(() => import("./components/PlannerPage"));
const AnalyticsPage = lazy(() => import("./components/AnalyticsPage"));
const CoachPage = lazy(() => import("./components/CoachPage"));
const LandingPage = lazy(() => import("./LandingPage"));

const comingSoonRoutes = [
  { path: "calendar", title: "Calendar", description: "Bring your plans and daily rhythms together." },
  { path: "simulator", title: "Life Simulator", description: "Explore how today’s choices could shape tomorrow." },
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

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="route-loading" role="status">Loading LifeOS…</div>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route element={<AppLayout />}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="activities" element={<ActivitiesPage />} />
            <Route path="habits" element={<HabitsPage />} />
            <Route path="goals" element={<GoalsPage />} />
            <Route path="planner" element={<PlannerPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="coach" element={<CoachPage />} />
            {comingSoonRoutes.map(({ path, title, description }) => (
              <Route
                key={path}
                path={path}
                element={<ComingSoonPage title={title} description={description} />}
              />
            ))}
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
