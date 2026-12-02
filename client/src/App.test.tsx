import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import App from "./App";

vi.mock("./components/DashboardPage", () => ({ default: () => <div>Dashboard placeholder</div> }));
vi.mock("./components/SimulatorPage", () => ({ default: () => <h2>What-if Simulator</h2> }));
vi.mock("./auth/AuthContext", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({
    user: { id: "507f1f77bcf86cd799439011", name: "Test User", email: "test@example.com", createdAt: "2026-01-01T00:00:00.000Z" },
    status: "authenticated",
    logout: vi.fn(),
    expireSession: vi.fn(),
  }),
  AuthApiError: class extends Error {},
}));

function mockAuthenticatedApi() {
  const response = (body: unknown, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/api/notifications/unread-count")) {
      return response({ success: true, data: { count: 0 } });
    }
    if (/\/api\/(activities|habits|goals|planner)\?/.test(url)) {
      const page = Number(new URL(url).searchParams.get("page") ?? 1);
      return response({
        success: true,
        data: [],
        pagination: { page, limit: 100, total: 0 },
      });
    }
    return response({ success: false, message: "Unexpected test request" }, 404);
  }));
}

describe("application routes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("opens the What-if Simulator from authenticated navigation", async () => {
    mockAuthenticatedApi();
    window.history.replaceState({}, "", "/dashboard");
    render(<App />);

    fireEvent.click(await screen.findByRole("link", { name: /What-if Simulator/i }));

    expect(await screen.findByRole("heading", { name: "What-if Simulator", level: 2 })).toBeTruthy();
    expect(vi.mocked(fetch).mock.calls.every(([input, init]) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      return url.includes("/api/auth/me") || url.includes("/api/notifications/unread-count") || method === "GET";
    })).toBe(true);
  });
});
