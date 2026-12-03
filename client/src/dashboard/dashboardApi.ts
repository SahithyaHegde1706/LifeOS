import { ApiError, apiRequest } from "../api/client";
import { habitHistoryConcurrency, pageSize } from "./constants";
import { parseActivity, parseGoal, parseHabit, parsePlannerTask } from "./parsers";
import type { DashboardData, Habit, PlannerTask } from "./types";
import { isDateKey, isRecord } from "./validation";

export function apiErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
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
  const histories = await mapWithConcurrency(habits, habitHistoryConcurrency, (habit) => fetchHabitCompletions(habit.id));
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

export async function fetchDashboardData(today: string): Promise<DashboardData> {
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
