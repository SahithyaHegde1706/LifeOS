import { ApiError } from "../api/client";
import { categories, priorities } from "./constants";
import type { PlannerTask } from "./types";
import { isDateKey, isOneOf, isRecord, isTimeValue } from "./validation";

export function parsePlannerTask(value: unknown): PlannerTask {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    (value.description !== undefined && typeof value.description !== "string") ||
    !isOneOf(value.category, categories) ||
    !isOneOf(value.priority, priorities) ||
    !isDateKey(value.dateKey) ||
    !isTimeValue(value.startTime) ||
    !isTimeValue(value.endTime) ||
    value.endTime <= value.startTime ||
    typeof value.isCompleted !== "boolean" ||
    typeof value.isFocus !== "boolean"
  ) {
    throw new ApiError("The server returned an invalid planner task response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    description: typeof value.description === "string" ? value.description : "",
    category: value.category,
    priority: value.priority,
    dateKey: value.dateKey,
    startTime: value.startTime,
    endTime: value.endTime,
    isCompleted: value.isCompleted,
    isFocus: value.isFocus,
  };
}

export function parsePlannerTaskResponse(value: unknown): PlannerTask {
  if (!isRecord(value) || value.success !== true) {
    throw new ApiError("The server returned an invalid planner task response.", 0);
  }
  return parsePlannerTask(value.data);
}
