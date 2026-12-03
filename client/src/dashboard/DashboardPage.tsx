import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import AppIcon from "../components/AppIcon";
import { activityCategories, categoryColors } from "./constants";
import { fetchDashboardData, apiErrorMessage } from "./dashboardApi";
import { calculateDashboardMetrics } from "./dashboardMetrics";
import { formatDate, formatDuration, formatTime, localDateKey } from "./dateUtils";
import type { DashboardData } from "./types";
export default function DashboardPage() {
  const { user, expireSession } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [rangeDays, setRangeDays] = useState(7);

  useEffect(() => {
    let active = true;
    const today = localDateKey(new Date());
    setLoading(true);
    setError("");

    fetchDashboardData(today)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof ApiError && requestError.status === 401) {
          expireSession();
          return;
        }
        if (active) setError(apiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [expireSession, retryCount]);

  const today = localDateKey(new Date());
  const metrics = useMemo(() => data ? calculateDashboardMetrics(data, today, rangeDays) : null, [data, rangeDays, today]);

  if (loading && !data) {
    return <div className="dashboard-page dashboard-state" role="status">Loading your dashboard…</div>;
  }

  if (error && !data) {
    return (
      <div className="dashboard-page dashboard-state" role="alert">
        <p>{error}</p>
        <button type="button" className="activity-secondary-button" onClick={() => setRetryCount((count) => count + 1)}>
          Retry
        </button>
      </div>
    );
  }

  if (!data || !metrics) {
    return <div className="dashboard-page dashboard-state" role="status">Loading your dashboard…</div>;
  }

  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? "Good morning" : greetingHour < 18 ? "Good afternoon" : "Good evening";
  const habitProgress = metrics.dueHabits.length === 0
    ? "No active habits due today"
    : metrics.bestStreak
      ? `Current streak: ${metrics.bestStreak.count} ${metrics.bestStreak.habit.frequency === "Weekly" ? "weeks" : "check-ins"} · ${metrics.bestStreak.habit.title}`
      : "No current streaks yet";
  const nextTask = data.tasks.find((task) => !task.isCompleted && task.startTime >=
    `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`);

  return (
    <div className="dashboard-page">
      <section className="dashboard-welcome" aria-labelledby="welcome-title">
        <div>
          <span className="app-kicker">TODAY · {formatDate(today, { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}</span>
          <h2 id="welcome-title">{greeting}, {user?.name || "there"} <span aria-hidden="true">✦</span></h2>
        </div>
        <label className="date-filter-control">
          <span className="dashboard-sr-only">Activity chart date range</span>
          <select
            className="date-filter"
            aria-label="Activity chart date range"
            value={rangeDays}
            onChange={(event) => setRangeDays(Number(event.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <span aria-hidden="true">⌄</span>
        </label>
      </section>

      <section className="metric-grid" aria-label="Dashboard metrics" aria-busy={loading}>
        <article className="metric-card">
          <div className="metric-card-header"><span>Activities logged</span><span className="metric-icon metric-violet"><AppIcon name="analytics" size={17} /></span></div>
          <div className="metric-value-row"><strong>{data.activities.length}</strong><span className="metric-unit">all time</span></div>
          <span className="metric-footnote">Across your activity history</span>
        </article>
        <article className="metric-card">
          <div className="metric-card-header"><span>Time tracked</span><span className="metric-icon metric-blue"><AppIcon name="clock" size={17} /></span></div>
          <div className="metric-value-row"><strong>{formatDuration(metrics.totalMinutes)}</strong></div>
          <span className="metric-footnote">Across {data.activities.length} activities</span>
          <div
            className="metric-segments"
            aria-label={`All-time activity time by category: ${activityCategories
              .map((category) => `${category} ${formatDuration(metrics.activitiesByCategory.get(category) ?? 0)}`)
              .join(", ")}`}
          >
            {activityCategories
              .filter((category) => (metrics.activitiesByCategory.get(category) ?? 0) > 0)
              .map((category) => (
                <i
                  key={category}
                  title={`${category}: ${formatDuration(metrics.activitiesByCategory.get(category) ?? 0)}`}
                  style={{ flex: metrics.activitiesByCategory.get(category), background: categoryColors[category] }}
                />
              ))}
          </div>
        </article>
        <article className="metric-card">
          <div className="metric-card-header"><span>Habits completed</span><span className="metric-icon metric-green"><AppIcon name="habits" size={17} /></span></div>
          <div className="metric-value-row">
            <strong>{metrics.completedHabits.length} <small>/ {metrics.dueHabits.length}</small></strong>
            <span className="metric-trend metric-neutral">{metrics.habitCompletionPercent}% today</span>
          </div>
          <div
            className="metric-progress"
            role="progressbar"
            aria-label="Today's habit completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={metrics.habitCompletionPercent}
          >
            <span style={{ width: `${metrics.habitCompletionPercent}%` }} />
          </div>
          <span className="metric-footnote">{habitProgress}</span>
        </article>
        <article className="metric-card">
          <div className="metric-card-header"><span>Active goals</span><span className="metric-icon metric-pink"><AppIcon name="goals" size={17} /></span></div>
          <div className="metric-value-row">
            <strong>{metrics.activeGoals.length}</strong>
            <span className="metric-trend metric-neutral">{metrics.averageGoalProgress}% avg</span>
          </div>
          <div
            className="metric-progress"
            role="progressbar"
            aria-label="Average active goal milestone progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={metrics.averageGoalProgress}
          >
            <span style={{ width: `${metrics.averageGoalProgress}%` }} />
          </div>
          <span className="metric-footnote">
            {metrics.upcomingGoal
              ? `Next: ${metrics.upcomingGoal.title} · ${formatDate(metrics.upcomingGoal.targetDate)} · ${metrics.completedGoals.length} completed`
              : `${metrics.completedGoals.length} completed · No upcoming deadlines`}
          </span>
        </article>
      </section>

      <section className="dashboard-main-grid" aria-label="Activity and daily overview">
        <article className="app-panel weekly-panel">
          <div className="panel-heading">
            <div><h3>Activity over time</h3><p>Recorded time for the selected range</p></div>
          </div>
          {metrics.chartActivities.length === 0 ? (
            <div className="dashboard-empty-chart" role="status">No activity logged in this date range.</div>
          ) : (
            <div className="weekly-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.chartDays} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9b83ff" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#9b83ff" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#85818f", fontSize: 11 }}
                    dy={10}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#777381", fontSize: 10 }}
                    tickFormatter={(value: number) => `${value}h`}
                    domain={[0, "auto"]}
                  />
                  <Tooltip
                    contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 12 }}
                    labelStyle={{ color: "#aaa5b7" }}
                    formatter={(value) => [`${value} hours`, "Tracked"]}
                  />
                  <Area type="monotone" dataKey="hours" stroke="#a18bff" strokeWidth={2.5} fill="url(#activityFill)" activeDot={{ r: 5, fill: "#c5b8ff", stroke: "#17151e", strokeWidth: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="chart-summary">
            <span><i /> {metrics.chartActivities.length} activities</span>
            <strong>{formatDuration(metrics.rangeMinutes)} <small>in range</small></strong>
          </div>
          <div className="category-breakdown" aria-label="Activity duration by category for the selected range">
            {metrics.rangeCategoryMinutes.length > 0
              ? metrics.rangeCategoryMinutes.map(({ category, minutes }) => (
                <span key={category}>
                  <i style={{ background: categoryColors[category] }} />
                  {category} · {formatDuration(minutes)}
                </span>
              ))
              : <span>No category data in this range</span>}
          </div>
        </article>

        <article className="app-panel schedule-panel">
          <div className="panel-heading">
            <div>
              <h3>Today’s plan</h3>
              <p>{metrics.completedTasks} completed · {metrics.pendingTasks} pending</p>
            </div>
            <Link className="panel-text-action" to="/planner">View planner <AppIcon name="arrow" size={13} /></Link>
          </div>
          <div className="focus-task-summary">
            <span>Daily focus</span>
            <strong>{metrics.focusTask?.title ?? "No focus task selected"}</strong>
          </div>
          <div className="schedule-list">
            {data.tasks.length === 0 ? (
              <p className="dashboard-empty-message">No tasks planned for today.</p>
            ) : data.tasks.map((task) => {
              const status = task.isCompleted
                ? "Done"
                : task.id === nextTask?.id
                  ? "Up next"
                  : "Planned";
              return (
                <div className="schedule-item" key={task.id}>
                  <span className="schedule-time">{formatTime(task.startTime)}</span>
                  <span className="schedule-marker" style={{ background: categoryColors[task.category] }} />
                  <div className="schedule-detail">
                    <strong>{task.title}{task.isFocus ? " · Focus" : ""}</strong>
                    <span>{task.category} · {formatTime(task.startTime)}–{formatTime(task.endTime)}</span>
                  </div>
                  <span className={`schedule-status${status === "Up next" ? " status-next" : ""}`}>{status}</span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="app-panel recent-panel" aria-labelledby="recent-title">
        <div className="panel-heading">
          <div><h3 id="recent-title">Recent activity</h3><p>Your latest logged activities</p></div>
          <Link className="panel-text-action" to="/activities">See all <AppIcon name="arrow" size={13} /></Link>
        </div>
        <div className="recent-list">
          {metrics.recentActivities.length === 0 ? (
            <p className="dashboard-empty-message">No activities yet. Your recent activity will appear here.</p>
          ) : metrics.recentActivities.map((activity) => (
            <div className="recent-item" key={activity.id}>
              <span className={`recent-icon ${activity.category === "Work" ? "activity-blue" : activity.category === "Fitness" ? "activity-lavender" : "activity-pink"}`}>
                <AppIcon name="clock" size={16} />
              </span>
              <div>
                <strong>{activity.title}</strong>
                <span>{formatDate(activity.dateKey, { weekday: "short", month: "short", day: "numeric" })} · {activity.category} · {formatDuration(activity.duration)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

