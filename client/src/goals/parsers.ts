import { ApiError } from "../api/client";
import { categories, priorities } from "./constants";
import type { Goal, Milestone } from "./types";
import { isDateKey, isOneOf, isRecord } from "./validation";

export function parseDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const date = value.slice(0, 10);
  return isDateKey(date) ? date : null;
}

export function parseProgress(value: unknown): Goal["progress"] {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.completed) ||
    !Number.isInteger(value.total) ||
    !Number.isInteger(value.percentage) ||
    (value.completed as number) < 0 ||
    (value.total as number) < 0 ||
    (value.completed as number) > (value.total as number) ||
    (value.percentage as number) < 0 ||
    (value.percentage as number) > 100
  ) {
    throw new ApiError("The server returned invalid goal progress.", 0);
  }
  const completed = value.completed as number;
  const total = value.total as number;
  const percentage = value.percentage as number;
  if (percentage !== (total === 0 ? 0 : Math.round((completed / total) * 100))) {
    throw new ApiError("The server returned inconsistent goal progress.", 0);
  }
  return { completed, total, percentage };
}

export function parseMilestone(value: unknown): Milestone {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.isCompleted !== "boolean" ||
    (value.completedAt !== undefined && value.completedAt !== null &&
      (typeof value.completedAt !== "string" || Number.isNaN(Date.parse(value.completedAt))))
  ) {
    throw new ApiError("The server returned an invalid milestone response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    completed: value.isCompleted,
    completedAt: typeof value.completedAt === "string" ? value.completedAt : null,
  };
}

export function parseGoal(value: unknown, includeMilestones = false): Goal {
  const startDate = isRecord(value) ? parseDate(value.startDate) : null;
  const targetDate = isRecord(value) ? parseDate(value.targetDate) : null;
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    (value.description !== undefined && typeof value.description !== "string") ||
    !isOneOf(value.category, categories) ||
    !isOneOf(value.priority, priorities) ||
    !isOneOf(value.status, ["Active", "Completed", "Archived"] as const) ||
    !startDate ||
    !targetDate ||
    targetDate < startDate ||
    (includeMilestones && !Array.isArray(value.milestones))
  ) {
    throw new ApiError("The server returned an invalid goal response.", 0);
  }
  const progress = parseProgress(value.progress);
  const milestones = includeMilestones ? (value.milestones as unknown[]).map(parseMilestone) : [];
  if (
    includeMilestones &&
    (milestones.length !== progress.total || milestones.filter((item) => item.completed).length !== progress.completed)
  ) {
    throw new ApiError("The server returned inconsistent goal milestones and progress.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    description: typeof value.description === "string" ? value.description : "",
    category: value.category,
    priority: value.priority,
    startDate,
    targetDate,
    status: value.status,
    progress,
    milestones,
  };
}

export function parseGoalResponse(value: unknown, includeMilestones = false): Goal {
  if (!isRecord(value) || value.success !== true) {
    throw new ApiError("The server returned an invalid goal response.", 0);
  }
  return parseGoal(value.data, includeMilestones);
}
