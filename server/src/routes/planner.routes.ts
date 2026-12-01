import { Router } from "express";
import PlannerTask from "../models/planner-task.model.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  hasOnlyFields,
  isOneOf,
  isRecord,
  isTitle,
  isValidDateKey,
  isValidId,
  isValidTime,
  parsePagination,
  withUserMutationLock,
} from "./api.utils.js";

const plannerRoutes = Router();
const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const priorities = ["Low", "Medium", "High"] as const;
const taskFields = [
  "title",
  "description",
  "category",
  "priority",
  "dateKey",
  "startTime",
  "endTime",
  "isCompleted",
  "isFocus",
] as const;

plannerRoutes.use(requireAuth);

function isDescription(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2000;
}

plannerRoutes.post("/", async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, taskFields)) {
    response.status(400).json({ success: false, message: "Invalid planner task fields" });
    return;
  }
  if (
    !isTitle(body.title) ||
    (body.description !== undefined && !isDescription(body.description)) ||
    !isOneOf(body.category, categories) ||
    !isOneOf(body.priority, priorities) ||
    !isValidDateKey(body.dateKey) ||
    !isValidTime(body.startTime) ||
    !isValidTime(body.endTime) ||
    body.endTime <= body.startTime ||
    (body.isCompleted !== undefined && typeof body.isCompleted !== "boolean") ||
    (body.isFocus !== undefined && typeof body.isFocus !== "boolean")
  ) {
    response.status(400).json({ success: false, message: "Provide valid task details and ensure endTime is later than startTime" });
    return;
  }
  const user = request.auth!.userId;
  const title = body.title.trim();
  const category = body.category;
  const priority = body.priority;
  const dateKey = body.dateKey;
  const startTime = body.startTime;
  const endTime = body.endTime;
  const description = body.description;
  const isCompleted = body.isCompleted;
  const isFocus = body.isFocus ?? false;
  const createTask = async () => {
    const task = await PlannerTask.create({
      user,
      title,
      description,
      category,
      priority,
      dateKey,
      startTime,
      endTime,
      isCompleted,
      isFocus: false,
    });
    if (isFocus) {
      await PlannerTask.updateMany({ user, dateKey, isFocus: true }, { $set: { isFocus: false } });
      task.isFocus = true;
      await task.save();
    }
    return task;
  };
  const task = isFocus ? await withUserMutationLock(user, createTask) : await createTask();
  response.status(201).json({ success: true, data: task });
});

plannerRoutes.get("/", async (request, response) => {
  const pagination = parsePagination(request);
  if (!pagination) {
    response.status(400).json({ success: false, message: "Invalid pagination values" });
    return;
  }
  const filter: Record<string, unknown> = { user: request.auth!.userId };
  if (request.query.dateKey !== undefined) {
    if (!isValidDateKey(request.query.dateKey)) {
      response.status(400).json({ success: false, message: "Invalid dateKey filter" });
      return;
    }
    filter.dateKey = request.query.dateKey;
  }
  const [data, total] = await Promise.all([
    PlannerTask.find(filter).sort({ dateKey: 1, startTime: 1, _id: 1 }).skip(pagination.skip).limit(pagination.limit),
    PlannerTask.countDocuments(filter),
  ]);
  response.json({ success: true, data, pagination: { page: pagination.page, limit: pagination.limit, total } });
});

plannerRoutes.get("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Planner task not found" });
    return;
  }
  const task = await PlannerTask.findOne({ _id: request.params.id, user: request.auth!.userId });
  if (!task) {
    response.status(404).json({ success: false, message: "Planner task not found" });
    return;
  }
  response.json({ success: true, data: task });
});

plannerRoutes.patch("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Planner task not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, taskFields) || Object.keys(body).length === 0) {
    response.status(400).json({ success: false, message: "Invalid planner task fields" });
    return;
  }
  const user = request.auth!.userId;
  const existing = await PlannerTask.findOne({ _id: id, user });
  if (!existing) {
    response.status(404).json({ success: false, message: "Planner task not found" });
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
  if ("category" in body) {
    if (!isOneOf(body.category, categories)) {
      response.status(400).json({ success: false, message: "Invalid category" });
      return;
    }
    update.category = body.category;
  }
  if ("priority" in body) {
    if (!isOneOf(body.priority, priorities)) {
      response.status(400).json({ success: false, message: "Invalid priority" });
      return;
    }
    update.priority = body.priority;
  }
  if ("dateKey" in body) {
    if (!isValidDateKey(body.dateKey)) {
      response.status(400).json({ success: false, message: "Invalid dateKey" });
      return;
    }
    update.dateKey = body.dateKey;
  }
  if ("startTime" in body) {
    if (!isValidTime(body.startTime)) {
      response.status(400).json({ success: false, message: "Invalid startTime" });
      return;
    }
    update.startTime = body.startTime;
  }
  if ("endTime" in body) {
    if (!isValidTime(body.endTime)) {
      response.status(400).json({ success: false, message: "Invalid endTime" });
      return;
    }
    update.endTime = body.endTime;
  }
  if ("isCompleted" in body) {
    if (typeof body.isCompleted !== "boolean") {
      response.status(400).json({ success: false, message: "isCompleted must be a boolean" });
      return;
    }
    update.isCompleted = body.isCompleted;
  }
  if ("isFocus" in body) {
    if (typeof body.isFocus !== "boolean") {
      response.status(400).json({ success: false, message: "isFocus must be a boolean" });
      return;
    }
    update.isFocus = body.isFocus;
  }
  const dateKey = (update.dateKey as string | undefined) ?? existing.dateKey;
  const startTime = (update.startTime as string | undefined) ?? existing.startTime;
  const endTime = (update.endTime as string | undefined) ?? existing.endTime;
  if (endTime <= startTime) {
    response.status(400).json({ success: false, message: "endTime must be later than startTime" });
    return;
  }
  const isFocus = (update.isFocus as boolean | undefined) ?? existing.isFocus;
  const updateTask = async () => {
    if (isFocus) {
      await PlannerTask.updateMany(
        { user, dateKey, isFocus: true, _id: { $ne: id } },
        { $set: { isFocus: false } },
      );
      update.isFocus = true;
    }
    return PlannerTask.findOneAndUpdate(
      { _id: id, user },
      { $set: update },
      { returnDocument: "after", runValidators: true },
    );
  };
  const task = await withUserMutationLock(user, updateTask);
  if (!task) {
    response.status(404).json({ success: false, message: "Planner task not found" });
    return;
  }
  response.json({ success: true, data: task });
});

plannerRoutes.delete("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Planner task not found" });
    return;
  }
  const task = await PlannerTask.findOneAndDelete({ _id: request.params.id, user: request.auth!.userId });
  if (!task) {
    response.status(404).json({ success: false, message: "Planner task not found" });
    return;
  }
  response.json({ success: true, data: { id: String(task._id) } });
});

export default plannerRoutes;
