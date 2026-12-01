import { Router } from "express";
import Activity from "../models/activity.model.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  hasOnlyFields,
  isOneOf,
  isRecord,
  isTitle,
  isValidId,
  parseDate,
  parsePagination,
} from "./api.utils.js";

const activitiesRoutes = Router();
const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const createFields = ["title", "description", "category", "duration", "date"] as const;

activitiesRoutes.use(requireAuth);

activitiesRoutes.post("/", async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, createFields)) {
    response.status(400).json({ success: false, message: "Invalid activity fields" });
    return;
  }
  const date = parseDate(body.date);
  if (
    !isTitle(body.title) ||
    (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 2000)) ||
    !isOneOf(body.category, categories) ||
    typeof body.duration !== "number" ||
    !Number.isFinite(body.duration) ||
    body.duration <= 0 ||
    !date
  ) {
    response.status(400).json({ success: false, message: "Provide a valid title, category, positive duration, and date" });
    return;
  }
  const activity = await Activity.create({
    user: request.auth!.userId,
    title: body.title.trim(),
    description: body.description,
    category: body.category,
    duration: body.duration,
    date,
  });
  response.status(201).json({ success: true, data: activity });
});

activitiesRoutes.get("/", async (request, response) => {
  const pagination = parsePagination(request);
  if (!pagination) {
    response.status(400).json({ success: false, message: "Invalid pagination values" });
    return;
  }
  const filter: Record<string, unknown> = { user: request.auth!.userId };
  if (request.query.category !== undefined) {
    if (!isOneOf(request.query.category, categories)) {
      response.status(400).json({ success: false, message: "Invalid category filter" });
      return;
    }
    filter.category = request.query.category;
  }
  if (request.query.date !== undefined) {
    const date = parseDate(request.query.date);
    if (!date) {
      response.status(400).json({ success: false, message: "Invalid date filter" });
      return;
    }
    const nextDay = new Date(date);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    filter.date = { $gte: date, $lt: nextDay };
  }
  const [data, total] = await Promise.all([
    Activity.find(filter).sort({ date: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit),
    Activity.countDocuments(filter),
  ]);
  response.json({ success: true, data, pagination: { page: pagination.page, limit: pagination.limit, total } });
});

activitiesRoutes.get("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Activity not found" });
    return;
  }
  const activity = await Activity.findOne({ _id: request.params.id, user: request.auth!.userId });
  if (!activity) {
    response.status(404).json({ success: false, message: "Activity not found" });
    return;
  }
  response.json({ success: true, data: activity });
});

activitiesRoutes.patch("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Activity not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, createFields) || Object.keys(body).length === 0) {
    response.status(400).json({ success: false, message: "Invalid activity fields" });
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
    if (typeof body.description !== "string" || body.description.length > 2000) {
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
  if ("duration" in body) {
    if (typeof body.duration !== "number" || !Number.isFinite(body.duration) || body.duration <= 0) {
      response.status(400).json({ success: false, message: "Duration must be a positive number" });
      return;
    }
    update.duration = body.duration;
  }
  if ("date" in body) {
    const date = parseDate(body.date);
    if (!date) {
      response.status(400).json({ success: false, message: "Invalid date" });
      return;
    }
    update.date = date;
  }
  const activity = await Activity.findOneAndUpdate(
    { _id: request.params.id, user: request.auth!.userId },
    { $set: update },
    { returnDocument: "after", runValidators: true },
  );
  if (!activity) {
    response.status(404).json({ success: false, message: "Activity not found" });
    return;
  }
  response.json({ success: true, data: activity });
});

activitiesRoutes.delete("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Activity not found" });
    return;
  }
  const activity = await Activity.findOneAndDelete({ _id: request.params.id, user: request.auth!.userId });
  if (!activity) {
    response.status(404).json({ success: false, message: "Activity not found" });
    return;
  }
  response.json({ success: true, data: { id: String(activity._id) } });
});

export default activitiesRoutes;
