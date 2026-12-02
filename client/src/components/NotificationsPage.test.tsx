import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";

const { apiRequest, expireSession } = vi.hoisted(() => ({ apiRequest: vi.fn(), expireSession: vi.fn() }));
vi.mock("../api/client", () => ({
  ApiError: class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); this.name = "ApiError"; } },
  apiRequest,
}));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ expireSession }) }));

import NotificationsPage from "./NotificationsPage";

function envelope(data: unknown) { return { success: true, data }; }
function notification(id: string, isRead = false) {
  return {
    id,
    type: "habit_reminder",
    title: `Habit ${id}`,
    message: "Your reading habit is still incomplete today.",
    relatedEntity: { type: "Habit", id: "habit-1" },
    isRead,
    createdAt: "2026-12-02T12:00:00.000Z",
  };
}

function defaults(items: unknown[] = []) {
  apiRequest.mockImplementation((path: string) => path.startsWith("/notifications?")
    ? Promise.resolve(envelope(items))
    : Promise.resolve(envelope({ markedRead: 1 })));
}

describe("NotificationsPage", () => {
  beforeEach(() => { apiRequest.mockReset(); expireSession.mockReset(); });
  afterEach(() => cleanup());

  it("shows a loading state and then renders returned notifications and timestamps", async () => {
    let resolveList!: (value: unknown) => void;
    apiRequest.mockImplementation((path: string) => path.startsWith("/notifications?")
      ? new Promise((resolve) => { resolveList = resolve; })
      : Promise.resolve(envelope({ count: 1 })));
    render(<NotificationsPage />);
    expect(screen.getByRole("status").textContent).toContain("Loading your notifications");
    resolveList(envelope([notification("read-1")]));
    expect(await screen.findByText("Habit read-1")).toBeTruthy();
    expect(screen.getByRole("time").getAttribute("datetime")).toBe("2026-12-02T12:00:00.000Z");
  });

  it("marks one notification and all remaining notifications as read", async () => {
    defaults([notification("one"), notification("two")]);
    render(<NotificationsPage />);
    await screen.findByText("Habit one");
    fireEvent.click(screen.getByRole("button", { name: "Mark Habit one as read" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/notifications/one/read", { method: "PATCH" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Mark Habit one as read" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/notifications/read-all", { method: "POST" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Mark Habit two as read" })).toBeNull());
  });

  it("shows an empty state when there are no reminders", async () => {
    defaults();
    render(<NotificationsPage />);
    expect(await screen.findByText("You’re all caught up")).toBeTruthy();
    expect(screen.getByText(/Background delivery is not enabled/)).toBeTruthy();
  });

  it("shows a retryable error and expires a session on unauthorized responses", async () => {
    apiRequest.mockRejectedValueOnce(new Error("Notifications are unavailable."));
    defaults();
    render(<NotificationsPage />);
    expect(await screen.findByText("Notifications are unavailable.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("You’re all caught up")).toBeTruthy();

    cleanup();
    apiRequest.mockRejectedValue(new ApiError("Your session has expired.", 401));
    render(<NotificationsPage />);
    await waitFor(() => expect(expireSession).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert").textContent).toContain("Your session has expired.");
  });
});
