import type { ActivityCategory, GoalStatus, HabitCategory, PlannerCategory } from "./types";

export const activityCategories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const satisfies readonly ActivityCategory[];
export const habitCategories = ["Learning", "Fitness", "Health", "Personal", "Other"] as const satisfies readonly HabitCategory[];
export const plannerCategories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const satisfies readonly PlannerCategory[];
export const goalStatuses = ["Active", "Completed", "Archived"] as const satisfies readonly GoalStatus[];
export const pageSize = 100;
export const habitHistoryConcurrency = 4;

export const categoryColors: Record<ActivityCategory, string> = {
  Work: "#846fe0",
  Learning: "#668ecf",
  Fitness: "#70b995",
  Personal: "#af7bb7",
  Other: "#7d7889",
};
