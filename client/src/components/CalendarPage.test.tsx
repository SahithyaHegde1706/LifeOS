import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CalendarPage from "./CalendarPage";

const { apiRequest, expireSession } = vi.hoisted(() => ({ apiRequest: vi.fn(), expireSession: vi.fn() }));
vi.mock("../api/client", () => ({ ApiError: class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }, apiRequest }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ user: { preferences: { timezone: "Asia/Calcutta" } }, expireSession }) }));

const events = [
  { id: "planner:1", type: "planner", dateKey: "2026-12-02", title: "Plan project", category: "Work", startTime: "09:00", endTime: "10:00", completed: false, relatedId: "1" },
  { id: "habit:2:2026-12-02", type: "habit", dateKey: "2026-12-02", title: "Read", category: "Learning", completed: true, frequency: "Daily", relatedId: "2" },
  { id: "goal:3", type: "goal_deadline", dateKey: "2026-12-02", title: "Finish course", category: "Career", relatedId: "3", milestones: [{ id: "m1", title: "Module one", completed: false }] },
];

describe("CalendarPage", () => {
  afterEach(() => cleanup());
  beforeEach(() => { apiRequest.mockReset(); apiRequest.mockImplementation(async (path: string) => path === "/planner" ? { success: true } : { success: true, data: { events } }); });

  it("loads actual API event shapes, changes views, filters and links events to their module", async () => {
    const { container } = render(<MemoryRouter><CalendarPage /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: "Planner task: Plan project" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Planner task: Plan project" }));
    expect(screen.getByRole("link", { name: /Open Daily Planner/i }).getAttribute("href")).toBe("/planner");
    fireEvent.click(screen.getByRole("button", { name: "Week" }));
    await waitFor(() => expect(container.querySelector(".calendar-grid-week")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Day" }));
    await waitFor(() => expect(container.querySelector(".calendar-grid-day")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Career" } });
    expect(screen.getByRole("button", { name: "Goal deadline: Finish course" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Planner task: Plan project" })).toBeNull();
    expect(apiRequest).toHaveBeenCalledWith(expect.stringContaining("timezone=Asia%2FCalcutta"));
  });

  it("creates a planner record for the selected date using the existing API", async () => {
    render(<MemoryRouter><CalendarPage /></MemoryRouter>);
    await screen.findByRole("button", { name: "Planner task: Plan project" });
    fireEvent.click(screen.getByRole("button", { name: "Add planner task" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Calendar created" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to planner" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/planner", expect.objectContaining({ method: "POST", body: expect.objectContaining({ title: "Calendar created", category: "Personal", startTime: "09:00", endTime: "10:00" }) })));
  });

  it("shows loading and API errors without rendering simulated records", async () => {
    apiRequest.mockRejectedValueOnce(new Error("Calendar unavailable"));
    render(<MemoryRouter><CalendarPage /></MemoryRouter>);
    expect((await screen.findByRole("alert")).textContent).toContain("Calendar unavailable");
    expect(screen.queryByText("Plan project")).toBeNull();
  });
});
