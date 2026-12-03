import type { Habit } from "./types";
import { shiftDate, weekStart, weekdayOf } from "./dateUtils";

export function isCompleted(habit: Habit, date: string): boolean {
  return habit.completedDates.includes(date);
}

export function isDueOn(habit: Habit, date: string): boolean {
  if (date < habit.createdAt) return false;
  if (habit.frequency === "Daily") return true;
  if (habit.frequency === "Selected Days") return habit.selectedDays.includes(weekdayOf(date));
  const start = weekStart(date);
  const completedThisWeek = habit.completedDates.some((completedDate) => completedDate >= start && completedDate < date);
  return !completedThisWeek || isCompleted(habit, date);
}

export function currentStreak(habit: Habit, today: string): number {
  let date = isCompleted(habit, today) ? today : shiftDate(today, -1);
  if (habit.frequency === "Weekly") {
    const startOfThisWeek = weekStart(today);
    const completedThisWeek = habit.completedDates.some((completedDate) =>
      completedDate >= startOfThisWeek && completedDate <= today);
    date = completedThisWeek ? today : shiftDate(startOfThisWeek, -1);
    let start = weekStart(date);
    let streak = 0;
    while (start >= weekStart(habit.createdAt)) {
      const end = shiftDate(start, 6);
      if (!habit.completedDates.some((completedDate) => completedDate >= start && completedDate <= end)) break;
      streak += 1;
      start = shiftDate(start, -7);
    }
    return streak;
  }

  let streak = 0;
  while (date >= habit.createdAt) {
    const scheduled = habit.frequency === "Daily" || habit.selectedDays.includes(weekdayOf(date));
    if (scheduled) {
      if (!isCompleted(habit, date)) break;
      streak += 1;
    }
    date = shiftDate(date, -1);
  }
  return streak;
}
