// Runtime validation coverage for: daily planner API integration
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { expireSession } = vi.hoisted(() => ({ expireSession: vi.fn() }));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ expireSession }),
}));

import PlannerPage from "./PlannerPage";

type PlannerTaskResponse = {
  _id: string;
  title: string;
  description: string;
  category: "Work" | "Learning" | "Fitness" | "Personal" | "Other";
  priority: "Low" | "Medium" | "High";
  dateKey: string;
  startTime: string;
  endTime: string;
  isCompleted: boolean;
  isFocus: boolean;
};

type RecordedRequest = { url: string; init: RequestInit };

const serverTasks: PlannerTaskResponse[] = [];
const requests: RecordedRequest[] = [];
let nextId = 1;
let forceUnauthorized = false;

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function task(title: string, dateKey = localDateKey(new Date()), id = `task-${nextId++}`): PlannerTaskResponse {
  return {
    _id: id,
    title,
    description: "",
    category: "Work",
    priority: "Medium",
    dateKey,
    startTime: "09:00",
    endTime: "10:00",
    isCompleted: false,
    isFocus: false,
  };
}

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input), "http://localhost");
  const request = init ?? {};
  requests.push({ url: url.toString(), init: request });

  if (forceUnauthorized && url.pathname.startsWith("/api/planner")) {
    return response({ message: "Your session has expired." }, 401);
  }

  if (url.pathname === "/api/planner" && request.method === "GET") {
    const dateKey = url.searchParams.get("dateKey");
    const page = Number(url.searchParams.get("page") ?? 1);
    const limit = Number(url.searchParams.get("limit") ?? 50);
    const matches = serverTasks
      .filter((item) => item.dateKey === dateKey)
      .sort((left, right) => left.startTime.localeCompare(right.startTime));
    const data = matches.slice((page - 1) * limit, page * limit);
    return response({ success: true, data, pagination: { page, limit, total: matches.length } });
  }

  if (url.pathname === "/api/planner" && request.method === "POST") {
    const body = JSON.parse(String(request.body)) as Omit<PlannerTaskResponse, "_id">;
    const created = { ...body, _id: `task-${nextId++}` };
    serverTasks.push(created);
    return response({ success: true, data: created }, 201);
  }

  const id = decodeURIComponent(url.pathname.slice("/api/planner/".length));
  const index = serverTasks.findIndex((item) => item._id === id);
  if (index < 0) return response({ success: false, message: "Planner task not found" }, 404);

  if (request.method === "PATCH") {
    const body = JSON.parse(String(request.body)) as Partial<PlannerTaskResponse>;
    if (body.isFocus) {
      for (const item of serverTasks) {
        if (item.dateKey === serverTasks[index].dateKey) item.isFocus = false;
      }
    }
    Object.assign(serverTasks[index], body);
    return response({ success: true, data: serverTasks[index] });
  }

  if (request.method === "DELETE") {
    serverTasks.splice(index, 1);
    return response({ success: true, data: { id } });
  }

  return response({ success: false, message: "Not found" }, 404);
});

describe("PlannerPage", () => {
  beforeEach(() => {
    serverTasks.length = 0;
    requests.length = 0;
    nextId = 1;
    forceUnauthorized = false;
    expireSession.mockClear();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("fetches tasks for the local selected date and refetches after date navigation", async () => {
    const today = localDateKey(new Date());
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = localDateKey(tomorrowDate);
    serverTasks.push(task("Today task", today));

    render(<PlannerPage />);
    expect(await screen.findByText("Today task")).toBeTruthy();
    expect(new URL(requests[0].url).searchParams.get("dateKey")).toBe(today);
    expect(requests[0].init.credentials).toBe("include");

    fireEvent.click(screen.getByRole("button", { name: "Next day" }));
    await waitFor(() => {
      expect(requests.some((item) => new URL(item.url).searchParams.get("dateKey") === tomorrow)).toBe(true);
    });
    await waitFor(() => expect(screen.queryByText("Today task")).toBeNull());
  });

  it("creates, edits, and deletes tasks using authenticated API requests", async () => {
    render(<PlannerPage />);
    await screen.findByText("A little space to start");

    fireEvent.click(screen.getByRole("button", { name: "Add Task" }));
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Planner task" } });
    fireEvent.change(screen.getByLabelText("Description Optional"), { target: { value: "Saved description" } });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(await screen.findByText("Planner task")).toBeTruthy();

    const createRequest = requests.find((item) => item.init.method === "POST");
    expect(createRequest).toBeDefined();
    const createBody = JSON.parse(String(createRequest?.init.body)) as Record<string, unknown>;
    expect(createBody).toMatchObject({
      title: "Planner task",
      description: "Saved description",
      category: "Work",
      priority: "Medium",
      dateKey: localDateKey(new Date()),
      startTime: "09:00",
      endTime: "10:00",
      isCompleted: false,
      isFocus: false,
    });
    expect(createBody).not.toHaveProperty("user");
    expect(createBody).not.toHaveProperty("userId");

    fireEvent.click(screen.getByRole("button", { name: "Edit task: Planner task" }));
    fireEvent.change(screen.getByLabelText("Task title"), { target: { value: "Updated task" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Updated task")).toBeTruthy();
    expect(requests.some((item) => item.init.method === "PATCH" && item.url.includes("/api/planner/task-1"))).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Delete task: Updated task" }));
    await waitFor(() => expect(screen.queryByText("Updated task")).toBeNull());
    expect(requests.some((item) => item.init.method === "DELETE" && item.url.includes("/api/planner/task-1"))).toBe(true);
  });

  it("toggles completion and reloads the persisted server state", async () => {
    serverTasks.push(task("Complete this"));
    const firstRender = render(<PlannerPage />);
    const pendingButton = await screen.findByRole("button", { name: "Mark Complete this completed" });
    fireEvent.click(pendingButton);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Mark Complete this pending" }).getAttribute("aria-pressed")).toBe("true");
    });
    const completionRequest = requests.find((item) => item.init.method === "PATCH");
    expect(JSON.parse(String(completionRequest?.init.body))).toMatchObject({ isCompleted: true });

    firstRender.unmount();
    render(<PlannerPage />);
    expect(await screen.findByRole("button", { name: "Mark Complete this pending" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mark Complete this pending" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("assigns one daily focus task and clears it", async () => {
    serverTasks.push(task("First task"), task("Second task"));
    const { container } = render(<PlannerPage />);
    await screen.findByText("First task");

    fireEvent.click(screen.getByRole("button", { name: "Set as focus: Second task" }));
    await waitFor(() => expect(container.querySelectorAll(".planner-focus-badge")).toHaveLength(1));
    expect(serverTasks.filter((item) => item.isFocus)).toHaveLength(1);
    expect(serverTasks.find((item) => item.title === "Second task")?.isFocus).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Clear focus" }));
    await waitFor(() => expect(container.querySelectorAll(".planner-focus-badge")).toHaveLength(0));
    expect(serverTasks.some((item) => item.isFocus)).toBe(false);
    const focusRequests = requests.filter((item) => item.init.method === "PATCH");
    expect(focusRequests.map((item) => JSON.parse(String(item.init.body)).isFocus)).toEqual([true, false]);
  });

  it("expires the session when task fetching returns 401", async () => {
    forceUnauthorized = true;
    render(<PlannerPage />);
    await waitFor(() => expect(expireSession).toHaveBeenCalledOnce());
    expect(screen.getByText("Your session has expired.")).toBeTruthy();
  });
});
