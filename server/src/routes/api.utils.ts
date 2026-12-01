import { Types } from "mongoose";
import type { Request } from "express";

const activeLocks = new Map<string, Promise<void>>();

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hasOnlyFields(body: Record<string, unknown>, fields: readonly string[]): boolean {
  return Object.keys(body).every((field) => fields.includes(field));
}

export function isValidId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}

export function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === "string" && values.includes(value as T);
}

export function parseDate(value: unknown): Date | undefined {
  if (typeof value !== "string") return undefined;
  if (isValidDateKey(value)) return new Date(`${value}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isDescription(value: unknown): value is string {
  return typeof value === "string" && value.length <= 2000;
}

export function isTitle(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 160;
}

export function parsePagination(request: Request): { page: number; limit: number; skip: number } | undefined {
  const pageValue = request.query.page;
  const limitValue = request.query.limit;
  if ((pageValue !== undefined && typeof pageValue !== "string") || (limitValue !== undefined && typeof limitValue !== "string")) {
    return undefined;
  }
  const page = pageValue === undefined ? 1 : Number(pageValue);
  const requestedLimit = limitValue === undefined ? 50 : Number(limitValue);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(requestedLimit) || requestedLimit < 1) {
    return undefined;
  }
  const limit = Math.min(requestedLimit, 100);
  return { page, limit, skip: (page - 1) * limit };
}

export function userObjectId(userId: string): Types.ObjectId {
  return new Types.ObjectId(userId);
}

export async function withUserMutationLock<T>(userId: string, operation: () => Promise<T>): Promise<T> {
  const previous = activeLocks.get(userId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  activeLocks.set(userId, current);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (activeLocks.get(userId) === current) activeLocks.delete(userId);
  }
}
