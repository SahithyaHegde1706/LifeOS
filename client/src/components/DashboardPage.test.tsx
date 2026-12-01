// Runtime validation coverage for: authenticated dashboard data
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { expireSession } = vi.hoisted(() => ({ expireSession: vi.fn() }));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "authenticated-user-id", name: "Riley", email: "riley@example.test", createdAt: "2025-01-01T00:00:00.000Z" },
    expireSession,
  }),
}));

import DashboardPage from "./DashboardPage";

type ActivityRecord = { _id: string; title: string; category: "Work" | "Learning" | "Fitness" | "Personal" | "Other"; duration: number; date: string };
type HabitRecord = { _id: string; title: string; category: "Learning" | "Fitness" | "Health" | "Personal" | "Other"; frequency: "Daily" | "Weekly" | "Selected Days"; selectedDays: number[]; isActive: boolean; createdAt: string };
type GoalRecord = { _id: string; title: string; status: "Active" | "Completed" | "Archived"; startDate: string; targetDate: string; progress: { completed: number; total: number; percentage: number } };
type TaskRecord = { _id: string; title: string; category: "Work" | "Learning" | "Fitness" | "Personal" | "Other"; priority: "Low" | "Medium" | "High"; dateKey: string; startTime: string; endTime: string; isCompleted: boolean; isFocus: boolean };
type RequestRecord = { url: string; init: RequestInit };

const activityRecords: ActivityRecord[] = [];
const habitRecords: HabitRecord[] = [];
const goalRecords: GoalRecord[] = [];
const taskRecords: TaskRecord[] = [];
const completionRecords: Record<string, Array<{ _id: string; dateKey: string; completed: boolean }>> = {};
const requests: RequestRecord[] = [];
let unauthorized = false;
let failActivitiesOnce = false;

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateOffset(days: number) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function paginated(url: URL, records: unknown[]) {
  const page = Number(url.searchParams.get("page") ?? 1);
  const limit = Number(url.searchParams.get("limit") ?? 100);
  return response({
    success: true,
    data: records.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: records.length },
  });
}

function activity(title: string, duration: number, dateKey = localDateKey(new Date()), category: ActivityRecord["category"] = "Work"): ActivityRecord {
  return { _id: `activity-${title}`, title, category, duration, date: `${dateKey}T00:00:00.000Z` };
}

function habit(id: string, title: string, selectedDays: number[] = []): HabitRecord {
  return {
    _id: id,
    title,
    category: "Learning",
    frequency: selectedDays.length ? "Selected Days" : "Daily",
    selectedDays,
    isActive: true,
    createdAt: new Date(`${dateOffset(-10)}T12:00:00`).toISOString(),
  };
}

function goal(id: string, title: string, status: GoalRecord["status"], targetDate: string, completed: number, total: number): GoalRecord {
  return {
    _id: id,
    title,
    status,
    startDate: dateOffset(-10),
    targetDate,
    progress: { completed, total, percentage: total === 0 ? 0 : Math.round((completed / total) * 100) },
  };
}

function task(id: string, title: string, dateKey: string, isCompleted: boolean, isFocus: boolean, startTime = "09:00"): TaskRecord {
  return {
    _id: id,
    title,
    category: "Work",
    priority: "Medium",
    dateKey,
    startTime,
    endTime: `${String(Number(startTime.slice(0, 2)) + 1).padStart(2, "0")}:${startTime.slice(3)}`,
    isCompleted,
    isFocus,
  };
}

const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
  const url = new URL(String(input), "http://localhost");
  requests.push({ url: url.toString(), init });

  if (unauthorized) return response({ message: "Your session has expired." }, 401);
  if (url.pathname === "/api/activities" && failActivitiesOnce) {
    failActivitiesOnce = false;
    return response({ message: "Activity service unavailable." }, 503);
  }
  if (url.pathname === "/api/activities") return paginated(url, activityRecords);
  if (url.pathname === "/api/habits" && url.searchParams.get("isActive") === "true") {
    return paginated(url, habitRecords);
  }
  const completionMatch = url.pathname.match(/^\/api\/habits\/([^/]+)\/completions$/);
  if (completionMatch) return paginated(url, completionRecords[decodeURIComponent(completionMatch[1])] ?? []);
  if (url.pathname === "/api/goals") return paginated(url, goalRecords);
  if (url.pathname === "/api/planner") {
    const dateKey = url.searchParams.get("dateKey");
    return paginated(url, taskRecords.filter((item) => item.dateKey === dateKey));
  }
  return response({ success: false, message: "Not found" }, 404);
});

function renderDashboard() {
  return render(<MemoryRouter><DashboardPage /></MemoryRouter>);
}

function panelContaining(label: string) {
  const heading = screen.getByText(label);
  const panel = heading.closest("article");
  if (!panel) throw new Error(`Could not find a metric panel for ${label}`);
  return within(panel);
}

function metricValue(label: string) {
  const heading = screen.getByText(label);
  const panel = heading.closest("article");
  if (!panel) throw new Error(`Could not find a metric panel for ${label}`);
  return panel.querySelector(".metric-value-row > strong")?.textContent?.replace(/\s+/g, " ").trim();
}

describe("DashboardPage", () => {
  beforeEach(() => {
    activityRecords.length = 0;
    habitRecords.length = 0;
    goalRecords.length = 0;
    taskRecords.length = 0;
    Object.keys(completionRecords).forEach((key) => delete completionRecords[key]);
    requests.length = 0;
    unauthorized = false;
    failActivitiesOnce = false;
    expireSession.mockClear();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads all pages and displays authenticated user activity, habits, goals, tasks, and focus", async () => {
    for (let index = 0; index < 101; index += 1) activityRecords.push(activity(`Record ${index}`, 1));
    for (let index = 0; index < 101; index += 1) {
      goalRecords.push(goal(`goal-${index}`, `Goal ${index}`, "Active", dateOffset(5), 1, 2));
    }
    goalRecords.push(goal("goal-complete", "Completed goal", "Completed", dateOffset(-1), 2, 2));
    habitRecords.push(habit("habit-read", "Read"), habit("habit-run", "Run"));
    completionRecords["habit-read"] = [
      { _id: "completion-today", dateKey: localDateKey(new Date()), completed: true },
      { _id: "completion-yesterday", dateKey: dateOffset(-1), completed: true },
    ];
    taskRecords.push(
      task("task-focus", "Prepare presentation", localDateKey(new Date()), false, true, "21:00"),
      task("task-done", "Review notes", localDateKey(new Date()), true, false, "08:00"),
    );

    renderDashboard();

    await waitFor(() => expect(panelContaining("Activities logged").getByText("101", { exact: true })).toBeTruthy());
    expect(panelContaining("Time tracked").getByText("1h 41m")).toBeTruthy();
    expect(metricValue("Habits completed")).toBe("1 / 2");
    expect(panelContaining("Habits completed").getByText("50% today")).toBeTruthy();
    expect(panelContaining("Habits completed").getByText(/Current streak: 2 check-ins · Read/)).toBeTruthy();
    expect(panelContaining("Active goals").getByText("101", { exact: true })).toBeTruthy();
    expect(panelContaining("Active goals").getByRole("progressbar", { name: "Average active goal milestone progress" }).getAttribute("aria-valuenow")).toBe("50");
    expect(panelContaining("Active goals").getByText(/Next: .*1 completed/)).toBeTruthy();
    expect(screen.getByText("Prepare presentation · Focus")).toBeTruthy();
    expect(screen.getByText("1 completed · 1 pending")).toBeTruthy();
    expect(screen.getByText("Record 0")).toBeTruthy();
    expect(screen.getByText("Work · 1h 41m")).toBeTruthy();

    expect(requests.some(({ url }) => url.includes("/api/activities?page=2&limit=100"))).toBe(true);
    expect(requests.some(({ url }) => url.includes("/api/goals?page=2&limit=100"))).toBe(true);
    expect(requests.some(({ url }) => url.includes(`/api/planner?dateKey=${localDateKey(new Date())}`))).toBe(true);
    expect(requests.every(({ init }) => init.credentials === "include")).toBe(true);
    expect(requests.every(({ url }) => !url.includes("authenticated-user-id"))).toBe(true);
  });

  it("applies 7-, 30-, and 90-day chart filters using local date keys", async () => {
    activityRecords.push(
      activity("Today activity", 60, localDateKey(new Date()), "Work"),
      activity("Twenty days ago", 30, dateOffset(-20), "Learning"),
      activity("Thirty-one days ago", 20, dateOffset(-31), "Personal"),
    );
    renderDashboard();

    await screen.findByText("1 activities");
    expect(screen.queryByText("Learning · 30m")).toBeNull();
    const range = screen.getByRole("combobox", { name: "Activity chart date range" });

    fireEvent.change(range, { target: { value: "30" } });
    expect(await screen.findByText("2 activities")).toBeTruthy();
    expect(screen.getByText("Learning · 30m")).toBeTruthy();
    expect(screen.queryByText("Personal · 20m")).toBeNull();

    fireEvent.change(range, { target: { value: "90" } });
    expect(await screen.findByText("3 activities")).toBeTruthy();
    expect(screen.getByText("Personal · 20m")).toBeTruthy();
  });

  it("shows meaningful empty states for an account with no records", async () => {
    renderDashboard();

    expect(await screen.findByText("No activity logged in this date range.")).toBeTruthy();
    expect(screen.getByText("No tasks planned for today.")).toBeTruthy();
    expect(screen.getByText("No activities yet. Your recent activity will appear here.")).toBeTruthy();
    expect(panelContaining("Activities logged").getByText("0", { exact: true })).toBeTruthy();
    expect(metricValue("Habits completed")).toBe("0 / 0");
    expect(screen.getByText("No focus task selected")).toBeTruthy();
  });

  it("shows retry after a load error and refreshes the latest server data", async () => {
    failActivitiesOnce = true;
    renderDashboard();

    expect((await screen.findByRole("alert")).textContent).toContain("Activity service unavailable.");
    activityRecords.push(activity("Newly logged activity", 45));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Newly logged activity")).toBeTruthy();
    expect(metricValue("Activities logged")).toBe("1");
  });

  it("expires the session when an authenticated API request returns 401", async () => {
    unauthorized = true;
    renderDashboard();

    await waitFor(() => expect(expireSession).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Activities logged")).toBeNull();
  });

  it("reloads updated records when revisiting the dashboard", async () => {
    activityRecords.push(activity("Before change", 30));
    habitRecords.push(habit("habit-read", "Read"));
    goalRecords.push(goal("goal-active", "Goal", "Active", dateOffset(5), 0, 1));
    taskRecords.push(task("task-refresh", "Updated task", localDateKey(new Date()), false, false, "10:00"));
    const firstRender = renderDashboard();
    expect(await screen.findByText("Before change")).toBeTruthy();
    expect(metricValue("Activities logged")).toBe("1");
    expect(metricValue("Habits completed")).toBe("0 / 1");
    expect(metricValue("Active goals")).toBe("1");
    expect(screen.getByText("0 completed · 1 pending")).toBeTruthy();

    firstRender.unmount();
    activityRecords.push(activity("After change", 60));
    habitRecords.push(habit("habit-run", "Run"));
    completionRecords["habit-read"] = [
      { _id: "completion-read", dateKey: localDateKey(new Date()), completed: true },
    ];
    completionRecords["habit-run"] = [
      { _id: "completion-run", dateKey: localDateKey(new Date()), completed: true },
    ];
    goalRecords[0].progress = { completed: 1, total: 1, percentage: 100 };
    taskRecords[0].isCompleted = true;
    taskRecords[0].isFocus = true;
    renderDashboard();

    expect(await screen.findByText("After change")).toBeTruthy();
    expect(metricValue("Activities logged")).toBe("2");
    expect(metricValue("Habits completed")).toBe("2 / 2");
    expect(metricValue("Active goals")).toBe("0");
    expect(screen.getByText("1 completed · 0 pending")).toBeTruthy();
    expect(screen.getByText("Updated task · Focus")).toBeTruthy();
  });
});
