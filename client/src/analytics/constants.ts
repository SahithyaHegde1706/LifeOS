import type { ActivityCategory } from "./types";

export const categories: readonly ActivityCategory[] = ["Work", "Learning", "Fitness", "Personal", "Other"];
export const pageSize = 100;
export const historyConcurrency = 4;
export const categoryColors = ["#a18bff", "#77aaf2", "#69c89e", "#d891c8", "#d4ae6a"];

export function categoryColor(index: number): string {
  return categoryColors[index] ?? categoryColors[0];
}
