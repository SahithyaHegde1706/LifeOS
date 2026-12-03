import { ApiError } from "../api/client";
import { categories } from "./constants";
import { dateString } from "./dateUtils";
import type { Habit } from "./types";
import { isFrequency, isRecord } from "./validation";

export function parseHabit(value: unknown, completedDates: string[] = []): Habit {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !categories.includes(value.category as (typeof categories)[number]) ||
    !isFrequency(value.frequency) ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    (value.description !== undefined && typeof value.description !== "string") ||
    (value.selectedDays !== undefined &&
      (!Array.isArray(value.selectedDays) ||
        !value.selectedDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)))
  ) {
    throw new ApiError("The server returned an invalid habit response.", 0);
  }
  const selectedDays = (value.selectedDays as number[] | undefined) ?? [];
  if (value.frequency === "Selected Days" && selectedDays.length === 0) {
    throw new ApiError("The server returned a selected-days habit without any selected days.", 0);
  }
  return {
    id: value._id,
    name: value.title,
    description: value.description ?? "",
    category: value.category as Habit["category"],
    frequency: value.frequency,
    selectedDays,
    completedDates,
    createdAt: dateString(new Date(value.createdAt)),
  };
}

export function parsePaginatedResponse(value: unknown): { data: unknown[]; total: number } {
  if (
    !isRecord(value) ||
    value.success !== true ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination) ||
    typeof value.pagination.total !== "number" ||
    !Number.isInteger(value.pagination.total) ||
    value.pagination.total < 0
  ) {
    throw new ApiError("The server returned an invalid habits response.", 0);
  }
  return { data: value.data, total: value.pagination.total };
}

export function parseHabitResponse(value: unknown): Habit {
  if (!isRecord(value) || value.success !== true) {
    throw new ApiError("The server returned an invalid habit response.", 0);
  }
  return parseHabit(value.data);
}

