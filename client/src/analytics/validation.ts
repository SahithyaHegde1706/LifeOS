import { ApiError } from "../api/client";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function dateKeyFromDate(value: unknown, resource: string): string {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new ApiError(`The server returned an invalid ${resource} date.`, 0);
  }
  const dateKey = value.slice(0, 10);
  if (!isDateKey(dateKey)) throw new ApiError(`The server returned an invalid ${resource} date.`, 0);
  return dateKey;
}
