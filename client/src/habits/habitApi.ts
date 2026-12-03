import { ApiError, apiRequest } from "../api/client";
import { pageSize } from "./constants";
import { parseHabit, parseHabitResponse, parsePaginatedResponse } from "./parsers";
import type { Habit } from "./types";
import { isDateKey, isRecord } from "./validation";

export async function fetchAllPages(path: string): Promise<unknown[]> {
  const result: unknown[] = [];
  let page = 1;
  let total = 0;
  do {
    const response = parsePaginatedResponse(await apiRequest(`${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=${pageSize}`));
    if (response.data.length === 0 && result.length < response.total) {
      throw new ApiError("The server returned an incomplete paginated response.", 0);
    }
    result.push(...response.data);
    total = response.total;
    page += 1;
  } while (result.length < total);
  return result;
}

export async function fetchHabitCompletions(habitId: string): Promise<string[]> {
  const entries = await fetchAllPages(`/habits/${encodeURIComponent(habitId)}/completions`);
  const dates: string[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || !isDateKey(entry.dateKey) || typeof entry.completed !== "boolean") {
      throw new ApiError("The server returned invalid habit completion history.", 0);
    }
    if (entry.completed) dates.push(entry.dateKey);
  }
  return [...new Set(dates)].sort();
}

export async function fetchHabits(): Promise<Habit[]> {
  const records = await fetchAllPages("/habits?isActive=true");
  const habits = records.map((record) => parseHabit(record));
  const histories = await Promise.all(habits.map((habit) => fetchHabitCompletions(habit.id)));
  return habits.map((habit, index) => ({ ...habit, completedDates: histories[index] }));
}

export async function saveHabit(habitId: string | null, body: unknown): Promise<Habit> {
  const response = habitId === null
    ? await apiRequest("/habits", { method: "POST", body })
    : await apiRequest(`/habits/${encodeURIComponent(habitId)}`, { method: "PATCH", body });
  return parseHabitResponse(response);
}

export async function updateHabitCompletion(habitId: string, today: string, wasCompleted: boolean): Promise<void> {
  const response = wasCompleted
    ? await apiRequest(`/habits/${encodeURIComponent(habitId)}/completions/${today}`, { method: "DELETE" })
    : await apiRequest(`/habits/${encodeURIComponent(habitId)}/completions`, { method: "POST", body: { dateKey: today } });
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
    throw new ApiError("The server returned an invalid completion response.", 0);
  }
  if (wasCompleted) {
    if (response.data.dateKey !== today || typeof response.data.id !== "string") {
      throw new ApiError("The server returned an invalid completion response.", 0);
    }
  } else if (response.data.dateKey !== today || response.data.completed !== true) {
    throw new ApiError("The server returned an invalid completion response.", 0);
  }
}

export async function deleteHabit(habitId: string): Promise<void> {
  const response = await apiRequest(`/habits/${encodeURIComponent(habitId)}`, { method: "DELETE" });
  if (!isRecord(response) || response.success !== true || !isRecord(response.data) || response.data.id !== habitId) {
    throw new ApiError("The server returned an invalid delete response.", 0);
  }
}
