import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import Notification from "../models/notification.model.js";
import { createNotificationsRouter } from "../routes/notifications.routes.js";
import {
  buildReminderCandidates,
  filterReminderCandidates,
  type NotificationRecord,
  type NotificationRepository,
  type ReminderCandidate,
  type ReminderSources,
} from "./notifications.js";

const userId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherUserId = "bbbbbbbbbbbbbbbbbbbbbbbb";

function id(value: string) { return new Types.ObjectId(value); }

function sources(): ReminderSources {
  return {
    habits: [
      { _id: id("111111111111111111111111"), title: "Daily reading", frequency: "Daily", createdAt: new Date("2026-12-01T12:00:00.000Z") },
      { _id: id("222222222222222222222222"), title: "Weekly review", frequency: "Weekly", createdAt: new Date("2026-12-01T12:00:00.000Z") },
      { _id: id("333333333333333333333333"), title: "Sunday walk", frequency: "Selected Days", selectedDays: [0], createdAt: new Date("2026-12-01T12:00:00.000Z") },
      { _id: id("444444444444444444444444"), title: "Completed reading", frequency: "Daily", createdAt: new Date("2026-12-01T12:00:00.000Z") },
    ],
    completions: [
      { habit: id("333333333333333333333333"), dateKey: "2026-12-06", completed: true },
      { habit: id("444444444444444444444444"), dateKey: "2026-12-06", completed: true },
    ],
    goals: [
      { _id: id("555555555555555555555555"), title: "One week goal", targetDate: new Date("2026-12-13T00:00:00.000Z") },
      { _id: id("666666666666666666666666"), title: "Tomorrow goal", targetDate: new Date("2026-12-07T00:00:00.000Z") },
      { _id: id("777777777777777777777777"), title: "Today goal", targetDate: new Date("2026-12-06T00:00:00.000Z") },
      { _id: id("888888888888888888888888"), title: "Overdue goal", targetDate: new Date("2026-12-05T00:00:00.000Z") },
      { _id: id("999999999999999999999999"), title: "Later goal", targetDate: new Date("2026-12-20T00:00:00.000Z") },
    ],
    tasks: [
      { _id: id("aaaaaaaaaaaaaaaaaaaaaa01"), title: "Soon task", dateKey: "2026-12-06", startTime: "18:45", isCompleted: false },
      { _id: id("aaaaaaaaaaaaaaaaaaaaaa02"), title: "Later task", dateKey: "2026-12-06", startTime: "18:46", isCompleted: false },
      { _id: id("aaaaaaaaaaaaaaaaaaaaaa03"), title: "Done task", dateKey: "2026-12-06", startTime: "18:35", isCompleted: true },
    ],
  };
}

function memoryRepository(): NotificationRepository & { size: () => number } {
  const records = new Map<string, { owner: string; item: NotificationRecord; eventKey: string }>();
  return {
    async createIfMissing(owner, candidate: ReminderCandidate) {
      const key = `${owner}:${candidate.eventKey}`;
      if (records.has(key)) return;
      const recordId = new Types.ObjectId().toString();
      records.set(key, {
        owner,
        eventKey: candidate.eventKey,
        item: {
          id: recordId,
          type: candidate.type,
          title: candidate.title,
          message: candidate.message,
          relatedEntity: { type: candidate.relatedEntity.type, id: candidate.relatedEntity.id },
          isRead: false,
          createdAt: new Date("2026-12-06T23:30:00.000Z"),
          ...(candidate.scheduledFor ? { scheduledFor: candidate.scheduledFor } : {}),
        },
      });
    },
    async list(owner) { return [...records.values()].filter((row) => row.owner === owner).map((row) => row.item); },
    async unreadCount(owner) { return [...records.values()].filter((row) => row.owner === owner && !row.item.isRead).length; },
    async markRead(owner, notificationId) {
      const found = [...records.values()].find((row) => row.owner === owner && row.item.id === notificationId);
      if (!found) return null;
      found.item = { ...found.item, isRead: true, readAt: new Date("2026-12-06T23:31:00.000Z") };
      return found.item;
    },
    async markAllRead(owner, readAt) {
      let changed = 0;
      for (const row of records.values()) if (row.owner === owner && !row.item.isRead) {
        row.item = { ...row.item, isRead: true, readAt };
        changed += 1;
      }
      return changed;
    },
    size: () => records.size,
  };
}

async function withRouter(handler: ReturnType<typeof createNotificationsRouter>, run: (origin: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/notifications", handler);
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  try { await run(`http://127.0.0.1:${address.port}`); }
  finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

test("reminder rules use the supplied local timezone and avoid completed or premature reminders", () => {
  const now = new Date("2026-12-06T23:30:00.000Z"); // Sunday, 6:30pm in New York.
  const candidates = buildReminderCandidates(sources(), now, "America/New_York");
  assert.equal(candidates.length, 7);
  assert.deepEqual(candidates.filter((item) => item.type === "habit_reminder").map((item) => item.relatedEntity.id), [
    "111111111111111111111111",
    "222222222222222222222222",
  ]);
  assert.equal(candidates.filter((item) => item.type === "goal_upcoming").length, 3);
  assert.equal(candidates.filter((item) => item.type === "goal_overdue").length, 1);
  assert.equal(candidates.filter((item) => item.type === "planner_task").length, 1);
  assert.ok(candidates.some((item) => item.message.includes("starts in 15 minutes")));
  assert.ok(!candidates.some((item) => item.message.includes("Later task") || item.message.includes("Done task")));

  const weekly = { habits: [sources().habits[1]], completions: [], goals: [], tasks: [] } as ReminderSources;
  assert.equal(buildReminderCandidates(weekly, now, "America/New_York").length, 1);
  const afterUtcMidnight = new Date("2026-12-07T00:30:00.000Z");
  assert.equal(buildReminderCandidates(weekly, afterUtcMidnight, "America/New_York").length, 1);
  assert.equal(buildReminderCandidates(weekly, afterUtcMidnight, "UTC").length, 0);

  const early = new Date("2026-12-06T16:30:00.000Z"); // 11:30am in New York.
  assert.equal(buildReminderCandidates({ ...sources(), goals: [], tasks: [] }, early, "America/New_York").filter((item) => item.type === "habit_reminder").length, 0);
});

test("notification documents are user-owned and have a compound unique deduplication index", () => {
  assert.equal(Notification.schema.path("user")?.isRequired, true);
  assert.equal(Notification.schema.path("eventKey")?.isRequired, true);
  const uniqueEventIndex = Notification.schema.indexes().find(([fields, options]) =>
    fields.user === 1 && fields.eventKey === 1 && options.unique === true);
  assert.ok(uniqueEventIndex, "user plus eventKey must be unique in MongoDB");
});

test("saved notification category preferences filter reminder candidates", () => {
  const candidates = buildReminderCandidates(sources(), new Date("2026-12-06T23:30:00.000Z"), "America/New_York");
  const filtered = filterReminderCandidates(candidates, { habits: false, goals: true, planner: false });
  assert.equal(filtered.some((item) => item.type === "habit_reminder"), false);
  assert.equal(filtered.some((item) => item.type === "planner_task"), false);
  assert.equal(filtered.some((item) => item.type === "goal_upcoming" || item.type === "goal_overdue"), true);
});

test("authenticated notification APIs create once, retrieve, count, and enforce ownership for read operations", async () => {
  const repository = memoryRepository();
  const candidates = buildReminderCandidates(sources(), new Date("2026-12-06T23:30:00.000Z"), "America/New_York");
  const generate = async (owner: string) => {
    if (owner !== userId) return;
    for (const candidate of candidates.slice(0, 2)) await repository.createIfMissing(owner, candidate);
  };
  const handler = createNotificationsRouter({ repository, generate, now: () => new Date("2026-12-06T23:31:00.000Z") });
  const ownerToken = jwt.sign({}, env.jwtSecret, { subject: userId, issuer: "lifeos", algorithm: "HS256" });
  const otherToken = jwt.sign({}, env.jwtSecret, { subject: otherUserId, issuer: "lifeos", algorithm: "HS256" });
  await withRouter(handler, async (origin) => {
    const unauthorized = await fetch(`${origin}/notifications?timezone=UTC`);
    assert.equal(unauthorized.status, 401);
    const invalidTimezone = await fetch(`${origin}/notifications?timezone=Not%2FaZone`, { headers: { cookie: `lifeos_token=${ownerToken}` } });
    assert.equal(invalidTimezone.status, 400);

    const headers = { cookie: `lifeos_token=${ownerToken}` };
    const listed = await fetch(`${origin}/notifications?timezone=America%2FNew_York`, { headers });
    const listPayload = await listed.json() as { data: NotificationRecord[] };
    assert.equal(listed.status, 200);
    assert.equal(listPayload.data.length, 2);
    assert.equal(repository.size(), 2);

    const count = await fetch(`${origin}/notifications/unread-count?timezone=America%2FNew_York`, { headers });
    assert.deepEqual(await count.json(), { success: true, data: { count: 2 } });
    assert.equal(repository.size(), 2, "repeated reminder generation must not create duplicates");

    const foreignRead = await fetch(`${origin}/notifications/${listPayload.data[0].id}/read`, { method: "PATCH", headers: { cookie: `lifeos_token=${otherToken}` } });
    assert.equal(foreignRead.status, 404);
    const badId = await fetch(`${origin}/notifications/nope/read`, { method: "PATCH", headers });
    assert.equal(badId.status, 404);

    const marked = await fetch(`${origin}/notifications/${listPayload.data[0].id}/read`, { method: "PATCH", headers });
    assert.equal(marked.status, 200);
    const updatedCount = await fetch(`${origin}/notifications/unread-count?timezone=America%2FNew_York`, { headers });
    assert.deepEqual(await updatedCount.json(), { success: true, data: { count: 1 } });

    const allRead = await fetch(`${origin}/notifications/read-all`, { method: "POST", headers });
    assert.deepEqual(await allRead.json(), { success: true, data: { markedRead: 1 } });
    const finalCount = await fetch(`${origin}/notifications/unread-count?timezone=America%2FNew_York`, { headers });
    assert.deepEqual(await finalCount.json(), { success: true, data: { count: 0 } });
    const otherCount = await fetch(`${origin}/notifications/unread-count?timezone=UTC`, { headers: { cookie: `lifeos_token=${otherToken}` } });
    assert.deepEqual(await otherCount.json(), { success: true, data: { count: 0 } });
  });
});
