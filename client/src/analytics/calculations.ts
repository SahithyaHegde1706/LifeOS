import { categories } from "./constants";
import { expectedHabitOccurrences, habitStreak, rangeStart, shiftDate, withinRange } from "./dateUtils";
import type { ActivityRecord, AnalyticsData, AnalyticsResult, DateRange, HabitRecord } from "./types";

function activityPeriod(activities: ActivityRecord[], start: string, end: string) {
  const selected = activities.filter((activity) => withinRange(activity.date, start, end));
  return {
    records: selected,
    minutes: selected.reduce((total, activity) => total + activity.duration, 0),
    activeDays: new Set(selected.map((activity) => activity.date)).size,
  };
}

function percentage(completed: number, expected: number): number | null {
  return expected === 0 ? null : Math.round((completed / expected) * 100);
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
  };
}
