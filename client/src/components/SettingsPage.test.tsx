import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import SettingsPage from "./SettingsPage";

const { apiRequest, updateUser, logout, expireSession } = vi.hoisted(() => ({ apiRequest: vi.fn(), updateUser: vi.fn(), logout: vi.fn(), expireSession: vi.fn() }));
vi.mock("../api/client", () => ({ ApiError: class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }, apiRequest }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ user: { id: "owner", name: "User", email: "user@example.test", createdAt: "2026-01-01T00:00:00Z" }, updateUser, logout, expireSession }) }));

const user = { id: "owner", name: "User", email: "user@example.test", createdAt: "2026-01-01T00:00:00Z", preferences: { timezone: "UTC", notifications: { habits: true, goals: true, planner: true } } };

describe("SettingsPage", () => {
  afterEach(() => cleanup());
  beforeEach(() => { apiRequest.mockReset(); updateUser.mockReset(); logout.mockReset(); apiRequest.mockResolvedValue({ success: true, user }); });

  it("loads and saves profile and persisted timezone and reminder preferences", async () => {
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Updated User" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/settings/profile", expect.objectContaining({ method: "PATCH", body: { name: "Updated User", email: "user@example.test" } })));

    fireEvent.change(screen.getByLabelText("Time zone"), { target: { value: "Asia/Calcutta" } });
    fireEvent.click(screen.getByLabelText("Habit reminders"));
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/settings/preferences", expect.objectContaining({ method: "PATCH", body: { timezone: "Asia/Calcutta", notifications: { habits: false, goals: true, planner: true } } })));
  });

  it("validates password confirmation locally and shows settings load errors", async () => {
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Settings" });
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "current-pass" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "new-password" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect((await screen.findByRole("alert")).textContent).toContain("do not match");
    expect(apiRequest).not.toHaveBeenCalledWith("/settings/password", expect.anything());
  });

  it("surfaces errors when settings cannot be loaded", async () => {
    apiRequest.mockRejectedValueOnce(new Error("Unavailable"));
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    expect((await screen.findByRole("alert")).textContent).toContain("Unavailable");
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});
