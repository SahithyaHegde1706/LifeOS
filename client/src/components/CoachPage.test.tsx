import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";

const { apiRequest, expireSession, testToday } = vi.hoisted(() => ({ apiRequest: vi.fn(), expireSession: vi.fn(), testToday: "2026-12-02" }));

vi.mock("../api/client", () => ({
  ApiError: class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); this.name = "ApiError"; } },
  apiRequest,
}));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ expireSession }) }));
vi.mock("../analytics/analyticsData", () => ({ localDateKey: () => testToday }));

import CoachPage from "./CoachPage";

function envelope(data: unknown) { return { success: true, data }; }
function summary() {
  return {
    overview: "You recorded 45 minutes today and have one task left.",
    priorities: ["Finish the planner task before starting another."],
    recommendations: [{ title: "Keep the next step small", category: "Productivity", reasoning: "One task remains on today's plan.", action: "Set aside 20 minutes for it." }],
    snapshot: { completedTasks: 1, pendingTasks: 1, completedHabitsToday: 1, scheduledHabitsToday: 2, activeGoals: 1, goalsDueWithinSevenDays: 1 },
    activity: { recordedTodayCount: 1, recordedTodayMinutes: 45, recordedMinutes: 310, recordedCount: 6, recentEntries: [{ date: testToday, title: "Deep work", category: "Work", minutes: 45 }] },
    habits: [{ title: "Read", consistencyPercent: 70, completedOccurrences: 21, expectedOccurrences: 30, currentStreak: 3, frequency: "Daily", completedToday: true, scheduledToday: true }],
    goals: [{ title: "Finish course", priority: "High", targetDate: "2026-12-05", daysUntilDeadline: 3, progressPercent: 50, milestonesCompleted: 2, milestonesTotal: 4 }],
    todayTasks: [{ title: "Review notes", category: "Learning", priority: "High", startTime: "09:00", endTime: "09:30", isCompleted: false }],
    asOf: testToday,
  };
}

function defaults() {
  apiRequest.mockImplementation((path: string) => {
    if (path.startsWith("/coach/summary")) return Promise.resolve(envelope(summary()));
    if (path === "/coach/conversations") return Promise.resolve(envelope([]));
    return Promise.reject(new Error("Unexpected request"));
  });
}

describe("CoachPage", () => {
  beforeEach(() => { apiRequest.mockReset(); expireSession.mockReset(); });
  afterEach(() => cleanup());

  it("shows loading and then renders only the personalized data returned by the server", async () => {
    let resolveSummary!: (value: unknown) => void;
    apiRequest.mockImplementation((path: string) => path.startsWith("/coach/summary")
      ? new Promise((resolve) => { resolveSummary = resolve; })
      : Promise.resolve(envelope([])));
    render(<CoachPage />);
    expect(screen.getByRole("status").textContent).toContain("Preparing your personalized daily summary");
    resolveSummary(envelope(summary()));
    expect(await screen.findByText("You recorded 45 minutes today and have one task left.")).toBeTruthy();
    expect(screen.getByText("Keep the next step small")).toBeTruthy();
    expect(screen.getByText("Finish course")).toBeTruthy();
    expect(screen.queryByText("Build my portfolio")).toBeNull();
  });

  it("shows an AI-unavailable error and allows the daily summary to retry", async () => {
    apiRequest.mockRejectedValueOnce(new Error("AI coaching is not configured on the server yet."));
    apiRequest.mockImplementation((path: string) => path.startsWith("/coach/summary")
      ? Promise.resolve(envelope(summary()))
      : Promise.resolve(envelope([])));
    render(<CoachPage />);
    expect(await screen.findByText("AI coaching is not configured on the server yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry summary" }));
    expect(await screen.findByText("You recorded 45 minutes today and have one task left.")).toBeTruthy();
  });

  it("sends a user message and displays the persisted AI reply", async () => {
    defaults();
    apiRequest.mockImplementation((path: string, options?: { method?: string; body?: unknown }) => {
      if (path.startsWith("/coach/summary")) return Promise.resolve(envelope(summary()));
      if (path === "/coach/conversations") return Promise.resolve(envelope([]));
      if (path === "/coach/chat") {
        expect(options?.method).toBe("POST");
        expect(options?.body).toEqual({ message: "What should I prioritize today?", today: testToday });
        return Promise.resolve(envelope({
          reply: "Start with Review notes, the pending task in your plan.",
          conversation: { id: "conversation-1", title: "What should I prioritize today?", updatedAt: "2026-12-02T12:00:00.000Z" },
          messages: [
            { role: "user", content: "What should I prioritize today?", createdAt: "2026-12-02T12:00:00.000Z" },
            { role: "assistant", content: "Start with Review notes, the pending task in your plan.", createdAt: "2026-12-02T12:00:01.000Z" },
          ],
        }));
      }
      return Promise.reject(new Error("Unexpected request"));
    });
    render(<CoachPage />);
    await screen.findByText("You recorded 45 minutes today and have one task left.");
    fireEvent.change(screen.getByLabelText("Message the LifeOS Coach"), { target: { value: "What should I prioritize today?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Start with Review notes, the pending task in your plan.")).toBeTruthy();
    expect(screen.getByText("What should I prioritize today?", { selector: ".coach-message-body p" })).toBeTruthy();
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/coach/chat", expect.objectContaining({ method: "POST" })));
  });

  it("loads a saved conversation from the authenticated history list", async () => {
    apiRequest.mockImplementation((path: string) => {
      if (path.startsWith("/coach/summary")) return Promise.resolve(envelope(summary()));
      if (path === "/coach/conversations") return Promise.resolve(envelope([{ id: "conversation-1", title: "Habit planning", updatedAt: "2026-12-02T12:00:00.000Z" }]));
      if (path === "/coach/conversations/conversation-1") return Promise.resolve(envelope({
        id: "conversation-1", title: "Habit planning", updatedAt: "2026-12-02T12:00:00.000Z",
        messages: [{ role: "user", content: "Which habit needs attention?", createdAt: "2026-12-02T11:00:00.000Z" }, { role: "assistant", content: "Read is at 70% consistency in the records shown.", createdAt: "2026-12-02T11:00:01.000Z" }],
      }));
      return Promise.reject(new Error("Unexpected request"));
    });
    render(<CoachPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Habit planning/ }));
    expect(await screen.findByText("Read is at 70% consistency in the records shown.")).toBeTruthy();
    expect(screen.getByText("Which habit needs attention?", { selector: ".coach-message-body p" })).toBeTruthy();
  });

  it("expires the session after a 401 summary response", async () => {
    apiRequest.mockRejectedValue(new ApiError("Your session has expired.", 401));
    render(<CoachPage />);
    await waitFor(() => expect(expireSession).toHaveBeenCalledOnce());
  });
});
