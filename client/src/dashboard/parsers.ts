import { ApiError } from "../api/client";
import { activityCategories, goalStatuses, habitCategories, plannerCategories } from "./constants";
import { localDateKey } from "./dateUtils";
import type { Activity, Goal, Habit, PlannerTask } from "./types";
import { dateFromResponse, isDateKey, isOneOf, isRecord } from "./validation";

export function parseActivity(value: unknown): Activity {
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

export function parseHabit(value: unknown): Habit {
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

export function parseGoal(value: unknown): Goal {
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

export function parsePlannerTask(value: unknown, expectedDate: string): PlannerTask {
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
