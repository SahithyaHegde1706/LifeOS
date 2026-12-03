import { ApiError } from "../api/client";
import { categories } from "./constants";
import { localDateKey } from "./dateUtils";
import type { ActivityCategory, ActivityRecord, GoalRecord, HabitRecord, PlannerRecord } from "./types";
import { dateKeyFromDate, isDateKey, isRecord } from "./validation";

export function parseActivity(value: unknown): ActivityRecord {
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

export function parseHabit(value: unknown): Omit<HabitRecord, "completedDates"> {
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

export function parseGoal(value: unknown): GoalRecord {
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

export function parsePlannerTask(value: unknown): PlannerRecord {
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
