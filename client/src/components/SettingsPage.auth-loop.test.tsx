import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import SettingsPage from "./SettingsPage";

const authUser = { id: "owner", name: "User", email: "user@example.test", createdAt: "2026-01-01T00:00:00.000Z", preferences: { timezone: "UTC", notifications: { habits: true, goals: true, planner: true } } };
const savedSettings = { success: true, user: authUser };

function response(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

describe("SettingsPage with the real AuthProvider", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("loads settings once after syncing the user into auth context and keeps edits stable", async () => {
    let settingsReads = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/auth/me")) return response({ success: true, user: authUser });
      if (url.endsWith("/api/settings")) { settingsReads += 1; return response(savedSettings); }
      if (url.endsWith("/api/settings/profile")) return response(savedSettings);
      return response({ success: false, message: "Unexpected test request" }, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AuthProvider><MemoryRouter><SettingsPage /></MemoryRouter></AuthProvider>);
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeTruthy();
    await waitFor(() => expect(settingsReads).toBe(1));

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Still editing" } });
    await new Promise((resolve) => window.setTimeout(resolve, 80));

    expect(settingsReads).toBe(1);
    expect(screen.getByLabelText("Name")).toHaveProperty("value", "Still editing");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
