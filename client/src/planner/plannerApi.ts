import { ApiError, apiRequest } from "../api/client";
import { pageSize } from "./constants";
import { parsePlannerTask, parsePlannerTaskResponse } from "./parsers";
import type { PlannerTask } from "./types";
import { isRecord } from "./validation";

type PlannerTaskPayload = Omit<PlannerTask, "id" | "isCompleted" | "isFocus">;

export async function fetchPlannerTasks(dateKey: string): Promise<PlannerTask[]> {
  const tasks: PlannerTask[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await apiRequest(
      `/planner?dateKey=${encodeURIComponent(dateKey)}&page=${page}&limit=${pageSize}`,
    );
    if (
      !isRecord(result) ||
      result.success !== true ||
      !Array.isArray(result.data) ||
      !isRecord(result.pagination) ||
      result.pagination.page !== page ||
      typeof result.pagination.total !== "number" ||
      !Number.isInteger(result.pagination.total) ||
      result.pagination.total < 0
    ) {
      throw new ApiError("The server returned an invalid planner tasks response.", 0);
    }
    if (result.data.length === 0 && tasks.length < result.pagination.total) {
      throw new ApiError("The planner task list could not be loaded completely. Please retry.", 0);
    }
    const pageTasks = result.data.map(parsePlannerTask);
    if (pageTasks.some((task) => task.dateKey !== dateKey)) {
      throw new ApiError("The server returned tasks for an unexpected date.", 0);
    }
    tasks.push(...pageTasks);
    total = result.pagination.total;
    page += 1;
  } while (tasks.length < total);
  if (tasks.filter((task) => task.isFocus).length > 1) {
    throw new ApiError("The server returned more than one focus task for the selected date.", 0);
  }
  return tasks;
}

export async function savePlannerTask(taskId: string | null, payload: PlannerTaskPayload): Promise<PlannerTask> {
  const result = taskId === null
    ? await apiRequest("/planner", {
      method: "POST",
      body: { ...payload, isCompleted: false, isFocus: false },
    })
    : await apiRequest(`/planner/${encodeURIComponent(taskId)}`, { method: "PATCH", body: payload });
  return parsePlannerTaskResponse(result);
}

export async function updatePlannerTask(taskId: string, body: unknown): Promise<PlannerTask> {
  const result = await apiRequest(`/planner/${encodeURIComponent(taskId)}`, { method: "PATCH", body });
  return parsePlannerTaskResponse(result);
}

export async function deletePlannerTask(taskId: string): Promise<void> {
  const result = await apiRequest(`/planner/${encodeURIComponent(taskId)}`, { method: "DELETE" });
  if (!isRecord(result) || result.success !== true || !isRecord(result.data) || result.data.id !== taskId) {
    throw new ApiError("The server returned an invalid planner task delete response.", 0);
  }
}
