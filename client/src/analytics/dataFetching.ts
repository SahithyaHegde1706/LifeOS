import { ApiError, apiRequest } from "../api/client";
import { historyConcurrency, pageSize } from "./constants";
import { parseActivity, parseGoal, parseHabit, parsePlannerTask } from "./parsers";
import type { AnalyticsData, HabitRecord } from "./types";
import { isDateKey, isRecord } from "./validation";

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
