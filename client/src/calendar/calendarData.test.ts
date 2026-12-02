import { describe, expect, it } from "vitest";
import { dateKeyInZone, formatDateKey, getCalendarRange, moveCalendarDate, readCalendarEvents, shiftDateKey } from "./calendarData";

describe("calendar date and event helpers", () => {
  it("builds month grids and Sunday-based weekly and daily ranges", () => {
    expect(getCalendarRange("2026-12-15", "month").dates).toHaveLength(42);
    expect(getCalendarRange("2026-12-15", "month").startDate).toBe("2026-11-29");
    expect(getCalendarRange("2026-12-15", "week").dates).toEqual(["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]);
    expect(getCalendarRange("2026-12-15", "day").dates).toEqual(["2026-12-15"]);
  });

  it("navigates across leap-month ends and formats date-only keys without timezone drift", () => {
    expect(moveCalendarDate("2024-01-31", "month", 1)).toBe("2024-02-29");
    expect(moveCalendarDate("2026-12-31", "day", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2026-01-01", -1)).toBe("2025-12-31");
    expect(formatDateKey("2026-12-02", { month: "short", day: "numeric" })).toBe(new Date("2026-12-02T12:00:00.000Z").toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }));
  });

  it("derives the current date key using the selected timezone", () => {
    const instant = new Date("2026-12-02T01:00:00.000Z");
    expect(dateKeyInZone(instant, "America/Los_Angeles")).toBe("2026-12-01");
    expect(dateKeyInZone(instant, "Asia/Calcutta")).toBe("2026-12-02");
  });

  it("rejects malformed event data and accepts server calendar events", () => {
    expect(() => readCalendarEvents({ data: [{ id: "bad", type: "planner", dateKey: "2026-02-30", title: "x", category: "Work", relatedId: "1" }] })).toThrow();
    expect(readCalendarEvents({ data: [{ id: "planner:1", type: "planner", dateKey: "2026-12-02", title: "Task", category: "Work", relatedId: "1" }] })).toHaveLength(1);
  });
});
