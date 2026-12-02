import { describe, expect, it } from "vitest";
import { createBaseline, createInitialScenario, DAILY_CAPACITY_MINUTES, projectRoutine, resetScenario, type SimulatorData } from "./simulatorData";

function fixture(): SimulatorData {
  return {
    activities: [
      { id: "a1", category: "Learning", duration: 60, date: "2026-12-02" },
      { id: "a2", category: "Work", duration: 30, date: "2026-12-01" },
      { id: "old", category: "Fitness", duration: 500, date: "2026-10-01" },
    ],
    habits: [{ id: "h1", title: "Read", frequency: "Daily", selectedDays: [], isActive: true, createdAt: "2026-01-01", completedDates: [] }],
    goals: [{ id: "g1", title: "Learn Spanish", status: "Active", targetDate: "2027-01-01", progress: { completed: 1, total: 5, percentage: 20 } }],
    plannerTasks: [
      { id: "p1", title: "Study", category: "Learning", date: "2026-12-02", startTime: "09:00", endTime: "10:00", isCompleted: false },
      { id: "p2", title: "Review", category: "Work", date: "2026-12-02", startTime: "10:30", endTime: "11:00", isCompleted: false },
    ],
  };
}

describe("what-if simulator calculations", () => {
  it("calculates a 30 local-day activity average and scheduled baseline without counting history as planned time", () => {
    const data = fixture();
    const baseline = createBaseline(data, "2026-12-02");
    expect(baseline.recordedDailyAverage).toBe(3);
    expect(baseline.recordedCategoryAverages.Learning).toBe(2);
    expect(baseline.plannerMinutes).toBe(90);
    expect(projectRoutine(baseline, createInitialScenario(baseline)).dailyMinutes).toBe(90);
  });

  it("projects time adjustments to daily and weekly totals", () => {
    const baseline = createBaseline(fixture(), "2026-12-02");
    const scenario = createInitialScenario(baseline);
    scenario.taskMinutes.p1 = 90;
    scenario.habitMinutes.h1 = 20;
    scenario.blocks.push({ id: "b1", title: "Run", category: "Fitness", minutes: 30 });
    scenario.goalMinutes.g1 = 15;
    const projection = projectRoutine(baseline, scenario);
    expect(projection.dailyMinutes).toBe(185);
    expect(projection.weeklyMinutes).toBe(1295);
    expect(projection.categoryMinutes.Learning).toBe(90);
    expect(projection.goalMinutes.g1).toBe(15);
  });

  it("flags over-allocation and simulated schedule overlaps", () => {
    const baseline = createBaseline(fixture(), "2026-12-02");
    const scenario = createInitialScenario(baseline);
    scenario.taskMinutes.p1 = 120;
    scenario.blocks.push({ id: "b1", title: "Extra", category: "Work", minutes: 900 });
    const projection = projectRoutine(baseline, scenario);
    expect(projection.overAllocatedMinutes).toBe(90);
    expect(projection.remainingDailyMinutes).toBe(0);
    expect(projection.conflicts).toContain("Study may overlap Review");
  });

  it("handles zero activity and missing durations without inventing time", () => {
    const data = fixture();
    data.activities = [];
    data.plannerTasks = [];
    const baseline = createBaseline(data, "2026-12-02");
    expect(baseline.recordedDailyAverage).toBe(0);
    expect(baseline.plannerMinutes).toBe(0);
    const projection = projectRoutine(baseline, createInitialScenario(baseline));
    expect(projection.dailyMinutes).toBe(0);
    expect(projection.remainingDailyMinutes).toBe(DAILY_CAPACITY_MINUTES);
  });

  it("resets a scenario and never mutates source records", () => {
    const data = fixture();
    const original = structuredClone(data);
    const baseline = createBaseline(data, "2026-12-02");
    const scenario = createInitialScenario(baseline);
    scenario.taskMinutes.p1 = 300;
    scenario.habitMinutes.h1 = 90;
    scenario.blocks.push({ id: "new", title: "Imagined", category: "Personal", minutes: 50 });
    scenario.goalMinutes.g1 = 120;
    expect(resetScenario(baseline)).toEqual(createInitialScenario(baseline));
    expect(data).toEqual(original);
  });
});
