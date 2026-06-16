import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData } from "../types/dashboard";

export const DASHBOARD_DATA_API = "/api/dashboard-data";

export function loadDashboardData(): DashboardData {
  return initialDashboardData;
}

export async function writeDashboardData(data: DashboardData) {
  const response = await fetch(DASHBOARD_DATA_API, {
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  if (!response.ok) {
    throw new Error("Unable to write dashboard data");
  }
}
