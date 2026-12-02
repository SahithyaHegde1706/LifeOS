export type CalendarEvent = {
  id: string;
  type: "planner" | "habit" | "goal_deadline";
  dateKey: string;
  title: string;
  category: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  completed?: boolean;
  frequency?: string;
  relatedId: string;
  milestones?: { id: string; title: string; completed: boolean }[];
};

export type CalendarInput = {
  tasks: { _id: unknown; title: string; description?: string; category: string; dateKey: string; startTime: string; endTime: string; isCompleted: boolean }[];
  habits: { _id: unknown; title: string; category: string; frequency: string; selectedDays?: number[]; createdAt: Date }[];
  completions: { habit: unknown; dateKey: string; completed: boolean }[];
  goals: { _id: unknown; title: string; description?: string; category: string; targetDate: Date }[];
  milestones: { _id: unknown; goal: unknown; title: string; isCompleted: boolean }[];
};

function weekday(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function nextDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + 1));
  return value.toISOString().slice(0, 10);
}

function dateInZone(value: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function buildCalendarEvents(input: CalendarInput, startDate: string, endDate: string, timezone: string): CalendarEvent[] {
  const events: CalendarEvent[] = input.tasks.map((task) => ({
    id: `planner:${String(task._id)}`,
    type: "planner",
    dateKey: task.dateKey,
    title: task.title,
    category: task.category,
    description: task.description,
    startTime: task.startTime,
    endTime: task.endTime,
    completed: task.isCompleted,
    relatedId: String(task._id),
  }));
  const completionByHabitDay = new Map(input.completions.map((item) => [`${String(item.habit)}:${item.dateKey}`, item.completed]));
  const habits = input.habits.map((habit) => ({ ...habit, id: String(habit._id), createdDate: dateInZone(habit.createdAt, timezone) }));
  for (let dateKey = startDate; dateKey <= endDate; dateKey = nextDate(dateKey)) {
    const day = weekday(dateKey);
    for (const habit of habits) {
      if (dateKey < habit.createdDate) continue;
      const scheduled = habit.frequency === "Daily"
        || (habit.frequency === "Selected Days" && (habit.selectedDays ?? []).includes(day))
        || (habit.frequency === "Weekly" && day === 0);
      if (!scheduled) continue;
      events.push({
        id: `habit:${habit.id}:${dateKey}`,
        type: "habit",
        dateKey,
        title: habit.title,
        category: habit.category,
        completed: completionByHabitDay.get(`${habit.id}:${dateKey}`) ?? false,
        frequency: habit.frequency,
        relatedId: habit.id,
      });
    }
  }
  const milestonesByGoal = new Map<string, CalendarEvent["milestones"]>();
  for (const milestone of input.milestones) {
    const goalId = String(milestone.goal);
    const milestones = milestonesByGoal.get(goalId) ?? [];
    milestones.push({ id: String(milestone._id), title: milestone.title, completed: milestone.isCompleted });
    milestonesByGoal.set(goalId, milestones);
  }
  for (const goal of input.goals) {
    const dateKey = goal.targetDate.toISOString().slice(0, 10);
    if (dateKey < startDate || dateKey > endDate) continue;
    events.push({
      id: `goal:${String(goal._id)}`,
      type: "goal_deadline",
      dateKey,
      title: goal.title,
      description: goal.description,
      category: goal.category,
      relatedId: String(goal._id),
      milestones: milestonesByGoal.get(String(goal._id)) ?? [],
    });
  }
  return events.sort((a, b) => a.dateKey.localeCompare(b.dateKey)
    || (a.startTime ?? "").localeCompare(b.startTime ?? "")
    || a.type.localeCompare(b.type)
    || a.title.localeCompare(b.title));
}

export function isCalendarDateRange(startDate: unknown, endDate: unknown): startDate is string {
  if (typeof startDate !== "string" || typeof endDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return false;
  const valid = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  };
  if (!valid(startDate) || !valid(endDate)) return false;
  const difference = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000;
  return difference >= 0 && difference < 43;
}
