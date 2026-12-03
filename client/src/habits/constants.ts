import type { HabitCategory, HabitFormValue, Weekday } from "./types";

export const categories = ["Learning", "Fitness", "Health", "Personal", "Other"] as const satisfies readonly HabitCategory[];
export const weekdays: readonly Weekday[] = [
  { short: "Sun", label: "Sunday", value: 0 },
  { short: "Mon", label: "Monday", value: 1 },
  { short: "Tue", label: "Tuesday", value: 2 },
  { short: "Wed", label: "Wednesday", value: 3 },
  { short: "Thu", label: "Thursday", value: 4 },
  { short: "Fri", label: "Friday", value: 5 },
  { short: "Sat", label: "Saturday", value: 6 },
];
export const pageSize = 100;

export function emptyForm(): HabitFormValue {
  return {
    name: "",
    description: "",
    category: "Learning",
    frequency: "Daily",
    selectedDays: [],
  };
}
