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
import { ApiError, apiRequest } from "../api/client";
import AppIcon from "./AppIcon";

const activityCategories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const habitCategories = ["Learning", "Fitness", "Health", "Personal", "Other"] as const;
const plannerCategories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const goalStatuses = ["Active", "Completed", "Archived"] as const;
const pageSize = 100;
const categoryColors: Record<(typeof activityCategories)[number], string> = {
  Work: "#846fe0",
  Learning: "#668ecf",
  Fitness: "#70b995",
  Personal: "#af7bb7",
  Other: "#7d7889",
};

type ActivityCategory = (typeof activityCategories)[number];
type Activity = {
  id: string;
  title: string;
  category: ActivityCategory;
  duration: number;
  dateKey: string;
};
type HabitFrequency = "Daily" | "Weekly" | "Selected Days";
type Habit = {
  id: string;
  title: string;
  frequency: HabitFrequency;
  selectedDays: number[];
  createdAt: string;
  completedDates: string[];
};
type GoalStatus = (typeof goalStatuses)[number];
type Goal = {
  id: string;
  title: string;
  status: GoalStatus;
  targetDate: string;
  progress: { completed: number; total: number; percentage: number };
};
type PlannerTask = {
  id: string;
  title: string;
  category: (typeof plannerCategories)[number];
  dateKey: string;
  startTime: string;
  endTime: string;
  isCompleted: boolean;
  isFocus: boolean;
};
type DashboardData = {
  activities: Activity[];
  habits: Habit[];
  goals: Goal[];
  tasks: PlannerTask[];
};
type ChartDay = { dateKey: string; label: string; hours: number; activityCount: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

function dateFromResponse(value: unknown) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return null;
  const dateKey = value.slice(0, 10);
  return isDateKey(dateKey) ? dateKey : null;
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === "string" && values.includes(value as T);
}

function parseActivity(value: unknown): Activity {
  const dateKey = isRecord(value) ? dateFromResponse(value.date) : null;
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !isOneOf(value.category, activityCategories) ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    value.duration <= 0 ||
    !dateKey
  ) {
    throw new ApiError("The server returned an invalid activity response.", 0);
  }
  return { id: value._id, title: value.title, category: value.category, duration: value.duration, dateKey };
}

function parseHabit(value: unknown): Habit {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !isOneOf(value.category, habitCategories) ||
    !isOneOf(value.frequency, ["Daily", "Weekly", "Selected Days"] as const) ||
    value.isActive !== true ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    (value.selectedDays !== undefined &&
      (!Array.isArray(value.selectedDays) ||
        !value.selectedDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)))
  ) {
    throw new ApiError("The server returned an invalid active habit response.", 0);
  }
  const selectedDays = (value.selectedDays as number[] | undefined) ?? [];
  if (value.frequency === "Selected Days" && selectedDays.length === 0) {
    throw new ApiError("The server returned a selected-days habit without any selected days.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    frequency: value.frequency,
    selectedDays,
    createdAt: localDateKey(new Date(value.createdAt)),
    completedDates: [],
  };
}

function parseGoal(value: unknown): Goal {
  const targetDate = isRecord(value) ? dateFromResponse(value.targetDate) : null;
  const progress = isRecord(value) && isRecord(value.progress) ? value.progress : null;
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !isOneOf(value.status, goalStatuses) ||
    !targetDate ||
    !progress ||
    !Number.isInteger(progress.completed) ||
    !Number.isInteger(progress.total) ||
    !Number.isInteger(progress.percentage) ||
    (progress.completed as number) < 0 ||
    (progress.total as number) < 0 ||
    (progress.completed as number) > (progress.total as number) ||
    (progress.percentage as number) < 0 ||
    (progress.percentage as number) > 100
  ) {
    throw new ApiError("The server returned an invalid goal response.", 0);
  }
  const completed = progress.completed as number;
  const total = progress.total as number;
  const percentage = progress.percentage as number;
  if (percentage !== (total === 0 ? 0 : Math.round((completed / total) * 100))) {
    throw new ApiError("The server returned inconsistent goal progress.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    status: value.status,
    targetDate,
    progress: { completed, total, percentage },
  };
}

function parsePlannerTask(value: unknown, expectedDate: string): PlannerTask {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !isOneOf(value.category, plannerCategories) ||
    !isDateKey(value.dateKey) ||
    value.dateKey !== expectedDate ||
    typeof value.startTime !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime) ||
    typeof value.endTime !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime) ||
    value.endTime <= value.startTime ||
    typeof value.isCompleted !== "boolean" ||
    typeof value.isFocus !== "boolean"
  ) {
    throw new ApiError("The server returned an invalid planner task response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    category: value.category,
    dateKey: value.dateKey,
    startTime: value.startTime,
    endTime: value.endTime,
    isCompleted: value.isCompleted,
    isFocus: value.isFocus,
  };
}

function parsePage(value: unknown, resource: string, page: number) {
  if (
    !isRecord(value) ||
    value.success !== true ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination) ||
    value.pagination.page !== page ||
    !Number.isInteger(value.pagination.total) ||
    (value.pagination.total as number) < 0
  ) {
    throw new ApiError(`The server returned an invalid ${resource} response.`, 0);
  }
  return { data: value.data, total: value.pagination.total as number };
}

async function fetchAllPages(path: string, resource: string): Promise<unknown[]> {
  const records: unknown[] = [];
  let page = 1;
  let total = 0;
  do {
    const separator = path.includes("?") ? "&" : "?";
    const response = parsePage(
      await apiRequest(`${path}${separator}page=${page}&limit=${pageSize}`),
      resource,
      page,
    );
    if (response.data.length === 0 && records.length < response.total) {
      throw new ApiError(`The ${resource} list could not be loaded completely. Please retry.`, 0);
    }
    records.push(...response.data);
    total = response.total;
    page += 1;
  } while (records.length < total);
  return records;
}

async function mapWithConcurrency<T, R>(items: T[], concurrency: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let failed = false;
  let failure: unknown;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (!failed) {
      const index = nextIndex++;
      if (index >= items.length) return;
      try {
        results[index] = await mapper(items[index]);
      } catch (error) {
        if (!failed) failure = error;
        failed = true;
      }
    }
  });
  await Promise.all(workers);
  if (failed) throw failure;
  return results;
}

async function fetchHabitCompletions(habitId: string): Promise<string[]> {
  const entries = await fetchAllPages(`/habits/${encodeURIComponent(habitId)}/completions`, "habit completions");
  const completedDates: string[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || !isDateKey(entry.dateKey) || typeof entry.completed !== "boolean") {
      throw new ApiError("The server returned invalid habit completion history.", 0);
    }
    if (entry.completed) completedDates.push(entry.dateKey);
  }
  return [...new Set(completedDates)].sort();
}

async function fetchHabits(): Promise<Habit[]> {
  const habitRecords = await fetchAllPages("/habits?isActive=true", "active habits");
  const habits = habitRecords.map(parseHabit);
  const histories = await mapWithConcurrency(habits, 4, (habit) => fetchHabitCompletions(habit.id));
  return habits.map((habit, index) => ({ ...habit, completedDates: histories[index] }));
}

async function fetchPlannerTasks(dateKey: string): Promise<PlannerTask[]> {
  const records = await fetchAllPages(`/planner?dateKey=${encodeURIComponent(dateKey)}`, "planner tasks");
  const tasks = records.map((record) => parsePlannerTask(record, dateKey));
  if (tasks.filter((task) => task.isFocus).length > 1) {
    throw new ApiError("The server returned more than one focus task for today.", 0);
  }
  return tasks.sort((left, right) => left.startTime.localeCompare(right.startTime));
}

async function fetchDashboardData(today: string): Promise<DashboardData> {
  const [activityRecords, habits, goalRecords, tasks] = await Promise.all([
    fetchAllPages("/activities", "activities"),
    fetchHabits(),
    fetchAllPages("/goals", "goals"),
    fetchPlannerTasks(today),
  ]);
  return {
    activities: activityRecords.map(parseActivity),
    habits,
    goals: goalRecords.map(parseGoal),
    tasks,
  };
}

function weekdayOf(value: string) {
  return new Date(`${value}T12:00:00`).getDay();
}

function weekStart(value: string) {
  return shiftDate(value, -((weekdayOf(value) + 6) % 7));
}

function isCompleted(habit: Habit, date: string) {
  return habit.completedDates.includes(date);
}

function isDueOn(habit: Habit, date: string) {
  if (date < habit.createdAt) return false;
  if (habit.frequency === "Daily") return true;
  if (habit.frequency === "Selected Days") return habit.selectedDays.includes(weekdayOf(date));
  const start = weekStart(date);
  const completedThisWeek = habit.completedDates.some((completedDate) => completedDate >= start && completedDate < date);
  return !completedThisWeek || isCompleted(habit, date);
}

function currentStreak(habit: Habit, today: string) {
  let date = isCompleted(habit, today) ? today : shiftDate(today, -1);
  if (habit.frequency === "Weekly") {
    const startOfThisWeek = weekStart(today);
    const completedThisWeek = habit.completedDates.some((completedDate) =>
      completedDate >= startOfThisWeek && completedDate <= today);
    date = completedThisWeek ? today : shiftDate(startOfThisWeek, -1);
    let start = weekStart(date);
    let streak = 0;
    while (start >= weekStart(habit.createdAt)) {
      const end = shiftDate(start, 6);
      if (!habit.completedDates.some((completedDate) => completedDate >= start && completedDate <= end)) break;
      streak += 1;
      start = shiftDate(start, -7);
    }
    return streak;
  }

  let streak = 0;
  while (date >= habit.createdAt) {
    const scheduled = habit.frequency === "Daily" || habit.selectedDays.includes(weekdayOf(date));
    if (scheduled) {
      if (!isCompleted(habit, date)) break;
      streak += 1;
    }
    date = shiftDate(date, -1);
  }
  return streak;
}

function formatDuration(minutes: number) {
  const roundedMinutes = Math.round(minutes);
  const hours = Math.floor(roundedMinutes / 60);
  const remainingMinutes = roundedMinutes % 60;
  if (hours === 0) return `${remainingMinutes}m`;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}m`;
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, options);
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function apiErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

function DashboardPage() {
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
  const metrics = useMemo(() => {
    if (!data) return null;
    const activitiesByCategory = new Map<ActivityCategory, number>();
    let totalMinutes = 0;
    for (const activity of data.activities) {
      totalMinutes += activity.duration;
      activitiesByCategory.set(
        activity.category,
        (activitiesByCategory.get(activity.category) ?? 0) + activity.duration,
      );
    }

    const dueHabits = data.habits.filter((habit) => isDueOn(habit, today));
    const completedHabits = dueHabits.filter((habit) => isCompleted(habit, today));
    const bestStreak = data.habits
      .map((habit) => ({ habit, count: currentStreak(habit, today) }))
      .filter(({ count }) => count > 0)
      .sort((left, right) => right.count - left.count)[0] ?? null;
    const activeGoals = data.goals.filter((goal) =>
      goal.status === "Active" && !(goal.progress.total > 0 && goal.progress.completed === goal.progress.total));
    const completedGoals = data.goals.filter((goal) =>
      goal.status !== "Archived" &&
      (goal.status === "Completed" || (goal.progress.total > 0 && goal.progress.completed === goal.progress.total)));
    const upcomingGoal = activeGoals
      .filter((goal) => goal.targetDate >= today)
      .sort((left, right) => left.targetDate.localeCompare(right.targetDate))[0] ?? null;
    const averageGoalProgress = activeGoals.length === 0
      ? 0
      : Math.round(activeGoals.reduce((sum, goal) => sum + goal.progress.percentage, 0) / activeGoals.length);
    const focusTask = data.tasks.find((task) => task.isFocus) ?? null;
    const completedTasks = data.tasks.filter((task) => task.isCompleted).length;
    const chartActivities = data.activities.filter((activity) =>
      activity.dateKey >= shiftDate(today, -(rangeDays - 1)) && activity.dateKey <= today);
    const chartDays: ChartDay[] = Array.from({ length: rangeDays }, (_, index) => {
      const dateKey = shiftDate(today, index - (rangeDays - 1));
      const activities = chartActivities.filter((activity) => activity.dateKey === dateKey);
      return {
        dateKey,
        label: formatDate(dateKey, rangeDays === 7
          ? { weekday: "short" }
          : { month: "short", day: "numeric" }),
        hours: activities.reduce((sum, activity) => sum + activity.duration, 0) / 60,
        activityCount: activities.length,
      };
    });
    const rangeCategoryMinutes = activityCategories
      .map((category) => ({
        category,
        minutes: chartActivities
          .filter((activity) => activity.category === category)
          .reduce((sum, activity) => sum + activity.duration, 0),
      }))
      .filter((item) => item.minutes > 0);
    const rangeMinutes = chartActivities.reduce((sum, activity) => sum + activity.duration, 0);
    const recentActivities = [...data.activities]
      .sort((left, right) => right.dateKey.localeCompare(left.dateKey))
      .slice(0, 3);

    return {
      totalMinutes,
      activitiesByCategory,
      dueHabits,
      completedHabits,
      habitCompletionPercent: dueHabits.length === 0 ? 0 : Math.round((completedHabits.length / dueHabits.length) * 100),
      bestStreak,
      activeGoals,
      completedGoals,
      upcomingGoal,
      averageGoalProgress,
      focusTask,
      completedTasks,
      pendingTasks: data.tasks.length - completedTasks,
      chartDays,
      chartActivities,
      rangeCategoryMinutes,
      rangeMinutes,
      recentActivities,
    };
  }, [data, rangeDays, today]);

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
          <p>Here’s how your day is taking shape.</p>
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

export default DashboardPage;
