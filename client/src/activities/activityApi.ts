import { ApiError, apiRequest } from "../api/client";
import type { Activity, ActivityForm } from "./types";
import { isRecord, parseActivity } from "./validation";

export async function fetchActivities(): Promise<Activity[]> {
  const pageSize = 100;
  const activities: Activity[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await apiRequest(`/activities?page=${page}&limit=${pageSize}`);
    if (
      !isRecord(result) ||
      result.success !== true ||
      !Array.isArray(result.data) ||
      !isRecord(result.pagination) ||
      typeof result.pagination.total !== "number" ||
      !Number.isInteger(result.pagination.total) ||
      result.pagination.total < 0
    ) {
      throw new ApiError("The server returned an invalid activities response.", 0);
    }
    if (result.data.length === 0 && activities.length < result.pagination.total) {
      throw new ApiError("The activity list could not be loaded completely. Please retry.", 0);
    }
    activities.push(...result.data.map(parseActivity));
    total = result.pagination.total;
    page += 1;
  } while (activities.length < total);
  return activities;
}

function activityFromResponse(result: unknown): Activity {
  if (!isRecord(result) || result.success !== true) {
    throw new ApiError("The server returned an invalid activity response.", 0);
  }
  return parseActivity(result.data);
}

export async function saveActivity(activityId: string | null, value: ActivityForm): Promise<Activity> {
  const payload = {
    title: value.name.trim(),
    category: value.category,
    duration: value.hours * 60 + value.minutes,
    date: value.date,
    description: value.description,
  };
  const result = activityId === null
    ? await apiRequest("/activities", { method: "POST", body: payload })
    : await apiRequest(`/activities/${encodeURIComponent(activityId)}`, { method: "PATCH", body: payload });
  return activityFromResponse(result);
}

export async function deleteActivity(activityId: string): Promise<void> {
  const result = await apiRequest(`/activities/${encodeURIComponent(activityId)}`, { method: "DELETE" });
  if (!isRecord(result) || result.success !== true || !isRecord(result.data) || result.data.id !== activityId) {
    throw new ApiError("The server returned an invalid delete response.", 0);
  }
}
