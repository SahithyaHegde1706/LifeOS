import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "./landing/landing.css";
import "./layout/layout.css";
import "./dashboard/dashboard.css";
import "./activities/activities.css";
import "./habits/habits.css";
import "./goals/goals.css";
import "./planner/planner.css";
import "./analytics/analytics.css";
import "./coach/coach.css";
import "./auth/auth.css";
import "./simulator/simulator.css";
import "./notifications/notifications.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
