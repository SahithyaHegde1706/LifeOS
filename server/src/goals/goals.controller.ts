import type { RequestHandler } from "express";
import type { ParamsFlatDictionary } from "express-serve-static-core";
import { Types } from "mongoose";
import Goal from "../models/goal.model.js";
import Milestone from "../models/milestone.model.js";
import {
  categories,
  goalFields,
  priorities,
  statuses,
} from "./goals.constants.js";
import { isGoalDescription } from "./goals.validation.js";
import { goalProgress } from "./goals.utils.js";
import {
  hasOnlyFields,
  isOneOf,
  isRecord,
  isTitle,
  isValidId,
  parseDate,
  parsePagination,
  userObjectId,
} from "../routes/api.utils.js";
export const createGoal: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, goalFields)) {
    response.status(400).json({ success: false, message: "Invalid goal fields" });
    return;
  }
  const startDate = parseDate(body.startDate);
  const targetDate = parseDate(body.targetDate);
  if (
    !isTitle(body.title) ||
    (body.description !== undefined && !isGoalDescription(body.description)) ||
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
};

export const getGoals: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
};

export const getGoal: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
};

export const updateGoal: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
      if (!isGoalDescription(value)) {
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
};

export const deleteGoal: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
};
