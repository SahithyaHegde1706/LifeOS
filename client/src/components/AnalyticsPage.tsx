import { useMemo, useState } from "react";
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
import AppIcon from "./AppIcon";

type Range = 7 | 30 | 90;
type DailySample = { date: string; hours: number; tasks: number; habits: number };

const ranges: Range[] = [7, 30, 90];
const categories = [
  { name: "Work", hours: 62, color: "#a18bff" },
  { name: "Learning", hours: 28, color: "#77aaf2" },
  { name: "Fitness", hours: 18, color: "#69c89e" },
  { name: "Personal", hours: 21, color: "#d891c8" },
  { name: "Other", hours: 11, color: "#d4ae6a" },
];
const habits = [
  { name: "Morning movement", completed: 27 },
  { name: "Daily planning", completed: 26 },
  { name: "Practice Spanish", completed: 24 },
  { name: "Journal", completed: 22 },
  { name: "Read 20 pages", completed: 18 },
];
const goals = [
  { name: "Build my portfolio", status: "Active", progress: 68 },
  { name: "Finish a UX course", status: "Active", progress: 52 },
  { name: "Run my first 10K", status: "Completed", progress: 100 },
  { name: "Read twelve books", status: "Active", progress: 41 },
  { name: "Create a morning routine", status: "Completed", progress: 100 },
];

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createDailySamples(): DailySample[] {
  const today = new Date();
  return Array.from({ length: 90 }, (_, index) => {
    const daysAgo = 89 - index;
    const date = new Date(today);
    date.setDate(today.getDate() - daysAgo);
    const weekdayBoost = [0.2, 1.5, 1.1, 1.8, 1.3, 0.6, 0.1][date.getDay()];
    const variation = ((index * 17) % 13) / 10;
    const habitCount = daysAgo < 7 ? 3 + (index % 3) : 2 + ((index * 7 + 3) % 4);
    return {
      date: localDateString(date),
      hours: Math.round((3.1 + weekdayBoost + variation) * 10) / 10,
      tasks: 3 + ((index * 5 + 2) % 6),
      habits: habitCount,
    };
  });
}

const dailySamples = createDailySamples();
const totalHabitCompletions = habits.reduce((total, habit) => total + habit.completed, 0);
const habitCompletionRate = Math.round((totalHabitCompletions / (habits.length * 30)) * 100);
const activeGoals = goals.filter((goal) => goal.status === "Active");
const completedGoals = goals.filter((goal) => goal.status === "Completed");
const averageGoalProgress = Math.round(goals.reduce((total, goal) => total + goal.progress, 0) / goals.length);
const mostConsistentHabit = habits.reduce((best, habit) => habit.completed > best.completed ? habit : best);
const leastConsistentHabit = habits.reduce((least, habit) => habit.completed < least.completed ? habit : least);
const mostProductiveCategory = categories.reduce((best, category) => category.hours > best.hours ? category : best);
const categoryTotalHours = categories.reduce((total, category) => total + category.hours, 0);
const weeklyHabitTrend = dailySamples.slice(-7).map((sample) => ({
  day: new Date(`${sample.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" }),
  rate: Math.round((sample.habits / habits.length) * 100),
}));

function formatHours(hours: number) {
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function rangeDelta(current: number, previous: number) {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function AnalyticsPage() {
  const [range, setRange] = useState<Range>(7);

  const chartData = useMemo(() => dailySamples.slice(-range).map((sample) => ({
    ...sample,
    label: formatDate(sample.date),
  })), [range]);
  const currentMonth = dailySamples.slice(-30);
  const previousMonth = dailySamples.slice(-60, -30);
  const totalProductiveHours = currentMonth.reduce((total, sample) => total + sample.hours, 0);
  const previousProductiveHours = previousMonth.reduce((total, sample) => total + sample.hours, 0);
  const tasksCompleted = currentMonth.reduce((total, sample) => total + sample.tasks, 0);
  const previousTasksCompleted = previousMonth.reduce((total, sample) => total + sample.tasks, 0);
  const productiveHourTrend = rangeDelta(totalProductiveHours, previousProductiveHours);
  const taskTrend = rangeDelta(tasksCompleted, previousTasksCompleted);
  const bestDay = dailySamples.reduce((best, sample) => sample.hours > best.hours ? sample : best);
  const currentStreak = [...dailySamples].reverse().findIndex((sample) => sample.habits < 3);
  const streakDays = currentStreak < 0 ? dailySamples.length : currentStreak;

  const insights = [
    { icon: "analytics" as const, label: "Most productive day", value: `${formatDate(bestDay.date)} · ${formatHours(bestDay.hours)} focused` },
    { icon: "activities" as const, label: "Leading category", value: `${mostProductiveCategory.name} · ${Math.round((mostProductiveCategory.hours / categoryTotalHours) * 100)}% of tracked time` },
    { icon: "habits" as const, label: "Most consistent habit", value: `${mostConsistentHabit.name} · ${mostConsistentHabit.completed} of 30 days` },
    { icon: "spark" as const, label: "Worth a little attention", value: `${leastConsistentHabit.name} · ${leastConsistentHabit.completed} of 30 days` },
  ];

  return (
    <div className="analytics-page">
      <div className="analytics-sample-notice"><span className="sample-indicator" /><strong>Illustrative sample analytics</strong><span>Not yet connected to your Activities, Habits, or Goals records.</span></div>

      <header className="analytics-page-heading">
        <div>
          <span className="app-kicker">PATTERNS THAT MOVE YOU FORWARD</span>
          <h2>Analytics &amp; Insights</h2>
          <p>A considered view of your time, habits, and goals.</p>
        </div>
        <span className="analytics-period-label"><AppIcon name="calendar" size={14} /> Sample period · last 30 days</span>
      </header>

      <section className="analytics-overview-grid" aria-label="Illustrative analytics overview">
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Total productive hours</span><i className="analytics-icon analytics-icon-violet"><AppIcon name="clock" size={16} /></i></div>
          <strong className="analytics-overview-value">{formatHours(totalProductiveHours)}</strong>
          <div className="analytics-trend-row"><span className={productiveHourTrend !== null && productiveHourTrend >= 0 ? "analytics-trend-up" : "analytics-trend-down"}>{productiveHourTrend !== null && productiveHourTrend >= 0 ? "↗" : "↘"} {Math.abs(productiveHourTrend ?? 0)}%</span><span>vs. previous 30 days</span></div>
        </article>
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Tasks completed</span><i className="analytics-icon analytics-icon-blue"><AppIcon name="check" size={16} /></i></div>
          <strong className="analytics-overview-value">{tasksCompleted}</strong>
          <div className="analytics-trend-row"><span className={taskTrend !== null && taskTrend >= 0 ? "analytics-trend-up" : "analytics-trend-down"}>{taskTrend !== null && taskTrend >= 0 ? "↗" : "↘"} {Math.abs(taskTrend ?? 0)}%</span><span>vs. previous 30 days</span></div>
        </article>
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Habit completion rate</span><i className="analytics-icon analytics-icon-green"><AppIcon name="habits" size={16} /></i></div>
          <strong className="analytics-overview-value">{habitCompletionRate}<small>%</small></strong>
          <div className="analytics-overview-progress"><span style={{ width: `${habitCompletionRate}%` }} /></div>
          <div className="analytics-trend-row"><span>Across {habits.length} sample habits</span></div>
        </article>
        <article className="analytics-overview-card">
          <div className="analytics-card-top"><span>Active goals</span><i className="analytics-icon analytics-icon-pink"><AppIcon name="goals" size={16} /></i></div>
          <strong className="analytics-overview-value">{activeGoals.length}</strong>
          <div className="analytics-trend-row"><span>{completedGoals.length} completed</span><span>of {goals.length} sample goals</span></div>
        </article>
      </section>

      <section className="analytics-main-grid" aria-label="Productivity and time distribution">
        <article className="analytics-panel analytics-productivity-panel">
          <div className="analytics-panel-heading">
            <div><h3>Productivity trends</h3><p>Illustrative focused hours by day</p></div>
            <div className="analytics-range-tabs" role="group" aria-label="Productivity chart date range">
              {ranges.map((days) => (
                <button key={days} type="button" className={range === days ? "analytics-range-active" : ""} aria-pressed={range === days} onClick={() => setRange(days)}>{days}D</button>
              ))}
            </div>
          </div>
          <div className="analytics-chart-summary"><strong>{formatHours(chartData.reduce((total, sample) => total + sample.hours, 0))}</strong><span>productive hours in selected range</span></div>
          <div className="analytics-productivity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 7, left: -18, bottom: 0 }}>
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
                  formatter={(value) => [`${value} hours`, "Productive time"]}
                />
                <Area type="monotone" dataKey="hours" name="Productive time" stroke="#a18bff" strokeWidth={2} fill="url(#analyticsProductivityFill)" activeDot={{ r: 4, fill: "#c5b8ff", stroke: "#17151e", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="analytics-chart-legend"><span><i /> Daily productive hours</span><span>{range} day view</span></div>
        </article>

        <article className="analytics-panel analytics-distribution-panel">
          <div className="analytics-panel-heading"><div><h3>Time distribution</h3><p>Illustrative hours by category</p></div><span className="analytics-sample-tag">SAMPLE</span></div>
          <div className="analytics-donut-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categories} dataKey="hours" nameKey="name" innerRadius="63%" outerRadius="84%" paddingAngle={3} stroke="none">
                  {categories.map((category) => <Cell key={category.name} fill={category.color} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 10 }}
                  formatter={(value) => [`${value} hours`, "Tracked"]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="analytics-donut-center"><strong>{categoryTotalHours}h</strong><span>Total tracked</span></div>
          </div>
          <div className="analytics-category-legend">
            {categories.map((category) => (
              <div key={category.name}><span><i style={{ background: category.color }} />{category.name}</span><strong>{category.hours}h <small>{Math.round((category.hours / categoryTotalHours) * 100)}%</small></strong></div>
            ))}
          </div>
        </article>
      </section>

      <section className="analytics-lower-grid" aria-label="Habit and goal analytics">
        <article className="analytics-panel analytics-habits-panel">
          <div className="analytics-panel-heading"><div><h3>Habit analytics</h3><p>Sample consistency across the last 30 days</p></div><span className="analytics-sample-tag">HABITS</span></div>
          <div className="analytics-habit-summary">
            <div><span>Overall completion</span><strong>{habitCompletionRate}%</strong></div>
            <div><span>Current streak</span><strong>{streakDays}<small> days</small></strong></div>
            <div><span>Most consistent</span><strong className="analytics-habit-name">{mostConsistentHabit.name}</strong></div>
          </div>
          <div className="analytics-habit-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyHabitTrend} margin={{ top: 8, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsHabitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#68c89e" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="#68c89e" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#85818f", fontSize: 9 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#777381", fontSize: 8 }} tickFormatter={(value: number) => `${value}%`} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 10 }} formatter={(value) => [`${value}%`, "Completion"]} />
                <Area type="monotone" dataKey="rate" name="Completion" stroke="#69c89e" strokeWidth={2} fill="url(#analyticsHabitFill)" activeDot={{ r: 4, fill: "#a0e2bf", stroke: "#17151e", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="analytics-habit-list">
            {habits.map((habit) => (
              <div className="analytics-habit-row" key={habit.name}>
                <span>{habit.name}</span><div className="analytics-mini-track"><i style={{ width: `${Math.round((habit.completed / 30) * 100)}%` }} /></div><strong>{Math.round((habit.completed / 30) * 100)}%</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="analytics-panel analytics-goals-panel">
          <div className="analytics-panel-heading"><div><h3>Goal analytics</h3><p>Illustrative progress across your goals</p></div><span className="analytics-sample-tag">GOALS</span></div>
          <div className="analytics-goal-stats">
            <div><span>Total goals</span><strong>{goals.length}</strong></div>
            <div><span>Active</span><strong>{activeGoals.length}</strong></div>
            <div><span>Completed</span><strong>{completedGoals.length}</strong></div>
            <div><span>Avg. progress</span><strong>{averageGoalProgress}%</strong></div>
          </div>
          <div className="analytics-goal-progress-list">
            {goals.map((goal) => (
              <div className="analytics-goal-row" key={goal.name}>
                <div><strong>{goal.name}</strong><span>{goal.status}</span></div>
                <div className="analytics-goal-track"><i style={{ width: `${goal.progress}%` }} /></div>
                <b>{goal.progress}%</b>
              </div>
            ))}
          </div>
          <div className="analytics-goal-breakdown">
            <span>Goal status breakdown</span>
            <div className="analytics-goal-stacked" aria-label={`${activeGoals.length} active, ${completedGoals.length} completed`}>
              <i style={{ width: `${(activeGoals.length / goals.length) * 100}%` }} />
              <i style={{ width: `${(completedGoals.length / goals.length) * 100}%` }} />
            </div>
            <div><span><i className="analytics-status-active" />Active · {activeGoals.length}</span><span><i className="analytics-status-complete" />Completed · {completedGoals.length}</span></div>
          </div>
        </article>
      </section>

      <section className="analytics-insights-section" aria-labelledby="analytics-insights-title">
        <div className="analytics-insights-heading"><div><span className="app-kicker">SMALL CLUES, USEFUL DIRECTION</span><h3 id="analytics-insights-title">Productivity insights</h3><p>Simple observations calculated from the illustrative sample data.</p></div><span className="analytics-rule-badge"><AppIcon name="spark" size={13} /> Rule-based</span></div>
        <div className="analytics-insights-grid">
          {insights.map((insight) => (
            <article className="analytics-insight-card" key={insight.label}>
              <span className="analytics-insight-icon"><AppIcon name={insight.icon} size={16} /></span>
              <div><span>{insight.label}</span><strong>{insight.value}</strong></div>
            </article>
          ))}
        </div>
      </section>

      <p className="analytics-disclaimer">Every chart, metric, and insight on this page is illustrative sample data. Analytics are not yet connected to your actual activity, habit, or goal records.</p>
    </div>
  );
}

export default AnalyticsPage;
