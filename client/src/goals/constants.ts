import type { Filter, GoalCategory, Priority } from "./types";

export const categories = ["Learning", "Career", "Fitness", "Personal"] as const satisfies readonly GoalCategory[];
export const priorities = ["Low", "Medium", "High"] as const satisfies readonly Priority[];
export const filters = ["All goals", "Active", "Completed", "Overdue", "Archived"] as const satisfies readonly Filter[];
export const pageSize = 100;
