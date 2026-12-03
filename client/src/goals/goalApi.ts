import { ApiError, apiRequest } from "../api/client";
import { pageSize } from "./constants";
import { parseGoal, parseGoalResponse, parseMilestone } from "./parsers";
import type { Goal, GoalFormValue } from "./types";
import { isRecord } from "./validation";

export async function fetchGoals(): Promise<Goal[]> {
  const goals: Goal[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await apiRequest(`/goals?page=${page}&limit=${pageSize}`);
    if (
      !isRecord(result) ||
      result.success !== true ||
      !Array.isArray(result.data) ||
      !isRecord(result.pagination) ||
      !Number.isInteger(result.pagination.total) ||
      (result.pagination.total as number) < 0
    ) {
      throw new ApiError("The server returned an invalid goals response.", 0);
    }
    if (result.data.length === 0 && goals.length < (result.pagination.total as number)) {
      throw new ApiError("The goal list could not be loaded completely. Please retry.", 0);
    }
    goals.push(...result.data.map((goal) => parseGoal(goal)));
    total = result.pagination.total as number;
    page += 1;
  } while (goals.length < total);
  return goals;
}

export async function refreshGoalDetails(goalId: string): Promise<Goal> {
  const result = await apiRequest(`/goals/${encodeURIComponent(goalId)}`);
  return parseGoalResponse(result, true);
}

export async function saveGoal(goalId: string | null, body: GoalFormValue): Promise<Goal> {
  const result = goalId === null
    ? await apiRequest("/goals", { method: "POST", body })
    : await apiRequest(`/goals/${encodeURIComponent(goalId)}`, { method: "PATCH", body });
  return parseGoalResponse(result);
}

export async function deleteGoal(goalId: string): Promise<void> {
  const result = await apiRequest(`/goals/${encodeURIComponent(goalId)}`, { method: "DELETE" });
  if (!isRecord(result) || result.success !== true || !isRecord(result.data) || result.data.id !== goalId) {
    throw new ApiError("The server returned an invalid delete response.", 0);
  }
}

export async function mutateMilestone(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<void> {
  const result = await apiRequest(path, { method, body });
  if (!isRecord(result) || result.success !== true || !isRecord(result.data)) {
    throw new ApiError("The server returned an invalid milestone response.", 0);
  }
  if (method === "DELETE") {
    if (typeof result.data.id !== "string") {
      throw new ApiError("The server returned an invalid milestone delete response.", 0);
    }
  } else {
    parseMilestone(result.data);
  }
}
