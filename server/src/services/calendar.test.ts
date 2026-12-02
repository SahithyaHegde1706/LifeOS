import assert from "node:assert/strict";
import { test } from "node:test";
import { Types } from "mongoose";
import User from "../models/user.model.js";
import { buildCalendarEvents, isCalendarDateRange } from "./calendar.js";
import { publicUser } from "./userProfile.js";

const oid = (value: string) => new Types.ObjectId(value);

test("calendar builds planner, scheduled habit, completion, and goal deadline events", () => {
  const events = buildCalendarEvents({
    tasks: [{ _id: oid("aaaaaaaaaaaaaaaaaaaaaaaa"), title: "Plan", category: "Work", dateKey: "2026-12-06", startTime: "09:00", endTime: "10:00", isCompleted: false }],
    habits: [
      { _id: oid("bbbbbbbbbbbbbbbbbbbbbbbb"), title: "Daily", category: "Health", frequency: "Daily", createdAt: new Date("2026-12-01T12:00:00Z") },
      { _id: oid("cccccccccccccccccccccccc"), title: "Sunday", category: "Personal", frequency: "Selected Days", selectedDays: [0], createdAt: new Date("2026-12-01T12:00:00Z") },
      { _id: oid("dddddddddddddddddddddddd"), title: "Weekly", category: "Learning", frequency: "Weekly", createdAt: new Date("2026-12-01T12:00:00Z") },
    ],
    completions: [{ habit: oid("bbbbbbbbbbbbbbbbbbbbbbbb"), dateKey: "2026-12-06", completed: true }],
    goals: [{ _id: oid("eeeeeeeeeeeeeeeeeeeeeeee"), title: "Goal", category: "Career", targetDate: new Date("2026-12-06T00:00:00Z") }],
    milestones: [{ _id: oid("ffffffffffffffffffffffff"), goal: oid("eeeeeeeeeeeeeeeeeeeeeeee"), title: "First step", isCompleted: false }],
  }, "2026-12-06", "2026-12-06", "Asia/Calcutta");
  assert.equal(events.length, 5);
  assert.equal(events.find((event) => event.type === "planner")?.startTime, "09:00");
  assert.equal(events.find((event) => event.title === "Daily")?.completed, true);
  assert.equal(events.filter((event) => event.type === "habit").length, 3);
  const goal = events.find((event) => event.type === "goal_deadline");
  assert.equal(goal?.milestones?.[0]?.title, "First step");
  assert.equal(goal?.dateKey, "2026-12-06");
});

test("calendar date ranges reject malformed, reversed, and overly broad dates", () => {
  assert.equal(isCalendarDateRange("2026-02-29", "2026-03-01"), false);
  assert.equal(isCalendarDateRange("2026-12-03", "2026-12-02"), false);
  assert.equal(isCalendarDateRange("2026-12-01", "2027-01-13"), false);
  assert.equal(isCalendarDateRange("2026-12-01", "2027-01-12"), true);
});

test("habit start dates are interpreted in the selected local timezone", () => {
  const events = buildCalendarEvents({
    tasks: [],
    habits: [{ _id: oid("111111111111111111111111"), title: "Started after UTC midnight", category: "Health", frequency: "Daily", createdAt: new Date("2026-12-02T01:00:00.000Z") }],
    completions: [], goals: [], milestones: [],
  }, "2026-12-01", "2026-12-02", "America/Los_Angeles");
  assert.deepEqual(events.map((event) => event.dateKey), ["2026-12-01", "2026-12-02"]);
});

test("user preferences have persisted schema defaults and public serialization omits password hash", () => {
  const user = new User({ name: "Example", email: "example@example.test", passwordHash: "never-return-this" });
  assert.equal(user.preferences.timezone, "UTC");
  assert.deepEqual(JSON.parse(JSON.stringify(user.preferences.notifications)), { habits: true, goals: true, planner: true });
  assert.equal(User.schema.path("passwordHash")?.options.select, false);
  assert.equal("passwordHash" in publicUser(user), false);
});
