import { afterEach, describe, expect, it, vi } from "vitest";

import {
  calculateAnalytics,
  fetchAnalyticsData,
  type AnalyticsData,
  type ActivityRecord,
  type HabitRecord,
  type GoalRecord,
} from "./analyticsData";

const today = "2026-03-10";

function emptyData(): AnalyticsData {
  return { activities: [], habits: [], goals: [], plannerTasks: [] };
}

function activity(date: string, duration: number, category: ActivityRecord["category"] = "Work", id = date): ActivityRecord {
  return { id, category, duration, date };
}

function habit(
  id: string,
  frequency: HabitRecord["frequency"],
  completedDates: string[],
  selectedDays: number[] = [],
  createdAt = "2026-03-02",
): HabitRecord {
  return { id, title: id, frequency, selectedDays, isActive: true, createdAt, completedDates };
}

function goal(
  id: string,
  status: GoalRecord["status"],
  targetDate: string,
  completed: number,
  total: number,
  percentage = total ? Math.round((completed / total) * 100) : 0,
): GoalRecord {
  return { id, title: id, status, targetDate, progress: { completed, total, percentage } };
}

function page(data: unknown[], pageNumber: number, total: number) {
  return {
    success: true,
    data,
    pagination: { page: pageNumber, limit: 100, total },
  };
}

describe("analytics data", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads every page before calculating totals", async () => {
    const records = Array.from({ length: 101 }, (_, index) => ({
      _id: `activity-${index}`,
      category: "Work",
      duration: 30,
      date: "2026-03-10T00:00:00.000Z",
    }));
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      const pageNumber = Number(url.searchParams.get("page"));
      let payload: unknown;
      if (url.pathname === "/api/activities") {
        payload = page(records.slice((pageNumber - 1) * 100, pageNumber * 100), pageNumber, records.length);
      } else if (url.pathname === "/api/habits" || url.pathname === "/api/goals" || url.pathname === "/api/planner") {
        payload = page([], pageNumber, 0);
      } else {
        throw new Error(`Unexpected request: ${url.pathname}`);
      }
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await fetchAnalyticsData();
    const metrics = calculateAnalytics(data, 7, today);
    expect(data.activities).toHaveLength(101);
    expect(fetchMock.mock.calls.filter(([input]) => new URL(String(input), "http://localhost").pathname === "/api/activities")).toHaveLength(2);
    expect(metrics.allTimeActivityCount).toBe(101);
    expect(metrics.allTimeActivityMinutes).toBe(3030);
  });

  it("loads paginated habit completion histories with bounded concurrency", async () => {
    const habitRecords = Array.from({ length: 5 }, (_, index) => ({
      _id: `habit-${index}`,
      title: `Habit ${index}`,
      frequency: "Daily",
      isActive: true,
      createdAt: "2026-02-01T00:00:00.000Z",
    }));
    const completionRecords = Array.from({ length: 101 }, (_, index) => ({
      _id: `completion-${index}`,
      dateKey: new Date(Date.UTC(2026, 2, 10 - index)).toISOString().slice(0, 10),
      completed: true,
    }));
    let activeHistoryRequests = 0;
    let maximumConcurrentHistories = 0;
    const requestCredentials: RequestCredentials[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.credentials) requestCredentials.push(init.credentials);
      const url = new URL(String(input), "http://localhost");
      const pageNumber = Number(url.searchParams.get("page"));
      let payload: unknown;
      if (url.pathname === "/api/activities" || url.pathname === "/api/goals" || url.pathname === "/api/planner") {
        payload = page([], pageNumber, 0);
      } else if (url.pathname === "/api/habits") {
        payload = page(habitRecords, pageNumber, habitRecords.length);
      } else if (/^\/api\/habits\/[^/]+\/completions$/.test(url.pathname)) {
        activeHistoryRequests += 1;
        maximumConcurrentHistories = Math.max(maximumConcurrentHistories, activeHistoryRequests);
        await new Promise((resolve) => setTimeout(resolve, 1));
        activeHistoryRequests -= 1;
        payload = page(completionRecords.slice((pageNumber - 1) * 100, pageNumber * 100), pageNumber, completionRecords.length);
      } else {
        throw new Error(`Unexpected request: ${url.pathname}`);
      }
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await fetchAnalyticsData();
    expect(data.habits).toHaveLength(5);
    expect(data.habits.every((item) => item.completedDates.length === 101)).toBe(true);
    expect(maximumConcurrentHistories).toBe(4);
    expect(requestCredentials.every((credentials) => credentials === "include")).toBe(true);
  });

  it.each([
    [7, 2],
    [30, 4],
    [90, 7],
  ] as const)("filters activity records and produces %s daily points", (range, expectedCount) => {
    const data = emptyData();
    data.activities = [
      activity("2026-01-10", 60),
      activity("2026-01-11", 60),
      activity("2026-02-08", 60),
      activity("2026-02-09", 60),
      activity("2026-03-03", 60),
      activity("2026-03-04", 60),
      activity("2026-03-10", 60),
    ];
    const result = calculateAnalytics(data, range, today);
    expect(result.selectedActivityCount).toBe(expectedCount);
    expect(result.chartData).toHaveLength(range);
    expect(result.chartData[0].date).toBe(range === 7 ? "2026-03-04" : range === 30 ? "2026-02-09" : "2025-12-11");
  });

  it("aggregates category counts, time, and safe percentages from selected activity records", () => {
    const data = emptyData();
    data.activities = [
      activity("2026-03-10", 60, "Work", "work-1"),
      activity("2026-03-09", 30, "Work", "work-2"),
      activity("2026-03-08", 30, "Learning", "learning-1"),
    ];
    const result = calculateAnalytics(data, 7, today);
    expect(result.categoryData.find((category) => category.name === "Work")).toEqual({
      name: "Work",
      count: 2,
      minutes: 90,
      percentage: 75,
    });
    expect(result.categoryData.find((category) => category.name === "Learning")?.percentage).toBe(25);
    expect(result.categoryData.find((category) => category.name === "Other")?.percentage).toBe(0);
    expect(calculateAnalytics(emptyData(), 7, today).categoryData.every((category) => category.percentage === 0)).toBe(true);
  });

  it("counts expected habit completions only on scheduled days and per weekly occurrence", () => {
    const data = emptyData();
    data.habits = [
      habit("selected", "Selected Days", ["2026-03-04"], [3, 6]),
      habit("daily", "Daily", ["2026-03-08", "2026-03-10"], [], "2026-03-08"),
      habit("weekly", "Weekly", ["2026-03-06"]),
    ];
    const result = calculateAnalytics(data, 7, today);
    const selected = result.habitConsistency.find((entry) => entry.id === "selected");
    const weekly = result.habitConsistency.find((entry) => entry.id === "weekly");
    expect(selected).toMatchObject({ expected: 2, completed: 1, rate: 50 });
    expect(weekly).toMatchObject({ expected: 1, completed: 1, rate: 100 });
    expect(result.totalHabitExpected).toBe(6);
    expect(result.totalHabitCompletions).toBe(4);
    expect(result.habitCompletionRate).toBe(67);
    expect(result.habitTrend.find((entry) => entry.date === "2026-03-04")?.rate).toBe(100);
    expect(result.habitTrend.find((entry) => entry.date === "2026-03-05")?.rate).toBeNull();
  });

  it("aggregates backend goal progress, milestones, upcoming deadlines, and overdue goals", () => {
    const data = emptyData();
    data.goals = [
      goal("active", "Active", "2026-03-15", 1, 4, 25),
      goal("completed", "Completed", "2026-02-28", 3, 3, 100),
      goal("overdue", "Active", "2026-03-09", 0, 2, 0),
    ];
    const result = calculateAnalytics(data, 7, today);
    expect(result.activeGoalCount).toBe(2);
    expect(result.completedGoalCount).toBe(1);
    expect(result.averageGoalProgress).toBe(42);
    expect(result.milestoneCompleted).toBe(4);
    expect(result.milestoneTotal).toBe(9);
    expect(result.upcomingGoals.map((item) => item.id)).toEqual(["active"]);
    expect(result.overdueGoalCount).toBe(1);
  });

  it("shows comparative insights only when activity and habit periods contain enough records", () => {
    const sufficient = emptyData();
    sufficient.activities = [
      activity("2026-02-25", 60, "Work", "p1"),
      activity("2026-02-26", 60, "Work", "p2"),
      activity("2026-02-27", 60, "Work", "p3"),
      activity("2026-03-04", 120, "Work", "c1"),
      activity("2026-03-05", 120, "Work", "c2"),
      activity("2026-03-06", 120, "Learning", "c3"),
    ];
    sufficient.habits = [habit("steady", "Daily", ["2026-03-04", "2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"])];
    sufficient.goals = [goal("soon", "Active", "2026-03-15", 1, 2, 50)];
    const insights = calculateAnalytics(sufficient, 7, today).insights;
    expect(insights.map((item) => item.label)).toEqual(expect.arrayContaining([
      "Most productive day",
      "Time concentration",
      "Activity time increased",
      "Habit consistency improving",
      "Upcoming goal deadline",
    ]));

    const insufficient = emptyData();
    insufficient.activities = [activity(today, 30)];
    insufficient.habits = [habit("new", "Daily", [today], [], today)];
    const limitedInsights = calculateAnalytics(insufficient, 7, today).insights;
    expect(limitedInsights).toHaveLength(0);
    expect(limitedInsights.map((item) => item.label)).not.toContain("Most productive day");
    expect(limitedInsights.map((item) => item.label)).not.toContain("Activity time increased");
    expect(limitedInsights.map((item) => item.label)).not.toContain("Habit consistency improving");
  });
});
