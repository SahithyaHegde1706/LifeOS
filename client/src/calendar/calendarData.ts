export type CalendarView = "month" | "week" | "day";
export type CalendarEventType = "planner" | "habit" | "goal_deadline";
export type CalendarEvent = {
  id: string;
  type: CalendarEventType;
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

export function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function dateKeyInZone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function shiftDateKey(value: string, days: number): string {
  if (!isDateKey(value)) throw new RangeError("Invalid calendar date");
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function weekday(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function shiftMonth(value: string, amount: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const targetMonth = new Date(Date.UTC(year, month - 1 + amount, 1));
  const lastDay = new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)).getUTCDate();
  targetMonth.setUTCDate(Math.min(day, lastDay));
  return targetMonth.toISOString().slice(0, 10);
}

export function moveCalendarDate(value: string, view: CalendarView, direction: -1 | 1): string {
  if (view === "month") return shiftMonth(value, direction);
  return shiftDateKey(value, view === "week" ? 7 * direction : direction);
}

export function getCalendarRange(value: string, view: CalendarView): { startDate: string; endDate: string; dates: string[] } {
  if (!isDateKey(value)) throw new RangeError("Invalid calendar date");
  let startDate = value;
  let length = 1;
  if (view === "week") {
    startDate = shiftDateKey(value, -weekday(value));
    length = 7;
  } else if (view === "month") {
    const [year, month] = value.split("-").map(Number);
    const first = `${year}-${String(month).padStart(2, "0")}-01`;
    startDate = shiftDateKey(first, -weekday(first));
    length = 42;
  }
  const dates = Array.from({ length }, (_, index) => shiftDateKey(startDate, index));
  return { startDate: dates[0], endDate: dates[dates.length - 1], dates };
}

export function readCalendarEvents(value: unknown): CalendarEvent[] {
  if (typeof value !== "object" || value === null || !Array.isArray((value as { data?: unknown }).data)) {
    throw new Error("Calendar data could not be read. Please retry.");
  }
  const events = (value as { data: unknown[] }).data;
  if (!events.every((event) => {
    if (typeof event !== "object" || event === null) return false;
    const item = event as Record<string, unknown>;
    return typeof item.id === "string" && ["planner", "habit", "goal_deadline"].includes(String(item.type))
      && typeof item.dateKey === "string" && isDateKey(item.dateKey) && typeof item.title === "string"
      && typeof item.category === "string" && typeof item.relatedId === "string"
      && (item.description === undefined || typeof item.description === "string")
      && (item.startTime === undefined || typeof item.startTime === "string")
      && (item.endTime === undefined || typeof item.endTime === "string")
      && (item.completed === undefined || typeof item.completed === "boolean")
      && (item.milestones === undefined || (Array.isArray(item.milestones) && item.milestones.every((milestone) =>
        typeof milestone === "object" && milestone !== null && typeof milestone.id === "string" && typeof milestone.title === "string" && typeof milestone.completed === "boolean")));
  })) throw new Error("The server returned invalid calendar events.");
  return events as CalendarEvent[];
}

export function formatDateKey(value: string, options: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" }): string {
  return new Date(`${value}T12:00:00.000Z`).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
}
