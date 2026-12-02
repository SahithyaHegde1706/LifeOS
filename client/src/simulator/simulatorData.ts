import type { AnalyticsData, GoalRecord, HabitRecord, PlannerRecord } from "../analytics/analyticsData";

export const DAILY_CAPACITY_MINUTES = 16 * 60;
export const ACTIVITY_HISTORY_DAYS = 30;

export type PlannerItem = PlannerRecord & { id: string };
export type SimulatorData = Omit<AnalyticsData, "plannerTasks"> & { plannerTasks: PlannerItem[] };
export type ScenarioBlock = { id: string; title: string; category: string; minutes: number };
export type Scenario = {
  taskMinutes: Record<string, number>;
  habitMinutes: Record<string, number>;
  blocks: ScenarioBlock[];
  goalMinutes: Record<string, number>;
};
export type RoutineBaseline = {
  recordedDailyAverage: number;
  recordedCategoryAverages: Record<string, number>;
  plannerMinutes: number;
  plannerTasks: PlannerItem[];
  activeHabits: HabitRecord[];
  activeGoals: GoalRecord[];
};
export type RoutineProjection = {
  dailyMinutes: number;
  weeklyMinutes: number;
  remainingDailyMinutes: number;
  overAllocatedMinutes: number;
  categoryMinutes: Record<string, number>;
  weeklyCategoryMinutes: Record<string, number>;
  conflicts: string[];
  goalMinutes: Record<string, number>;
};

const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;

function dateOffset(key: string, offset: number): string {
  const date = new Date(`${key}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function createBaseline(data: SimulatorData, today: string): RoutineBaseline {
  const start = dateOffset(today, -(ACTIVITY_HISTORY_DAYS - 1));
  const recent = data.activities.filter((activity) => activity.date >= start && activity.date <= today);
  const categoryTotals: Record<string, number> = Object.fromEntries(categories.map((category) => [category, 0]));
  recent.forEach((activity) => { categoryTotals[activity.category] += positiveMinutes(activity.duration); });
  const todayTasks = data.plannerTasks.filter((task) => task.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime));
  return {
    recordedDailyAverage: recent.reduce((sum, item) => sum + positiveMinutes(item.duration), 0) / ACTIVITY_HISTORY_DAYS,
    recordedCategoryAverages: Object.fromEntries(categories.map((category) => [category, categoryTotals[category] / ACTIVITY_HISTORY_DAYS])),
    plannerMinutes: todayTasks.reduce((sum, task) => sum + taskDuration(task), 0),
    plannerTasks: todayTasks,
    activeHabits: data.habits.filter((habit) => habit.isActive),
    activeGoals: data.goals.filter((goal) => goal.status === "Active"),
  };
}

function positiveMinutes(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function taskDuration(task: Pick<PlannerRecord, "startTime" | "endTime">): number {
  const [startH, startM] = task.startTime.split(":").map(Number);
  const [endH, endM] = task.endTime.split(":").map(Number);
  return Math.max(0, endH * 60 + endM - startH * 60 - startM);
}

export function createInitialScenario(baseline: RoutineBaseline): Scenario {
  return {
    taskMinutes: Object.fromEntries(baseline.plannerTasks.map((task) => [task.id, taskDuration(task)])),
    habitMinutes: Object.fromEntries(baseline.activeHabits.map((habit) => [habit.id, 0])),
    blocks: [],
    goalMinutes: {},
  };
}

export function projectRoutine(baseline: RoutineBaseline, scenario: Scenario): RoutineProjection {
  const categoryMinutes: Record<string, number> = Object.fromEntries([...categories, "Habits", "Goal time"].map((category) => [category, 0]));
  const taskMinutes = baseline.plannerTasks.map((task) => positiveMinutes(scenario.taskMinutes[task.id]));
  baseline.plannerTasks.forEach((task, index) => { categoryMinutes[task.category] += taskMinutes[index]; });
  const habitTotal = baseline.activeHabits.reduce((sum, habit) => sum + positiveMinutes(scenario.habitMinutes[habit.id]), 0);
  const blockTotal = scenario.blocks.reduce((sum, block) => {
    const minutes = positiveMinutes(block.minutes);
    categoryMinutes[block.category] = (categoryMinutes[block.category] ?? 0) + minutes;
    return sum + minutes;
  }, 0);
  const goalMinutes = Object.fromEntries(baseline.activeGoals.map((goal) => [goal.id, positiveMinutes(scenario.goalMinutes[goal.id])]));
  const goalTotal = Object.values(goalMinutes).reduce((sum, minutes) => sum + minutes, 0);
  categoryMinutes.Habits = habitTotal;
  categoryMinutes["Goal time"] = goalTotal;
  const dailyMinutes = taskMinutes.reduce((sum, minutes) => sum + minutes, 0) + habitTotal + blockTotal + goalTotal;
  const weeklyCategoryMinutes = Object.fromEntries(Object.entries(categoryMinutes).map(([category, minutes]) => [category, minutes * 7]));
  const conflicts: string[] = [];
  baseline.plannerTasks.forEach((task, index) => {
    const duration = taskMinutes[index];
    const [hour, minute] = task.startTime.split(":").map(Number);
    const end = hour * 60 + minute + duration;
    const adjustedEnd = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
    const next = baseline.plannerTasks[index + 1];
    if (next && adjustedEnd > next.startTime) conflicts.push(`${task.title} may overlap ${next.title}`);
  });
  return {
    dailyMinutes,
    weeklyMinutes: dailyMinutes * 7,
    remainingDailyMinutes: Math.max(0, DAILY_CAPACITY_MINUTES - dailyMinutes),
    overAllocatedMinutes: Math.max(0, dailyMinutes - DAILY_CAPACITY_MINUTES),
    categoryMinutes,
    weeklyCategoryMinutes,
    conflicts,
    goalMinutes,
  };
}

export function resetScenario(baseline: RoutineBaseline): Scenario {
  return createInitialScenario(baseline);
}

