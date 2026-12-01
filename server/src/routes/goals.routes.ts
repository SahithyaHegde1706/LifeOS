import { Router } from "express";
import { Types } from "mongoose";
import Goal from "../models/goal.model.js";
import Milestone from "../models/milestone.model.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  hasOnlyFields,
  isOneOf,
  isRecord,
  isTitle,
  isValidId,
  parseDate,
  parsePagination,
  userObjectId,
} from "./api.utils.js";

const goalsRoutes = Router();
const categories = ["Learning", "Career", "Fitness", "Personal"] as const;
const priorities = ["Low", "Medium", "High"] as const;
const statuses = ["Active", "Completed", "Archived"] as const;
const goalFields = ["title", "description", "category", "priority", "startDate", "targetDate", "status"] as const;
const milestoneFields = ["title", "description", "order", "isCompleted"] as const;

goalsRoutes.use(requireAuth);

function isDescription(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2000;
}

function goalProgress(completed: number, total: number) {
  return { completed, total, percentage: total === 0 ? 0 : Math.round((completed / total) * 100) };
}

goalsRoutes.post("/", async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, goalFields)) {
    response.status(400).json({ success: false, message: "Invalid goal fields" });
    return;
  }
  const startDate = parseDate(body.startDate);
  const targetDate = parseDate(body.targetDate);
  if (
    !isTitle(body.title) ||
    (body.description !== undefined && !isDescription(body.description)) ||
    !isOneOf(body.category, categories) ||
    !isOneOf(body.priority, priorities) ||
    !startDate ||
    !targetDate ||
    targetDate < startDate ||
    (body.status !== undefined && !isOneOf(body.status, statuses))
  ) {
    response.status(400).json({ success: false, message: "Provide valid goal details and dates; targetDate cannot precede startDate" });
    return;
  }
  const goal = await Goal.create({
    user: request.auth!.userId,
    title: body.title.trim(),
    description: body.description,
    category: body.category,
    priority: body.priority,
    startDate,
    targetDate,
    status: body.status,
  });
  response.status(201).json({ success: true, data: { ...goal.toObject(), progress: goalProgress(0, 0) } });
});

goalsRoutes.get("/", async (request, response) => {
  const pagination = parsePagination(request);
  if (!pagination) {
    response.status(400).json({ success: false, message: "Invalid pagination values" });
    return;
  }
  const filter: Record<string, unknown> = { user: request.auth!.userId };
  if (request.query.status !== undefined) {
    if (!isOneOf(request.query.status, statuses)) {
      response.status(400).json({ success: false, message: "Invalid status filter" });
      return;
    }
    filter.status = request.query.status;
  }
  const [goals, total] = await Promise.all([
    Goal.find(filter).sort({ targetDate: 1, _id: 1 }).skip(pagination.skip).limit(pagination.limit),
    Goal.countDocuments(filter),
  ]);
  const goalIds = goals.map((goal) => goal._id);
  const counts = goalIds.length === 0
    ? []
    : await Milestone.aggregate<{ _id: Types.ObjectId; total: number; completed: number }>([
        { $match: { user: userObjectId(request.auth!.userId), goal: { $in: goalIds } } },
        { $group: { _id: "$goal", total: { $sum: 1 }, completed: { $sum: { $cond: ["$isCompleted", 1, 0] } } } },
      ]);
  const countByGoal = new Map(counts.map((count) => [String(count._id), count]));
  const data = goals.map((goal) => {
    const count = countByGoal.get(String(goal._id));
    return { ...goal.toObject(), progress: goalProgress(count?.completed ?? 0, count?.total ?? 0) };
  });
  response.json({ success: true, data, pagination: { page: pagination.page, limit: pagination.limit, total } });
});

goalsRoutes.post("/:id/milestones", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, milestoneFields)) {
    response.status(400).json({ success: false, message: "Invalid milestone fields" });
    return;
  }
  if (
    !isTitle(body.title) ||
    (body.description !== undefined && !isDescription(body.description)) ||
    (body.order !== undefined && (typeof body.order !== "number" || !Number.isFinite(body.order))) ||
    (body.isCompleted !== undefined && typeof body.isCompleted !== "boolean")
  ) {
    response.status(400).json({ success: false, message: "Provide valid milestone details" });
    return;
  }
  const goal = await Goal.exists({ _id: id, user: request.auth!.userId });
  if (!goal) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const isCompleted = body.isCompleted ?? false;
  const milestone = await Milestone.create({
    user: request.auth!.userId,
    goal: id,
    title: body.title.trim(),
    description: body.description,
    order: body.order,
    isCompleted,
    completedAt: isCompleted ? new Date() : undefined,
  });
  response.status(201).json({ success: true, data: milestone });
});

goalsRoutes.patch("/:id/milestones/:milestoneId", async (request, response) => {
  const { id, milestoneId } = request.params;
  if (!isValidId(id) || !isValidId(milestoneId)) {
    response.status(404).json({ success: false, message: "Milestone not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, milestoneFields) || Object.keys(body).length === 0) {
    response.status(400).json({ success: false, message: "Invalid milestone fields" });
    return;
  }
  const goal = await Goal.exists({ _id: id, user: request.auth!.userId });
  if (!goal) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const milestone = await Milestone.findOne({
    _id: milestoneId,
    goal: id,
    user: request.auth!.userId,
  });
  if (!milestone) {
    response.status(404).json({ success: false, message: "Milestone not found" });
    return;
  }
  const update: Record<string, unknown> = {};
  if ("title" in body) {
    if (!isTitle(body.title)) {
      response.status(400).json({ success: false, message: "Title is required" });
      return;
    }
    update.title = body.title.trim();
  }
  if ("description" in body) {
    if (!isDescription(body.description)) {
      response.status(400).json({ success: false, message: "Invalid description" });
      return;
    }
    update.description = body.description;
  }
  if ("order" in body) {
    if (typeof body.order !== "number" || !Number.isFinite(body.order)) {
      response.status(400).json({ success: false, message: "Order must be a number" });
      return;
    }
    update.order = body.order;
  }
  if ("isCompleted" in body) {
    if (typeof body.isCompleted !== "boolean") {
      response.status(400).json({ success: false, message: "isCompleted must be a boolean" });
      return;
    }
    update.isCompleted = body.isCompleted;
    if (body.isCompleted) {
      update.completedAt = milestone.isCompleted ? milestone.completedAt : new Date();
    }
  }
  const updated = await Milestone.findOneAndUpdate(
    { _id: milestoneId, goal: id, user: request.auth!.userId },
    {
      $set: update,
      ...("isCompleted" in body && body.isCompleted === false ? { $unset: { completedAt: 1 } } : {}),
    },
    { returnDocument: "after", runValidators: true },
  );
  response.json({ success: true, data: updated });
});

goalsRoutes.delete("/:id/milestones/:milestoneId", async (request, response) => {
  const { id, milestoneId } = request.params;
  if (!isValidId(id) || !isValidId(milestoneId)) {
    response.status(404).json({ success: false, message: "Milestone not found" });
    return;
  }
  const goal = await Goal.exists({ _id: id, user: request.auth!.userId });
  if (!goal) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const milestone = await Milestone.findOneAndDelete({
    _id: milestoneId,
    goal: id,
    user: request.auth!.userId,
  });
  if (!milestone) {
    response.status(404).json({ success: false, message: "Milestone not found" });
    return;
  }
  response.json({ success: true, data: { id: String(milestone._id) } });
});

goalsRoutes.get("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const goal = await Goal.findOne({ _id: request.params.id, user: request.auth!.userId });
  if (!goal) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const milestones = await Milestone.find({ goal: goal._id, user: request.auth!.userId }).sort({ order: 1, _id: 1 });
  const completed = milestones.filter((milestone) => milestone.isCompleted).length;
  response.json({
    success: true,
    data: { ...goal.toObject(), milestones, progress: goalProgress(completed, milestones.length) },
  });
});

goalsRoutes.patch("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, goalFields) || Object.keys(body).length === 0) {
    response.status(400).json({ success: false, message: "Invalid goal fields" });
    return;
  }
  const goal = await Goal.findOne({ _id: id, user: request.auth!.userId });
  if (!goal) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const update: Record<string, unknown> = {};
  for (const field of ["title", "description", "category", "priority", "status"] as const) {
    if (!(field in body)) continue;
    const value = body[field];
    if (field === "title") {
      if (!isTitle(value)) {
        response.status(400).json({ success: false, message: "Title is required" });
        return;
      }
      update.title = value.trim();
    } else if (field === "description") {
      if (!isDescription(value)) {
        response.status(400).json({ success: false, message: "Invalid description" });
        return;
      }
      update.description = value;
    } else if (field === "category") {
      if (!isOneOf(value, categories)) {
        response.status(400).json({ success: false, message: "Invalid category" });
        return;
      }
      update.category = value;
    } else if (field === "priority") {
      if (!isOneOf(value, priorities)) {
        response.status(400).json({ success: false, message: "Invalid priority" });
        return;
      }
      update.priority = value;
    } else {
      if (!isOneOf(value, statuses)) {
        response.status(400).json({ success: false, message: "Invalid status" });
        return;
      }
      update.status = value;
    }
  }
  if ("startDate" in body) {
    const startDate = parseDate(body.startDate);
    if (!startDate) {
      response.status(400).json({ success: false, message: "Invalid startDate" });
      return;
    }
    update.startDate = startDate;
  }
  if ("targetDate" in body) {
    const targetDate = parseDate(body.targetDate);
    if (!targetDate) {
      response.status(400).json({ success: false, message: "Invalid targetDate" });
      return;
    }
    update.targetDate = targetDate;
  }
  const resultingStart = (update.startDate as Date | undefined) ?? goal.startDate;
  const resultingTarget = (update.targetDate as Date | undefined) ?? goal.targetDate;
  if (resultingTarget < resultingStart) {
    response.status(400).json({ success: false, message: "targetDate cannot precede startDate" });
    return;
  }
  const updated = await Goal.findOneAndUpdate(
    { _id: id, user: request.auth!.userId },
    { $set: update },
    { returnDocument: "after", runValidators: true },
  );
  if (!updated) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const [total, completed] = await Promise.all([
    Milestone.countDocuments({ goal: id, user: request.auth!.userId }),
    Milestone.countDocuments({ goal: id, user: request.auth!.userId, isCompleted: true }),
  ]);
  response.json({ success: true, data: { ...updated!.toObject(), progress: goalProgress(completed, total) } });
});

goalsRoutes.delete("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  const goal = await Goal.findOne({ _id: id, user: request.auth!.userId });
  if (!goal) {
    response.status(404).json({ success: false, message: "Goal not found" });
    return;
  }
  await Milestone.deleteMany({ user: request.auth!.userId, goal: id });
  await goal.deleteOne();
  response.json({ success: true, data: { id: String(goal._id) } });
});

export default goalsRoutes;
