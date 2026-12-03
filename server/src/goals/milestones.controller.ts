import type { RequestHandler } from "express";
import type { ParamsFlatDictionary } from "express-serve-static-core";
import Goal from "../models/goal.model.js";
import Milestone from "../models/milestone.model.js";
import { milestoneFields } from "./goals.constants.js";
import { isGoalDescription } from "./goals.validation.js";
import {
  hasOnlyFields,
  isRecord,
  isTitle,
  isValidId,
} from "../routes/api.utils.js";
export const createMilestone: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
    (body.description !== undefined && !isGoalDescription(body.description)) ||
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
};

export const updateMilestone: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
    if (!isGoalDescription(body.description)) {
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
};

export const deleteMilestone: RequestHandler<ParamsFlatDictionary> = async (request, response) => {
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
};
