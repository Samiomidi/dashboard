import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData, ProjectRecord } from "../types/dashboard";

export const DASHBOARD_DATA_API = "/api/dashboard-data";
const DASHBOARD_LOCAL_STORAGE_KEY = "dashboard-data-v1";
const DASHBOARD_TEMPORARY_DRAFT_KEY = "dashboard-temporary-draft-v1";

export function loadDashboardData(): DashboardData {
  if (typeof window === "undefined") return initialDashboardData;
  if (import.meta.env.PROD) return initialDashboardData;

  try {
    const stored = window.localStorage.getItem(DASHBOARD_LOCAL_STORAGE_KEY);
    if (!stored) return initialDashboardData;
    return JSON.parse(stored) as DashboardData;
  } catch {
    return initialDashboardData;
  }
}

export function loadTemporaryDashboardDraft(): ProjectRecord | null {
  if (typeof window === "undefined") return null;

  try {
    const stored = window.localStorage.getItem(DASHBOARD_TEMPORARY_DRAFT_KEY);
    if (!stored) return null;
    return JSON.parse(stored) as ProjectRecord;
  } catch {
    return null;
  }
}

export function writeTemporaryDashboardDraft(project: ProjectRecord) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(DASHBOARD_TEMPORARY_DRAFT_KEY, JSON.stringify(project));
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}

export function clearTemporaryDashboardDraft() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(DASHBOARD_TEMPORARY_DRAFT_KEY);
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}

export function writeDashboardDataToBrowser(data: DashboardData) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(DASHBOARD_LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}

export async function writeDashboardData(data: DashboardData) {
  writeDashboardDataToBrowser(data);

  const response = await fetch(DASHBOARD_DATA_API, {
    body: JSON.stringify(data),
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  if (!response.ok) {
    throw new Error("Unable to write dashboard data");
  }
}
