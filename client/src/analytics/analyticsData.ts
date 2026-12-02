import { ApiError, apiRequest } from "../api/client";

export type DateRange = 7 | 30 | 90;
export type ActivityCategory = "Work" | "Learning" | "Fitness" | "Personal" | "Other";
export type HabitFrequency = "Daily" | "Weekly" | "Selected Days";

export type ActivityRecord = {
  id: string;
  category: ActivityCategory;
  duration: number;
  date: string;
};

export type HabitRecord = {
  id: string;
  title: string;
  frequency: HabitFrequency;
  selectedDays: number[];
  isActive: boolean;
  createdAt: string;
  completedDates: string[];
};

export type GoalRecord = {
  id: string;
  title: string;
  status: "Active" | "Completed" | "Archived";
  targetDate: string;
  progress: { completed: number; total: number; percentage: number };
};

export type PlannerRecord = {
  id: string;
  date: string;
  isCompleted: boolean;
  title: string;
  category: ActivityCategory;
  startTime: string;
  endTime: string;
};
export type AnalyticsData = {
  activities: ActivityRecord[];
  habits: HabitRecord[];
  goals: GoalRecord[];
  plannerTasks: PlannerRecord[];
};

export type AnalyticsResult = {
  allTimeActivityCount: number;
  allTimeActivityMinutes: number;
  averageDailyMinutes: number;
  chartData: { date: string; label: string; hours: number }[];
  categoryData: { name: ActivityCategory; count: number; minutes: number; percentage: number }[];
  selectedActivityCount: number;
  selectedActivityMinutes: number;
  mostProductiveDay: { date: string; minutes: number } | null;
  completedPlannerTasks: number;
  habitCompletionRate: number | null;
  activeHabitCount: number;
  habitTrend: { date: string; day: string; rate: number | null }[];
  habitConsistency: {
    id: string;
    name: string;
    completed: number;
    expected: number;
    rate: number;
    streak: number;
    streakUnit: "days" | "weeks";
  }[];
  totalHabitCompletions: number;
  totalHabitExpected: number;
  goals: GoalRecord[];
  activeGoalCount: number;
  completedGoalCount: number;
  averageGoalProgress: number | null;
  milestoneCompleted: number;
  milestoneTotal: number;
  upcomingGoals: GoalRecord[];
  overdueGoalCount: number;
  insights: { icon: "analytics" | "activities" | "habits" | "goals"; label: string; value: string }[];
};

const categories: readonly ActivityCategory[] = ["Work", "Learning", "Fitness", "Personal", "Other"];
const pageSize = 100;
const historyConcurrency = 4;
const categoryColors = ["#a18bff", "#77aaf2", "#69c89e", "#d891c8", "#d4ae6a"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function dateKeyFromDate(value: unknown, resource: string): string {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new ApiError(`The server returned an invalid ${resource} date.`, 0);
  }
  const dateKey = value.slice(0, 10);
  if (!isDateKey(dateKey)) throw new ApiError(`The server returned an invalid ${resource} date.`, 0);
  return dateKey;
}

function parseActivity(value: unknown): ActivityRecord {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.category !== "string" ||
    !categories.includes(value.category as ActivityCategory) ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    value.duration <= 0
  ) {
    throw new ApiError("The server returned an invalid activity response.", 0);
  }
  return {
    id: value._id,
    category: value.category as ActivityCategory,
    duration: value.duration,
    date: dateKeyFromDate(value.date, "activity"),
  };
}

function parseHabit(value: unknown): Omit<HabitRecord, "completedDates"> {
  const createdAt = isRecord(value) ? value.createdAt : undefined;
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    (value.frequency !== "Daily" && value.frequency !== "Weekly" && value.frequency !== "Selected Days") ||
    typeof value.isActive !== "boolean" ||
    typeof createdAt !== "string" ||
    Number.isNaN(Date.parse(createdAt)) ||
    (value.selectedDays !== undefined &&
      (!Array.isArray(value.selectedDays) ||
        !value.selectedDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6))) ||
    (value.frequency === "Selected Days" &&
      (!Array.isArray(value.selectedDays) || value.selectedDays.length === 0))
  ) {
    throw new ApiError("The server returned an invalid habit response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    frequency: value.frequency,
    selectedDays: (value.selectedDays as number[] | undefined) ?? [],
    isActive: value.isActive,
    createdAt: localDateKey(new Date(createdAt)),
  };
}

function parseGoal(value: unknown): GoalRecord {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    (value.status !== "Active" && value.status !== "Completed" && value.status !== "Archived") ||
    !isRecord(value.progress) ||
    !Number.isInteger(value.progress.completed) ||
    !Number.isInteger(value.progress.total) ||
    typeof value.progress.percentage !== "number" ||
    !Number.isFinite(value.progress.percentage) ||
    (value.progress.completed as number) < 0 ||
    (value.progress.total as number) < 0 ||
    (value.progress.completed as number) > (value.progress.total as number) ||
    value.progress.percentage < 0 ||
    value.progress.percentage > 100
  ) {
    throw new ApiError("The server returned an invalid goal response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    status: value.status,
    targetDate: dateKeyFromDate(value.targetDate, "goal"),
    progress: {
      completed: value.progress.completed as number,
      total: value.progress.total as number,
      percentage: value.progress.percentage,
    },
  };
}

function parsePlannerTask(value: unknown): PlannerRecord {
  if (
    !isRecord(value) || typeof value._id !== "string" || typeof value.isCompleted !== "boolean" || !isDateKey(value.dateKey) ||
    typeof value.title !== "string" || !categories.includes(value.category as ActivityCategory) ||
    typeof value.startTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime) ||
    typeof value.endTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime) ||
    value.endTime <= value.startTime
  ) {
    throw new ApiError("The server returned an invalid planner task response.", 0);
  }
  return {
    id: value._id,
    date: value.dateKey,
    isCompleted: value.isCompleted,
    title: value.title,
    category: value.category as ActivityCategory,
    startTime: value.startTime,
    endTime: value.endTime,
  };
}

async function fetchAllPages(path: string, resource: string): Promise<unknown[]> {
  const records: unknown[] = [];
  let page = 1;
  let total = 0;
  do {
    const separator = path.includes("?") ? "&" : "?";
    const response = await apiRequest(`${path}${separator}page=${page}&limit=${pageSize}`);
    if (
      !isRecord(response) ||
      response.success !== true ||
      !Array.isArray(response.data) ||
      !isRecord(response.pagination) ||
      response.pagination.page !== page ||
      response.pagination.limit !== pageSize ||
      !Number.isInteger(response.pagination.total) ||
      (response.pagination.total as number) < 0
    ) {
      throw new ApiError(`The server returned an invalid ${resource} response.`, 0);
    }
    if (response.data.length === 0 && records.length < (response.pagination.total as number)) {
      throw new ApiError(`The ${resource} list could not be loaded completely. Please retry.`, 0);
    }
    records.push(...response.data);
    total = response.pagination.total as number;
    page += 1;
  } while (records.length < total);
  return records;
}

async function fetchHabitHistory(habitId: string): Promise<string[]> {
  const entries = await fetchAllPages(`/habits/${encodeURIComponent(habitId)}/completions`, "habit completion history");
  return entries.map((entry) => {
    if (!isRecord(entry) || !isDateKey(entry.dateKey) || typeof entry.completed !== "boolean") {
      throw new ApiError("The server returned invalid habit completion history.", 0);
    }
    return entry.completed ? entry.dateKey : "";
  }).filter(Boolean);
}

async function fetchHistories(habits: Omit<HabitRecord, "completedDates">[]): Promise<HabitRecord[]> {
  const activeHabits = habits.filter((habit) => habit.isActive);
  const histories = new Map<string, string[]>();
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(historyConcurrency, activeHabits.length) }, async () => {
    while (nextIndex < activeHabits.length) {
      const habit = activeHabits[nextIndex];
      nextIndex += 1;
      histories.set(habit.id, await fetchHabitHistory(habit.id));
    }
  });
  await Promise.all(workers);
  return activeHabits.map((habit) => ({ ...habit, completedDates: histories.get(habit.id) ?? [] }));
}

export async function fetchAnalyticsData(): Promise<AnalyticsData> {
  const [activityRecords, habitRecords, goalRecords, plannerRecords] = await Promise.all([
    fetchAllPages("/activities", "activities"),
    fetchAllPages("/habits", "habits"),
    fetchAllPages("/goals", "goals"),
    fetchAllPages("/planner", "planner tasks"),
  ]);
  const habits = await fetchHistories(habitRecords.map(parseHabit));
  return {
    activities: activityRecords.map(parseActivity),
    habits,
    goals: goalRecords.map(parseGoal),
    plannerTasks: plannerRecords.map(parsePlannerTask),
  };
}

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftDate(value: string, amount: number): string {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

function weekday(value: string): number {
  return new Date(`${value}T12:00:00`).getDay();
}

function rangeStart(today: string, range: DateRange): string {
  return shiftDate(today, -(range - 1));
}

function withinRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

function activityPeriod(activities: ActivityRecord[], start: string, end: string) {
  const selected = activities.filter((activity) => withinRange(activity.date, start, end));
  return {
    records: selected,
    minutes: selected.reduce((total, activity) => total + activity.duration, 0),
    activeDays: new Set(selected.map((activity) => activity.date)).size,
  };
}

function expectedHabitOccurrences(habit: HabitRecord, start: string, end: string, today: string) {
  const firstDate = habit.createdAt > start ? habit.createdAt : start;
  const lastDate = today < end ? today : end;
  if (firstDate > lastDate) return [] as { date: string; completed: boolean }[];

  if (habit.frequency === "Weekly") {
    const occurrences: { date: string; completed: boolean }[] = [];
    const weekStart = shiftDate(firstDate, -((weekday(firstDate) + 6) % 7));
    for (let week = weekStart; week <= lastDate; week = shiftDate(week, 7)) {
      const weekEnd = shiftDate(week, 6);
      const completions = habit.completedDates.filter((date) => date >= week && date <= weekEnd);
      if (completions.some((date) => date < start)) continue;
      const completionDate = completions.find((date) => withinRange(date, start, end));
      const occurrenceDate = completionDate ?? weekEnd;
      if (occurrenceDate <= lastDate && withinRange(occurrenceDate, start, end)) {
        occurrences.push({ date: occurrenceDate, completed: Boolean(completionDate) });
      }
    }
    return occurrences;
  }

  const occurrences: { date: string; completed: boolean }[] = [];
  for (let date = firstDate; date <= lastDate; date = shiftDate(date, 1)) {
    if (habit.frequency === "Selected Days" && !habit.selectedDays.includes(weekday(date))) continue;
    occurrences.push({ date, completed: habit.completedDates.includes(date) });
  }
  return occurrences;
}

function habitStreak(habit: HabitRecord, today: string): number {
  if (habit.frequency === "Weekly") {
    const currentWeek = shiftDate(today, -((weekday(today) + 6) % 7));
    const completedThisWeek = habit.completedDates.some((date) => date >= currentWeek && date <= today);
    let week = completedThisWeek ? currentWeek : shiftDate(currentWeek, -7);
    let streak = 0;
    while (week >= shiftDate(habit.createdAt, -((weekday(habit.createdAt) + 6) % 7))) {
      const end = shiftDate(week, 6);
      if (!habit.completedDates.some((date) => date >= week && date <= end)) break;
      streak += 1;
      week = shiftDate(week, -7);
    }
    return streak;
  }

  let streak = 0;
  for (let date = today; date >= habit.createdAt; date = shiftDate(date, -1)) {
    const scheduled = habit.frequency === "Daily" || habit.selectedDays.includes(weekday(date));
    if (!scheduled) continue;
    if (!habit.completedDates.includes(date)) break;
    streak += 1;
  }
  return streak;
}

function percentage(completed: number, expected: number): number | null {
  return expected === 0 ? null : Math.round((completed / expected) * 100);
}

function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
}

function formatDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function makeInsights(
  activities: ActivityRecord[],
  habits: HabitRecord[],
  currentStart: string,
  currentEnd: string,
  range: DateRange,
  goals: GoalRecord[],
  today: string,
): AnalyticsResult["insights"] {
  const insights: AnalyticsResult["insights"] = [];
  const current = activityPeriod(activities, currentStart, currentEnd);
  if (current.activeDays >= 3) {
    const productiveDay = [...current.records.reduce((daily, activity) => {
      daily.set(activity.date, (daily.get(activity.date) ?? 0) + activity.duration);
      return daily;
    }, new Map<string, number>())].sort((a, b) => b[1] - a[1])[0];
    if (productiveDay) {
      insights.push({
        icon: "analytics",
        label: "Most productive day",
        value: `${formatDate(productiveDay[0])} · ${formatHours(productiveDay[1])} tracked.`,
      });
    }
  }
  const previousStart = shiftDate(currentStart, -range);
  const previousEnd = shiftDate(currentStart, -1);
  const previous = activityPeriod(activities, previousStart, previousEnd);

  const categoryMinutes = new Map<ActivityCategory, number>();
  for (const activity of current.records) {
    categoryMinutes.set(activity.category, (categoryMinutes.get(activity.category) ?? 0) + activity.duration);
  }
  const leadingCategory = [...categoryMinutes.entries()].sort((a, b) => b[1] - a[1])[0];
  if (
    leadingCategory &&
    current.records.length >= 3 &&
    current.activeDays >= 2 &&
    current.minutes > 0 &&
    leadingCategory[1] / current.minutes >= 0.4
  ) {
    insights.push({
      icon: "activities",
      label: "Time concentration",
      value: `${leadingCategory[0]} accounts for ${Math.round((leadingCategory[1] / current.minutes) * 100)}% of tracked activity time.`,
    });
  }
  if (current.activeDays >= 3 && previous.activeDays >= 3 && previous.minutes > 0) {
    const change = Math.round(((current.minutes - previous.minutes) / previous.minutes) * 100);
    if (change !== 0) {
      insights.push({
        icon: "analytics",
        label: change > 0 ? "Activity time increased" : "Activity time decreased",
        value: `${Math.abs(change)}% ${change > 0 ? "more" : "less"} time tracked than in the previous ${range} days.`,
      });
    }
  }

  const midpoint = shiftDate(currentStart, Math.floor((range - 1) / 2));
  const priorHalfEnd = shiftDate(midpoint, -1);
  const recentHabitRows = habits.map((habit) => {
    const earlier = expectedHabitOccurrences(habit, currentStart, priorHalfEnd, today);
    const later = expectedHabitOccurrences(habit, midpoint, currentEnd, today);
    return {
      earlierCompleted: earlier.filter((item) => item.completed).length,
      laterCompleted: later.filter((item) => item.completed).length,
      earlierExpected: earlier.length,
      laterExpected: later.length,
    };
  });
  const earlierExpected = recentHabitRows.reduce((total, item) => total + item.earlierExpected, 0);
  const laterExpected = recentHabitRows.reduce((total, item) => total + item.laterExpected, 0);
  const earlierCompleted = recentHabitRows.reduce((total, item) => total + item.earlierCompleted, 0);
  const laterCompleted = recentHabitRows.reduce((total, item) => total + item.laterCompleted, 0);
  if (earlierExpected >= 3 && laterExpected >= 3) {
    const earlierRate = percentage(earlierCompleted, earlierExpected) ?? 0;
    const laterRate = percentage(laterCompleted, laterExpected) ?? 0;
    if (Math.abs(laterRate - earlierRate) >= 10) {
      insights.push({
        icon: "habits",
        label: laterRate > earlierRate ? "Habit consistency improving" : "Habit consistency declining",
        value: `Scheduled habit completion moved from ${earlierRate}% to ${laterRate}% in this period.`,
      });
    }
  }

  const upcoming = goals.find((goal) =>
    goal.status === "Active" &&
    goal.targetDate >= today &&
    goal.targetDate <= shiftDate(today, 7) &&
    goal.progress.total > goal.progress.completed,
  );
  if (upcoming) {
    insights.push({
      icon: "goals",
      label: "Upcoming goal deadline",
      value: `${upcoming.title} is due ${formatDate(upcoming.targetDate)} with ${upcoming.progress.total - upcoming.progress.completed} milestone(s) remaining.`,
    });
  }
  return insights;
}

export function calculateAnalytics(data: AnalyticsData, range: DateRange, today: string): AnalyticsResult {
  const start = rangeStart(today, range);
  const selectedPeriod = activityPeriod(data.activities, start, today);
  const dailyMinutes = new Map<string, number>();
  for (const activity of selectedPeriod.records) {
    dailyMinutes.set(activity.date, (dailyMinutes.get(activity.date) ?? 0) + activity.duration);
  }
  const chartData = Array.from({ length: range }, (_, index) => {
    const date = shiftDate(start, index);
    return {
      date,
      label: new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      hours: Math.round(((dailyMinutes.get(date) ?? 0) / 60) * 10) / 10,
    };
  });
  const productiveEntry = [...dailyMinutes.entries()].sort((a, b) => b[1] - a[1])[0];
  const mostProductiveDay = selectedPeriod.activeDays >= 3 && productiveEntry
    ? { date: productiveEntry[0], minutes: productiveEntry[1] }
    : null;

  const categoryData = categories.map((name) => {
    const records = selectedPeriod.records.filter((activity) => activity.category === name);
    const minutes = records.reduce((total, activity) => total + activity.duration, 0);
    return {
      name,
      count: records.length,
      minutes,
      percentage: selectedPeriod.minutes === 0 ? 0 : Math.round((minutes / selectedPeriod.minutes) * 100),
    };
  });

  const activeHabits = data.habits.filter((habit) => habit.isActive);
  const consistency = activeHabits.map((habit) => {
    const occurrences = expectedHabitOccurrences(habit, start, today, today);
    const completed = occurrences.filter((item) => item.completed).length;
    return {
      id: habit.id,
      name: habit.title,
      completed,
      expected: occurrences.length,
      rate: percentage(completed, occurrences.length) ?? 0,
      streak: habitStreak(habit, today),
      streakUnit: habit.frequency === "Weekly" ? "weeks" as const : "days" as const,
    };
  });
  const totalHabitCompletions = consistency.reduce((total, habit) => total + habit.completed, 0);
  const totalHabitExpected = consistency.reduce((total, habit) => total + habit.expected, 0);
  const habitTrend = chartData.map(({ date, label }) => {
    const due = activeHabits.flatMap((habit) => expectedHabitOccurrences(habit, date, date, today));
    const complete = due.filter((item) => item.completed).length;
    return { date, day: label, rate: percentage(complete, due.length) };
  });

  const activeGoals = data.goals.filter((goal) => goal.status === "Active");
  const completedGoals = data.goals.filter((goal) => goal.status === "Completed");
  const milestoneCompleted = data.goals.reduce((total, goal) => total + goal.progress.completed, 0);
  const milestoneTotal = data.goals.reduce((total, goal) => total + goal.progress.total, 0);
  const averageGoalProgress = data.goals.length === 0
    ? null
    : Math.round(data.goals.reduce((total, goal) => total + goal.progress.percentage, 0) / data.goals.length);
  const upcomingGoals = activeGoals
    .filter((goal) => goal.targetDate >= today && goal.targetDate <= shiftDate(today, 7))
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const allTimeActivityMinutes = data.activities.reduce((total, activity) => total + activity.duration, 0);

  return {
    allTimeActivityCount: data.activities.length,
    allTimeActivityMinutes,
    averageDailyMinutes: selectedPeriod.minutes / range,
    chartData,
    categoryData,
    selectedActivityCount: selectedPeriod.records.length,
    selectedActivityMinutes: selectedPeriod.minutes,
    mostProductiveDay,
    completedPlannerTasks: data.plannerTasks.filter((task) => task.isCompleted && withinRange(task.date, start, today)).length,
    habitCompletionRate: percentage(totalHabitCompletions, totalHabitExpected),
    activeHabitCount: activeHabits.length,
    habitTrend,
    habitConsistency: consistency,
    totalHabitCompletions,
    totalHabitExpected,
    goals: data.goals,
    activeGoalCount: activeGoals.length,
    completedGoalCount: completedGoals.length,
    averageGoalProgress,
    milestoneCompleted,
    milestoneTotal,
    upcomingGoals,
    overdueGoalCount: activeGoals.filter((goal) => goal.targetDate < today).length,
    insights: makeInsights(data.activities, activeHabits, start, today, range, data.goals, today),
  };
}

export function categoryColor(index: number): string {
  return categoryColors[index] ?? categoryColors[0];
}

export { formatDate, formatHours, rangeStart, shiftDate };
