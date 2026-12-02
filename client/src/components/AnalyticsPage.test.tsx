import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";

const { apiRequest, expireSession } = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  expireSession: vi.fn(),
}));

vi.mock("../api/client", () => ({
  ApiError: class ApiError extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
      this.name = "ApiError";
    }
  },
  apiRequest,
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ expireSession }),
}));

vi.mock("recharts", () => {
  const Chart = ({ children }: { children?: ReactNode }) => <svg>{children}</svg>;
  const Layer = () => null;
  return {
    Area: Layer,
    AreaChart: Chart,
    CartesianGrid: Layer,
    Cell: Layer,
    Pie: Chart,
    PieChart: Chart,
    ResponsiveContainer: Chart,
    Tooltip: Layer,
    XAxis: Layer,
    YAxis: Layer,
  };
});

import AnalyticsPage from "./AnalyticsPage";

function emptyPage() {
  return { success: true, data: [], pagination: { page: 1, limit: 100, total: 0 } };
}

function renderAnalytics() {
  return render(<AnalyticsPage />);
}

describe("AnalyticsPage", () => {
  beforeEach(() => {
    apiRequest.mockReset();
    expireSession.mockReset();
  });

  afterEach(() => cleanup());

  it("shows loading, data-backed empty states, and no fabricated insights", async () => {
    const resolveRequests: ((value: unknown) => void)[] = [];
    apiRequest.mockImplementation(() => new Promise((resolve) => {
      resolveRequests.push(resolve);
    }));
    renderAnalytics();
    expect(screen.getByRole("status").textContent).toContain("Loading your analytics");
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(4));
    resolveRequests.forEach((resolve) => resolve(emptyPage()));
    await waitFor(() => expect(screen.getByText("No activities recorded in this period.")).toBeTruthy());
    expect(screen.getByText("No active habits to analyze.")).toBeTruthy();
    expect(screen.getByText("No goals to analyze.")).toBeTruthy();
    expect(screen.getByText("More activity history is needed before insights can be shown.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "7D" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "30D" }));
    expect(screen.getByText(/Selected period · last 30 days/)).toBeTruthy();
  });

  it("shows an explicit request error and allows retry", async () => {
    apiRequest.mockRejectedValueOnce(new Error("Service unavailable."));
    apiRequest.mockResolvedValue(emptyPage());
    renderAnalytics();
    expect(await screen.findByText("Something went wrong. Please try again.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByText("No goals to analyze.")).toBeTruthy());
  });

  it("expires the authenticated session after a 401 response", async () => {
    apiRequest.mockRejectedValue(new ApiError("Your session has expired. Please sign in again.", 401));
    renderAnalytics();
    await waitFor(() => expect(expireSession).toHaveBeenCalledOnce());
    expect(await screen.findByText("Your session has expired. Please sign in again.")).toBeTruthy();
  });
});
