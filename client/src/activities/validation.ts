import { ApiError } from "../api/client";
import { categories } from "./constants";
import type { Activity, Category } from "./types";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && categories.includes(value as Category);
}

export function parseActivity(value: unknown): Activity {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !isCategory(value.category) ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    value.duration <= 0 ||
    typeof value.date !== "string" ||
    Number.isNaN(Date.parse(value.date)) ||
    (value.description !== undefined && typeof value.description !== "string")
  ) {
    throw new ApiError("The server returned an invalid activity response.", 0);
  }
  return {
    id: value._id,
    name: value.title,
    category: value.category,
    hours: Math.floor(value.duration / 60),
    minutes: value.duration % 60,
    date: value.date.slice(0, 10),
    description: value.description ?? "",
  };
}
