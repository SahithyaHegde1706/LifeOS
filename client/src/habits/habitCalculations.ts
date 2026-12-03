import { ApiError } from "../api/client";
import { weekdays } from "./constants";
import { shiftDate, weekdayOf, weekStart } from "./dateUtils";
import type { Habit, WeeklyStat } from "./types";

export function isDueOn(habit: Habit, date: string): boolean {
  if (date < habit.createdAt) return false;
  if (habit.frequency === "Daily") return true;
  if (habit.frequency === "Selected Days") return habit.selectedDays.includes(weekdayOf(date));

  const start = weekStart(date);
  const completedThisWeek = habit.completedDates.some((completedDate) => completedDate >= start && completedDate < date);
  return !completedThisWeek || isCompleted(habit, date);
}

export function isCompleted(habit: Habit, date: string): boolean {
  return habit.completedDates.includes(date);
}

export function currentStreak(habit: Habit, today: string): number {
  let date = isCompleted(habit, today) ? today : shiftDate(today, -1);
  if (habit.frequency === "Weekly") {
    const thisWeek = weekStart(today);
    const completedThisWeek = habit.completedDates.some((completedDate) => completedDate >= thisWeek && completedDate <= today);
    date = completedThisWeek ? today : shiftDate(thisWeek, -1);
  }

  let streak = 0;
  if (habit.frequency === "Weekly") {
    let start = weekStart(date);
    while (start >= weekStart(habit.createdAt)) {
      const end = shiftDate(start, 6);
      if (!habit.completedDates.some((completedDate) => completedDate >= start && completedDate <= end)) break;
      streak += 1;
      start = shiftDate(start, -7);
    }
    return streak;
  }

  while (date >= habit.createdAt) {
    if (habit.frequency === "Daily" || habit.selectedDays.includes(weekdayOf(date))) {
      if (!isCompleted(habit, date)) break;
      streak += 1;
    }
    date = shiftDate(date, -1);
  }
  return streak;
}

export function longestStreak(habit: Habit, today: string): number {
  if (habit.frequency === "Weekly") {
    let longest = 0;
    let current = 0;
    let start = weekStart(habit.createdAt);
    const end = weekStart(today);
    while (start <= end) {
      const weekEnd = shiftDate(start, 6);
      if (habit.completedDates.some((date) => date >= start && date <= weekEnd)) {
        current += 1;
        longest = Math.max(longest, current);
      } else {
        current = 0;
      }
      start = shiftDate(start, 7);
    }
    return longest;
  }

  let longest = 0;
  let current = 0;
  for (let date = habit.createdAt; date <= today; date = shiftDate(date, 1)) {
    const scheduled = habit.frequency === "Daily" || habit.selectedDays.includes(weekdayOf(date));
    if (!scheduled) continue;
    if (isCompleted(habit, date)) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return longest;
}

export function frequencyLabel(habit: Habit): string {
  if (habit.frequency !== "Selected Days") return habit.frequency;
  return habit.selectedDays
    .map((day) => weekdays.find((weekday) => weekday.value === day)?.short)
    .filter(Boolean)
    .join(", ") || "No days selected";
}

export function getWeeklyStats(habits: Habit[], today: string): WeeklyStat[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(today, index - 6);
    const due = habits.filter((habit) => isDueOn(habit, date));
    const completed = due.filter((habit) => isCompleted(habit, date)).length;
    return {
      day: new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" }),
      percent: due.length === 0 ? 0 : Math.round((completed / due.length) * 100),
      completed,
      due: due.length,
    };
  });
}

export function apiErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
