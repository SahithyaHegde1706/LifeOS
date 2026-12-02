import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import {
  calculateAnalytics,
  categoryColor,
  fetchAnalyticsData,
  formatDate,
  formatHours,
  localDateKey,
  type AnalyticsData,
  type DateRange,
} from "../analytics/analyticsData";
import AppIcon from "./AppIcon";

const ranges: DateRange[] = [7, 30, 90];

function AnalyticsPage() {
  const { expireSession } = useAuth();
  const [range, setRange] = useState<DateRange>(7);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchAnalyticsData()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(requestError instanceof ApiError
          ? requestError.message
          : "Something went wrong. Please try again.");
        if (requestError instanceof ApiError && requestError.status === 401) expireSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [expireSession, retryCount]);

  const today = localDateKey(new Date());
  const analytics = useMemo(
    () => data ? calculateAnalytics(data, range, today) : null,
    [data, range, today],
  );
  const categoryChart = analytics?.categoryData
    .map((category, index) => ({ ...category, color: categoryColor(index) }))
    .filter((category) => category.minutes > 0) ?? [];

  if (loading) {
    return <div className="analytics-page analytics-feedback" role="status">Loading your analytics…</div>;
  }

  if (error || !analytics) {
    return (
      <div className="analytics-page analytics-feedback" role="alert">
        <p>{error || "Analytics data is unavailable."}</p>
        <button type="button" className="button button-quiet button-small" onClick={() => setRetryCount((count) => count + 1)}>
          Retry
        </button>
      </div>
    );
  }

  const hasActivities = analytics.selectedActivityCount > 0;
  const hasHabits = analytics.activeHabitCount > 0;
  const hasGoals = analytics.goals.length > 0;
  const bestHabitStreak = analytics.habitConsistency.reduce<
    (typeof analytics.habitConsistency)[number] | null
  >((best, habit) => !best || habit.streak > best.streak ? habit : best, null);

  return (
    <div className="analytics-page">
      <header className="analytics-page-heading">
        <div>
          <span className="app-kicker">PATTERNS THAT MOVE YOU FORWARD</span>
          <h2>Analytics &amp; Insights</h2>
          <p>A considered view of your time, habits, and goals.</p>
        </div>
        <span className="analytics-period-label">
          <AppIcon name="calendar" size={14} /> Selected period · last {range} days
        </span>
      </header>

      <section className="analytics-overview-grid" aria-label="Productivity overview">
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Total activities</span><i className="analytics-icon analytics-icon-violet"><AppIcon name="activities" size={16} /></i></div>
          <strong className="analytics-overview-value">{analytics.allTimeActivityCount}</strong>
          <div className="analytics-trend-row"><span>All-time recorded activities</span></div>
        </article>
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Total time spent</span><i className="analytics-icon analytics-icon-blue"><AppIcon name="clock" size={16} /></i></div>
          <strong className="analytics-overview-value">{formatHours(analytics.allTimeActivityMinutes)}</strong>
          <div className="analytics-trend-row"><span>All-time recorded activity time</span></div>
        </article>
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Average daily activity time</span><i className="analytics-icon analytics-icon-green"><AppIcon name="analytics" size={16} /></i></div>
          <strong className="analytics-overview-value">{formatHours(analytics.averageDailyMinutes)}</strong>
          <div className="analytics-trend-row"><span>Across the selected {range} days</span></div>
        </article>
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Planner tasks completed</span><i className="analytics-icon analytics-icon-pink"><AppIcon name="check" size={16} /></i></div>
          <strong className="analytics-overview-value">{analytics.completedPlannerTasks}</strong>
          <div className="analytics-trend-row"><span>In the selected {range} days</span></div>
        </article>
      </section>

      <section className="analytics-main-grid" aria-label="Productivity and time distribution">
        <article className="analytics-panel analytics-productivity-panel">
          <div className="analytics-panel-heading">
            <div><h3>Productivity trends</h3><p>Recorded activity time by day</p></div>
            <div className="analytics-range-tabs" role="group" aria-label="Productivity chart date range">
              {ranges.map((days) => (
                <button key={days} type="button" className={range === days ? "analytics-range-active" : ""} aria-pressed={range === days} onClick={() => setRange(days)}>{days}D</button>
              ))}
            </div>
          </div>
          <div className="analytics-chart-summary"><strong>{formatHours(analytics.selectedActivityMinutes)}</strong><span>tracked in selected range · {analytics.selectedActivityCount} activities</span></div>
          <div className="analytics-productivity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.chartData} margin={{ top: 10, right: 7, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsProductivityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9b83ff" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#9b83ff" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#85818f", fontSize: 9 }} interval="preserveStartEnd" minTickGap={23} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#777381", fontSize: 9 }} tickFormatter={(value: number) => `${value}h`} />
                <Tooltip
                  contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 10 }}
                  labelStyle={{ color: "#aaa5b7" }}
                  formatter={(value) => [`${value} hours`, "Recorded activity"]}
                />
                <Area type="monotone" dataKey="hours" name="Recorded activity" stroke="#a18bff" strokeWidth={2} fill="url(#analyticsProductivityFill)" activeDot={{ r: 4, fill: "#c5b8ff", stroke: "#17151e", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="analytics-chart-legend"><span><i /> Daily recorded activity hours</span><span>{range} day view</span></div>
        </article>

        <article className="analytics-panel analytics-distribution-panel">
          <div className="analytics-panel-heading"><div><h3>Activity categories</h3><p>Count and time by category</p></div></div>
          <div className="analytics-donut-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categoryChart} dataKey="minutes" nameKey="name" innerRadius="63%" outerRadius="84%" paddingAngle={3} stroke="none">
                  {categoryChart.map((category) => <Cell key={category.name} fill={category.color} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 10 }}
                  formatter={(value, _name, item) => [`${formatHours(Number(value))} · ${item.payload.count} activities`, item.payload.name]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="analytics-donut-center"><strong>{formatHours(analytics.selectedActivityMinutes)}</strong><span>Selected period</span></div>
          </div>
          <div className="analytics-category-legend">
            {analytics.categoryData.map((category, index) => (
              <div key={category.name}>
                <span><i style={{ background: categoryColor(index) }} />{category.name}</span>
                <strong>{category.count} · {formatHours(category.minutes)} <small>{category.percentage}%</small></strong>
              </div>
            ))}
            {!hasActivities && <p className="analytics-empty-note">No activities recorded in this period.</p>}
          </div>
        </article>
      </section>

      <section className="analytics-lower-grid" aria-label="Habit and goal analytics">
        <article className="analytics-panel analytics-habits-panel">
          <div className="analytics-panel-heading"><div><h3>Habit analytics</h3><p>Scheduled completions in the selected period</p></div><span className="analytics-data-tag">{analytics.activeHabitCount} ACTIVE</span></div>
          <div className="analytics-habit-summary">
            <div><span>Period completion</span><strong>{analytics.habitCompletionRate === null ? "—" : `${analytics.habitCompletionRate}%`}</strong></div>
            <div><span>Best current streak</span><strong>{bestHabitStreak?.streak ?? "—"}{bestHabitStreak && <small> {bestHabitStreak.streakUnit}</small>}</strong></div>
            <div><span>Scheduled checks</span><strong>{analytics.totalHabitCompletions}<small> / {analytics.totalHabitExpected}</small></strong></div>
          </div>
          <div className="analytics-habit-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.habitTrend} margin={{ top: 8, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsHabitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#68c89e" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="#68c89e" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#85818f", fontSize: 9 }} interval="preserveStartEnd" minTickGap={23} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#777381", fontSize: 8 }} tickFormatter={(value: number) => `${value}%`} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 10 }} formatter={(value) => [`${value}%`, "Scheduled completion"]} />
                <Area type="monotone" dataKey="rate" name="Completion" stroke="#69c89e" strokeWidth={2} fill="url(#analyticsHabitFill)" connectNulls={false} activeDot={{ r: 4, fill: "#a0e2bf", stroke: "#17151e", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="analytics-habit-list">
            {analytics.habitConsistency.map((habit) => (
              <div className="analytics-habit-row" key={habit.id}>
                <span title={habit.name}>{habit.name}</span>
                <div className="analytics-mini-track"><i style={{ width: `${habit.rate}%` }} /></div>
                <strong>{habit.expected ? `${habit.rate}%` : "—"}</strong>
              </div>
            ))}
            {!hasHabits && <p className="analytics-empty-note">No active habits to analyze.</p>}
          </div>
        </article>

        <article className="analytics-panel analytics-goals-panel">
          <div className="analytics-panel-heading"><div><h3>Goal analytics</h3><p>Progress and milestones from your goals</p></div><span className="analytics-data-tag">{analytics.goals.length} GOALS</span></div>
          <div className="analytics-goal-stats">
            <div><span>Total goals</span><strong>{analytics.goals.length}</strong></div>
            <div><span>Active</span><strong>{analytics.activeGoalCount}</strong></div>
            <div><span>Completed</span><strong>{analytics.completedGoalCount}</strong></div>
            <div><span>Avg. progress</span><strong>{analytics.averageGoalProgress === null ? "—" : `${analytics.averageGoalProgress}%`}</strong></div>
          </div>
          <div className="analytics-goal-progress-list">
            {analytics.goals.map((goal) => (
              <div className="analytics-goal-row" key={goal.id}>
                <div><strong title={goal.title}>{goal.title}</strong><span>{goal.status} · due {formatDate(goal.targetDate)}</span></div>
                <div className="analytics-goal-track"><i style={{ width: `${Math.min(100, Math.max(0, goal.progress.percentage))}%` }} /></div>
                <b>{goal.progress.percentage}%</b>
              </div>
            ))}
            {!hasGoals && <p className="analytics-empty-note">No goals to analyze.</p>}
          </div>
          <div className="analytics-goal-breakdown">
            <span>Milestones · {analytics.milestoneCompleted} completed of {analytics.milestoneTotal}</span>
            <div className="analytics-goal-stacked" aria-label={`${analytics.activeGoalCount} active, ${analytics.completedGoalCount} completed`}>
              <i style={{ width: `${analytics.goals.length ? (analytics.activeGoalCount / analytics.goals.length) * 100 : 0}%` }} />
              <i style={{ width: `${analytics.goals.length ? (analytics.completedGoalCount / analytics.goals.length) * 100 : 0}%` }} />
            </div>
            <div>
              <span><i className="analytics-status-active" />Upcoming · {analytics.upcomingGoals.length}</span>
              <span><i className="analytics-status-complete" />Overdue · {analytics.overdueGoalCount}</span>
            </div>
          </div>
        </article>
      </section>

      <section className="analytics-insights-section" aria-labelledby="analytics-insights-title">
        <div className="analytics-insights-heading">
          <div><span className="app-kicker">SMALL CLUES, USEFUL DIRECTION</span><h3 id="analytics-insights-title">Productivity insights</h3><p>Observations appear when your recorded data supports them.</p></div>
          <span className="analytics-rule-badge"><AppIcon name="spark" size={13} /> Data-driven</span>
        </div>
        <div className="analytics-insights-grid">
          {analytics.insights.map((insight) => (
            <article className="analytics-insight-card" key={`${insight.label}-${insight.value}`}>
              <span className="analytics-insight-icon"><AppIcon name={insight.icon} size={16} /></span>
              <div><span>{insight.label}</span><strong>{insight.value}</strong></div>
            </article>
          ))}
          {!analytics.insights.length && <p className="analytics-empty-note">More activity history is needed before insights can be shown.</p>}
        </div>
      </section>
    </div>
  );
}

export default AnalyticsPage;
