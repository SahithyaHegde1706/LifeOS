import { localDateString } from "./activityUtils";
import type { ActivityForm, Category } from "./types";

export const categories: readonly Category[] = ["Work", "Learning", "Fitness", "Personal", "Other"];

export const categoryClass: Record<Category, string> = {
  Work: "activity-category-coding",
  Learning: "activity-category-study",
  Fitness: "activity-category-fitness",
  Personal: "activity-category-personal",
  Other: "activity-category-sleep",
};

export const emptyForm = (): ActivityForm => ({
  name: "",
  category: "Learning",
  hours: 0,
  minutes: 30,
  date: localDateString(new Date()),
  description: "",
});
