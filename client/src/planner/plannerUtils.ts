import { ApiError } from "../api/client";
import { defaultTaskValues } from "./constants";
import type { PlannerTask, TaskFormValue } from "./types";

export function emptyTask(): TaskFormValue {
  return { ...defaultTaskValues };
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

export function taskOverlaps(
  task: Pick<PlannerTask, "startTime" | "endTime">,
  other: Pick<PlannerTask, "startTime" | "endTime">,
): boolean {
  return task.startTime < other.endTime && task.endTime > other.startTime;
}
