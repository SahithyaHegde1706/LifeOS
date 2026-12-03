import type { DateRange, HabitRecord } from "./types";

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function shiftDate(value: string, amount: number): string {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

function weekday(value: string): number {
  return new Date(`${value}T12:00:00`).getDay();
}

export function rangeStart(today: string, range: DateRange): string {
  return shiftDate(today, -(range - 1));
}

export function withinRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

export function expectedHabitOccurrences(habit: HabitRecord, start: string, end: string, today: string) {
  const firstDate = habit.createdAt > start ? habit.createdAt : start;
  const lastDate = today < end ? today : end;
  if (firstDate > lastDate) return [] as { date: string; completed: boolean }[];

  if (habit.frequency === "Weekly") {
    const occurrences: { date: string; completed: boolean }[] = [];
    const weekStart = shiftDate(firstDate, -((weekday(firstDate) + 6) % 7));
    for (let week = weekStart; week <= lastDate; week = shiftDate(week, 7)) {
      const weekEnd = shiftDate(week, 6);
      const completions = habit.completedDates.filter((date) => date >= week && date <= weekEnd);
      if (completions.some((date) => date < start)) continue;
      const completionDate = completions.find((date) => withinRange(date, start, end));
      const occurrenceDate = completionDate ?? weekEnd;
      if (occurrenceDate <= lastDate && withinRange(occurrenceDate, start, end)) {
        occurrences.push({ date: occurrenceDate, completed: Boolean(completionDate) });
      }
    }
    return occurrences;
  }

  const occurrences: { date: string; completed: boolean }[] = [];
  for (let date = firstDate; date <= lastDate; date = shiftDate(date, 1)) {
    if (habit.frequency === "Selected Days" && !habit.selectedDays.includes(weekday(date))) continue;
    occurrences.push({ date, completed: habit.completedDates.includes(date) });
  }
  return occurrences;
}

export function habitStreak(habit: HabitRecord, today: string): number {
  if (habit.frequency === "Weekly") {
    const currentWeek = shiftDate(today, -((weekday(today) + 6) % 7));
    const completedThisWeek = habit.completedDates.some((date) => date >= currentWeek && date <= today);
    let week = completedThisWeek ? currentWeek : shiftDate(currentWeek, -7);
    let streak = 0;
    while (week >= shiftDate(habit.createdAt, -((weekday(habit.createdAt) + 6) % 7))) {
      const end = shiftDate(week, 6);
      if (!habit.completedDates.some((date) => date >= week && date <= end)) break;
      streak += 1;
      week = shiftDate(week, -7);
    }
    return streak;
  }

  let streak = 0;
  for (let date = today; date >= habit.createdAt; date = shiftDate(date, -1)) {
    const scheduled = habit.frequency === "Daily" || habit.selectedDays.includes(weekday(date));
    if (!scheduled) continue;
    if (!habit.completedDates.includes(date)) break;
    streak += 1;
  }
  return streak;
}

export function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
}

export function formatDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
