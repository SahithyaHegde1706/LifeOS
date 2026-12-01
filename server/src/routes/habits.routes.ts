import { Router } from "express";
import Habit from "../models/habit.model.js";
import HabitCompletion from "../models/habit-completion.model.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  hasOnlyFields,
  isOneOf,
  isRecord,
  isTitle,
  isValidDateKey,
  isValidId,
  parsePagination,
} from "./api.utils.js";

const habitsRoutes = Router();
const categories = ["Learning", "Fitness", "Health", "Personal", "Other"] as const;
const frequencies = ["Daily", "Weekly", "Selected Days"] as const;
const habitFields = ["title", "description", "category", "frequency", "selectedDays", "isActive"] as const;

habitsRoutes.use(requireAuth);

function validSelectedDays(value: unknown): value is number[] {
  return Array.isArray(value) &&
    value.length > 0 &&
    value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    new Set(value).size === value.length;
}

function validDescription(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2000;
}

habitsRoutes.post("/", async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, habitFields)) {
    response.status(400).json({ success: false, message: "Invalid habit fields" });
    return;
  }
  if (
    !isTitle(body.title) ||
    (body.description !== undefined && !validDescription(body.description)) ||
    !isOneOf(body.category, categories) ||
    !isOneOf(body.frequency, frequencies) ||
    (body.selectedDays !== undefined && !validSelectedDays(body.selectedDays)) ||
    (body.frequency === "Selected Days" && !validSelectedDays(body.selectedDays)) ||
    (body.frequency !== "Selected Days" && body.selectedDays !== undefined) ||
    (body.isActive !== undefined && typeof body.isActive !== "boolean")
  ) {
    response.status(400).json({ success: false, message: "Provide valid habit details and selected weekdays when required" });
    return;
  }
  const habit = await Habit.create({
    user: request.auth!.userId,
    title: body.title.trim(),
    description: body.description,
    category: body.category,
    frequency: body.frequency,
    selectedDays: body.selectedDays,
    isActive: body.isActive,
  });
  response.status(201).json({ success: true, data: habit });
});

habitsRoutes.get("/", async (request, response) => {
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
  if (request.query.isActive !== undefined) {
    if (request.query.isActive !== "true" && request.query.isActive !== "false") {
      response.status(400).json({ success: false, message: "Invalid isActive filter" });
      return;
    }
    filter.isActive = request.query.isActive === "true";
  }
  const [data, total] = await Promise.all([
    Habit.find(filter).sort({ createdAt: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit),
    Habit.countDocuments(filter),
  ]);
  response.json({ success: true, data, pagination: { page: pagination.page, limit: pagination.limit, total } });
});

habitsRoutes.get("/:id/completions", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const habit = await Habit.exists({ _id: id, user: request.auth!.userId });
  if (!habit) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const pagination = parsePagination(request);
  if (!pagination) {
    response.status(400).json({ success: false, message: "Invalid pagination values" });
    return;
  }
  const filter = { user: request.auth!.userId, habit: id };
  const [data, total] = await Promise.all([
    HabitCompletion.find(filter).sort({ dateKey: -1 }).skip(pagination.skip).limit(pagination.limit),
    HabitCompletion.countDocuments(filter),
  ]);
  response.json({ success: true, data, pagination: { page: pagination.page, limit: pagination.limit, total } });
});

habitsRoutes.post("/:id/completions", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, ["dateKey"]) || !isValidDateKey(body.dateKey)) {
    response.status(400).json({ success: false, message: "A valid dateKey in YYYY-MM-DD format is required" });
    return;
  }
  const habit = await Habit.exists({ _id: id, user: request.auth!.userId });
  if (!habit) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const filter = { user: request.auth!.userId, habit: id, dateKey: body.dateKey };
  if (await HabitCompletion.exists(filter)) {
    response.status(409).json({ success: false, message: "Habit is already completed for this date" });
    return;
  }
  const completion = await HabitCompletion.create({
    ...filter,
    completed: true,
    completedAt: new Date(),
  });
  response.status(201).json({ success: true, data: completion });
});

habitsRoutes.delete("/:id/completions/:dateKey", async (request, response) => {
  const { id, dateKey } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  if (!isValidDateKey(dateKey)) {
    response.status(400).json({ success: false, message: "A valid dateKey in YYYY-MM-DD format is required" });
    return;
  }
  const habit = await Habit.exists({ _id: id, user: request.auth!.userId });
  if (!habit) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const completion = await HabitCompletion.findOneAndDelete({
    user: request.auth!.userId,
    habit: id,
    dateKey,
  });
  if (!completion) {
    response.status(404).json({ success: false, message: "Habit completion not found" });
    return;
  }
  response.json({ success: true, data: { id: String(completion._id), dateKey } });
});

habitsRoutes.get("/:id", async (request, response) => {
  if (!isValidId(request.params.id)) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const habit = await Habit.findOne({ _id: request.params.id, user: request.auth!.userId });
  if (!habit) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  response.json({ success: true, data: habit });
});

habitsRoutes.patch("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const body: unknown = request.body;
  if (!isRecord(body) || !hasOnlyFields(body, habitFields) || Object.keys(body).length === 0) {
    response.status(400).json({ success: false, message: "Invalid habit fields" });
    return;
  }
  const habit = await Habit.findOne({ _id: id, user: request.auth!.userId });
  if (!habit) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const update: Record<string, unknown> = {};
  for (const field of ["title", "description", "category", "frequency", "selectedDays", "isActive"] as const) {
    if (!(field in body)) continue;
    const value = body[field];
    if (field === "title") {
      if (!isTitle(value)) {
        response.status(400).json({ success: false, message: "Title is required" });
        return;
      }
      update.title = value.trim();
    } else if (field === "description") {
      if (!validDescription(value)) {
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
    } else if (field === "frequency") {
      if (!isOneOf(value, frequencies)) {
        response.status(400).json({ success: false, message: "Invalid frequency" });
        return;
      }
      update.frequency = value;
    } else if (field === "selectedDays") {
      if (!validSelectedDays(value)) {
        response.status(400).json({ success: false, message: "Selected days must be unique weekday numbers from 0 to 6" });
        return;
      }
      update.selectedDays = value;
    } else {
      if (typeof value !== "boolean") {
        response.status(400).json({ success: false, message: "isActive must be a boolean" });
        return;
      }
      update.isActive = value;
    }
  }
  const resultingFrequency = (update.frequency ?? habit.frequency) as typeof habit.frequency;
  const resultingDays = (update.selectedDays ?? habit.selectedDays) as number[] | undefined;
  if (resultingFrequency === "Selected Days" && !validSelectedDays(resultingDays)) {
    response.status(400).json({ success: false, message: "Selected Days frequency requires selected weekdays" });
    return;
  }
  if ("selectedDays" in body && resultingFrequency !== "Selected Days") {
    response.status(400).json({ success: false, message: "selectedDays can only be set for Selected Days frequency" });
    return;
  }
  if (resultingFrequency !== "Selected Days") delete update.selectedDays;
  const updated = await Habit.findOneAndUpdate(
    { _id: id, user: request.auth!.userId },
    {
      $set: update,
      ...(resultingFrequency !== "Selected Days" ? { $unset: { selectedDays: 1 } } : {}),
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!updated) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  response.json({ success: true, data: updated });
});

habitsRoutes.delete("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isValidId(id)) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  const habit = await Habit.findOne({ _id: id, user: request.auth!.userId });
  if (!habit) {
    response.status(404).json({ success: false, message: "Habit not found" });
    return;
  }
  await HabitCompletion.deleteMany({ user: request.auth!.userId, habit: id });
  await habit.deleteOne();
  response.json({ success: true, data: { id: String(habit._id) } });
});

export default habitsRoutes;
