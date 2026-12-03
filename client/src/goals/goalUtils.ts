import { ApiError } from "../api/client";
import { dateString, shiftDate } from "./dateUtils";
import type { Goal, GoalDisplayStatus, GoalForm } from "./types";

export function emptyGoal(): GoalForm {
  return {
    title: "",
    description: "",
    category: "Personal",
    priority: "Medium",
    startDate: dateString(new Date()),
    targetDate: shiftDate(30),
    status: "Active",
  };
}

export function goalDisplayStatus(goal: Goal, currentDate: string): GoalDisplayStatus {
  if (goal.status === "Archived") return "archived";
  if (goal.status === "Completed" || (goal.progress.total > 0 && goal.progress.completed === goal.progress.total)) {
    return "completed";
  }
  if (goal.targetDate < currentDate) return "overdue";
  return "active";
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

export function sortGoals(goals: Goal[]): Goal[] {
  return [...goals].sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.id.localeCompare(b.id));
}

