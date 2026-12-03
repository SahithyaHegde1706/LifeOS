import { activityCategories } from "./constants";
import { formatDate, shiftDate } from "./dateUtils";
import { currentStreak, isCompleted, isDueOn } from "./habitUtils";
import type { ActivityCategory, ChartDay, DashboardData, DashboardMetrics } from "./types";

export function calculateDashboardMetrics(data: DashboardData, today: string, rangeDays: number): DashboardMetrics {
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
}
