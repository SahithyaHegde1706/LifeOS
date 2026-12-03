export type HabitCategory = "Learning" | "Fitness" | "Health" | "Personal" | "Other";
export type Frequency = "Daily" | "Weekly" | "Selected Days";

export type Habit = {
  id: string;
  name: string;
  description: string;
  category: HabitCategory;
  frequency: Frequency;
  selectedDays: number[];
  completedDates: string[];
  createdAt: string;
};

export type HabitFormValue = Pick<Habit, "name" | "description" | "category" | "frequency" | "selectedDays">;
export type HabitCompletion = { dateKey: string; completed: boolean };
export type Weekday = { short: string; label: string; value: number };
export type WeeklyStat = { day: string; percent: number; completed: number; due: number };
