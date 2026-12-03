import type { Category, Priority, TaskFormValue } from "./types";

export const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const satisfies readonly Category[];
export const priorities = ["Low", "Medium", "High"] as const satisfies readonly Priority[];
export const pageSize = 100;

export const defaultTaskValues: TaskFormValue = {
  title: "",
  description: "",
  category: "Work",
  priority: "Medium",
  startTime: "09:00",
  endTime: "10:00",
};
