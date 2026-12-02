import { Types } from "mongoose";
import Goal from "../models/goal.model.js";
import Habit from "../models/habit.model.js";
import HabitCompletion from "../models/habit-completion.model.js";
import Notification from "../models/notification.model.js";
import PlannerTask from "../models/planner-task.model.js";
import User from "../models/user.model.js";

export type NotificationType = "habit_reminder" | "goal_upcoming" | "goal_overdue" | "planner_task";
export type RelatedEntityType = "Habit" | "Goal" | "PlannerTask";
export type ReminderCandidate = {
  type: NotificationType;
  title: string;
  message: string;
  relatedEntity: { type: RelatedEntityType; id: string };
  eventKey: string;
  scheduledFor?: Date;
};

export type ReminderPreferences = { habits?: boolean; goals?: boolean; planner?: boolean };

export function filterReminderCandidates(candidates: ReminderCandidate[], preferences: ReminderPreferences = {}): ReminderCandidate[] {
  return candidates.filter((candidate) => {
    if (candidate.type === "habit_reminder") return preferences.habits !== false;
    if (candidate.type === "planner_task") return preferences.planner !== false;
    return preferences.goals !== false;
  });
}

export type ReminderSources = {
  habits: { _id: Types.ObjectId; title: string; frequency: string; selectedDays?: number[]; createdAt: Date }[];
  completions: { habit: Types.ObjectId; dateKey: string; completed: boolean }[];
  goals: { _id: Types.ObjectId; title: string; targetDate: Date }[];
  tasks: { _id: Types.ObjectId; title: string; dateKey: string; startTime: string; isCompleted: boolean }[];
};

export type NotificationRecord = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntity: { type: RelatedEntityType; id: string };
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  scheduledFor?: Date;
};

export interface NotificationRepository {
  createIfMissing(userId: string, candidate: ReminderCandidate): Promise<void>;
  list(userId: string): Promise<NotificationRecord[]>;
  unreadCount(userId: string): Promise<number>;
  markRead(userId: string, notificationId: string): Promise<NotificationRecord | null>;
  markAllRead(userId: string, readAt: Date): Promise<number>;
}

function dateKeyInZone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function clockInZone(date: Date, timezone: string): { hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  return { hour: Number(parts.find((item) => item.type === "hour")?.value ?? 0), minute: Number(parts.find((item) => item.type === "minute")?.value ?? 0) };
}

function dateFromKey(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function shiftDateKey(value: string, offset: number): string {
  const date = dateFromKey(value);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function weekday(value: string): number {
  return dateFromKey(value).getUTCDay();
}

function mondayWeekStart(value: string): string {
  return shiftDateKey(value, -((weekday(value) + 6) % 7));
}

function dayDistance(from: string, to: string): number {
  return Math.round((dateFromKey(to).getTime() - dateFromKey(from).getTime()) / 86_400_000);
}

function goalDateKey(date: Date): string {
  // Goal dates are stored as UTC-midnight calendar dates by the existing API.
  return date.toISOString().slice(0, 10);
}

function localDateKeyForInstant(date: Date, timezone: string): string {
  return dateKeyInZone(date, timezone);
}

function safeTitle(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Untitled";
}

export function buildReminderCandidates(sources: ReminderSources, now: Date, timezone: string): ReminderCandidate[] {
  const today = dateKeyInZone(now, timezone);
  const clock = clockInZone(now, timezone);
  const minuteOfDay = clock.hour * 60 + clock.minute;
  const candidates: ReminderCandidate[] = [];
  const completionsByHabit = new Map<string, Set<string>>();
  for (const completion of sources.completions) {
    if (!completion.completed) continue;
    const dates = completionsByHabit.get(String(completion.habit)) ?? new Set<string>();
    dates.add(completion.dateKey);
    completionsByHabit.set(String(completion.habit), dates);
  }

  for (const habit of sources.habits) {
    const createdDate = localDateKeyForInstant(habit.createdAt, timezone);
    if (!habit.title || today < createdDate) continue;
    const dueToday = habit.frequency === "Daily" || (habit.frequency === "Selected Days" && (habit.selectedDays ?? []).includes(weekday(today)));
    const weekStart = mondayWeekStart(today);
    const completedDates = completionsByHabit.get(String(habit._id)) ?? new Set<string>();
    const weekCompleted = [...completedDates].some((date) => date >= weekStart && date <= today);
    const dailyReminderDue = dueToday && minuteOfDay >= 18 * 60 && !completedDates.has(today);
    const weeklyReminderDue = habit.frequency === "Weekly" && weekday(today) === 0 && minuteOfDay >= 18 * 60 && !weekCompleted;
    if (!dailyReminderDue && !weeklyReminderDue) continue;
    const period = weeklyReminderDue ? `week:${weekStart}` : `day:${today}`;
    candidates.push({
      type: "habit_reminder",
      title: "Habit reminder",
      message: `Your habit “${safeTitle(habit.title)}” is still incomplete ${weeklyReminderDue ? "this week" : "today"}.`,
      relatedEntity: { type: "Habit", id: String(habit._id) },
      eventKey: `habit:${habit._id}:${period}`,
    });
  }

  for (const goal of sources.goals) {
    if (!goal.title) continue;
    const deadline = goalDateKey(goal.targetDate);
    const daysRemaining = dayDistance(today, deadline);
    const threshold = daysRemaining === 7 ? "7d" : daysRemaining === 1 ? "1d" : daysRemaining === 0 ? "today" : undefined;
    const overdue = daysRemaining < 0;
    if (!threshold && !overdue) continue;
    candidates.push({
      type: overdue ? "goal_overdue" : "goal_upcoming",
      title: overdue ? "Overdue goal" : "Upcoming goal deadline",
      message: overdue
        ? `The deadline for “${safeTitle(goal.title)}” has passed. Review your next step.`
        : `“${safeTitle(goal.title)}” is due ${threshold === "today" ? "today" : `in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`}.`,
      relatedEntity: { type: "Goal", id: String(goal._id) },
      eventKey: `goal:${goal._id}:${deadline}:${overdue ? "overdue" : threshold}`,
      scheduledFor: goal.targetDate,
    });
  }

  const tomorrow = shiftDateKey(today, 1);
  for (const task of sources.tasks) {
    if (task.isCompleted || !task.title || (task.dateKey !== today && task.dateKey !== tomorrow)) continue;
    const [hours, minutes] = task.startTime.split(":").map(Number);
    const taskMinute = hours * 60 + minutes;
    const offset = task.dateKey === today ? 0 : 1;
    const minutesUntil = offset * 1440 + taskMinute - minuteOfDay;
    if (minutesUntil < 0 || minutesUntil > 15) continue;
    candidates.push({
      type: "planner_task",
      title: "Planner task coming up",
      message: `“${safeTitle(task.title)}” starts in ${minutesUntil === 0 ? "less than a minute" : `${minutesUntil} minute${minutesUntil === 1 ? "" : "s"}`}.`,
      relatedEntity: { type: "PlannerTask", id: String(task._id) },
      eventKey: `task:${task._id}:${task.dateKey}:${task.startTime}`,
    });
  }
  return candidates;
}

function toRecord(value: {
  _id: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntity: { type: RelatedEntityType; id: Types.ObjectId };
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  scheduledFor?: Date;
}): NotificationRecord {
  return {
    id: String(value._id),
    type: value.type,
    title: value.title,
    message: value.message,
    relatedEntity: { type: value.relatedEntity.type, id: String(value.relatedEntity.id) },
    isRead: value.isRead,
    ...(value.readAt ? { readAt: value.readAt } : {}),
    createdAt: value.createdAt,
    ...(value.scheduledFor ? { scheduledFor: value.scheduledFor } : {}),
  };
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export const mongoNotificationRepository: NotificationRepository = {
  async createIfMissing(userId, candidate) {
    try {
      await Notification.updateOne(
        { user: new Types.ObjectId(userId), eventKey: candidate.eventKey },
        { $setOnInsert: { ...candidate, user: new Types.ObjectId(userId), relatedEntity: { ...candidate.relatedEntity, id: new Types.ObjectId(candidate.relatedEntity.id) } } },
        { upsert: true, runValidators: true },
      );
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  },
  async list(userId) {
    const items = await Notification.find({ user: new Types.ObjectId(userId) }).sort({ createdAt: -1, _id: -1 }).limit(100).lean();
    return items.map((item) => toRecord(item as never));
  },
  async unreadCount(userId) {
    return Notification.countDocuments({ user: new Types.ObjectId(userId), isRead: false });
  },
  async markRead(userId, notificationId) {
    const item = await Notification.findOneAndUpdate(
      { _id: new Types.ObjectId(notificationId), user: new Types.ObjectId(userId) },
      { $set: { isRead: true, readAt: new Date() } },
      { returnDocument: "after" },
    ).lean();
    return item ? toRecord(item as never) : null;
  },
  async markAllRead(userId, readAt) {
    const result = await Notification.updateMany(
      { user: new Types.ObjectId(userId), isRead: false },
      { $set: { isRead: true, readAt } },
    );
    return result.modifiedCount;
  },
};

export async function generateReminderNotifications(
  userId: string,
  timezone: string,
  now = new Date(),
  repository: NotificationRepository = mongoNotificationRepository,
): Promise<void> {
  const user = new Types.ObjectId(userId);
  const today = dateKeyInZone(now, timezone);
  const weekStart = mondayWeekStart(today);
  const tomorrow = shiftDateKey(today, 1);
  const [habits, goals, tasks, account] = await Promise.all([
    Habit.find({ user, isActive: true }).select("title frequency selectedDays createdAt").limit(100).lean(),
    Goal.find({ user, status: "Active" }).select("title targetDate").limit(100).lean(),
    PlannerTask.find({ user, dateKey: { $in: [today, tomorrow] }, isCompleted: false }).select("title dateKey startTime isCompleted").limit(200).lean(),
    User.findById(user).select("preferences.notifications").lean(),
  ]);
  const habitIds = habits.map((habit) => habit._id);
  const completions = habitIds.length
    ? await HabitCompletion.find({ user, habit: { $in: habitIds }, dateKey: { $gte: weekStart, $lte: today }, completed: true }).select("habit dateKey completed").lean()
    : [];
  const candidates = filterReminderCandidates(
    buildReminderCandidates({ habits: habits as never, goals: goals as never, tasks: tasks as never, completions: completions as never }, now, timezone),
    account?.preferences?.notifications,
  );
  for (const candidate of candidates) await repository.createIfMissing(userId, candidate);
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 1 || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
