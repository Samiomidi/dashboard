import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData, ProjectRecord } from "../types/dashboard";

export const DASHBOARD_DATA_API = "/api/dashboard-data";
const DASHBOARD_LOCAL_STORAGE_KEY = "dashboard-data-v1";
const DASHBOARD_TEMPORARY_DRAFT_KEY = "dashboard-temporary-draft-v2";
let dashboardWriteQueue: Promise<void> = Promise.resolve();
let dashboardWriteVersion = 0;

function temporaryDraftKey(ownerId: string, projectId: string) {
  return `${DASHBOARD_TEMPORARY_DRAFT_KEY}:${encodeURIComponent(ownerId)}:${encodeURIComponent(projectId)}`;
}

export function loadDashboardData(): DashboardData {
  if (typeof window === "undefined") return initialDashboardData;
  if (import.meta.env.PROD) return initialDashboardData;

  return loadDashboardDataFromBrowser() ?? initialDashboardData;
}

export function loadDashboardDataFromBrowser(): DashboardData | null {
  if (typeof window === "undefined") return null;

  try {
    const stored = window.localStorage.getItem(DASHBOARD_LOCAL_STORAGE_KEY);
    if (!stored) return null;
    return JSON.parse(stored) as DashboardData;
  } catch {
    return null;
  }
}

export function loadTemporaryDashboardDraft(ownerId: string): ProjectRecord | null {
  if (typeof window === "undefined") return null;

  try {
    const prefix = `${DASHBOARD_TEMPORARY_DRAFT_KEY}:${encodeURIComponent(ownerId)}:`;
    const key = Object.keys(window.localStorage).find((item) => item.startsWith(prefix));
    if (!key) return null;
    const stored = window.localStorage.getItem(key);
    return stored ? JSON.parse(stored) as ProjectRecord : null;
  } catch {
    return null;
  }
}

export function writeTemporaryDashboardDraft(ownerId: string, project: ProjectRecord) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(temporaryDraftKey(ownerId, project.id), JSON.stringify(project));
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}

export function clearTemporaryDashboardDraft(ownerId: string, projectId?: string) {
  if (typeof window === "undefined") return;

  try {
    if (projectId) {
      window.localStorage.removeItem(temporaryDraftKey(ownerId, projectId));
      return;
    }
    const prefix = `${DASHBOARD_TEMPORARY_DRAFT_KEY}:${encodeURIComponent(ownerId)}:`;
    Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key));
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
  const payload = JSON.stringify(data);
  dashboardWriteVersion += 1;
  const write = dashboardWriteQueue.catch(() => {}).then(async () => {
    const response = await fetch(DASHBOARD_DATA_API, {
      body: payload,
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });

    if (!response.ok) throw new Error("Unable to write dashboard data");
  });
  dashboardWriteQueue = write;
  return write;
}

export function getDashboardWriteVersion() {
  return dashboardWriteVersion;
}

export function waitForPendingDashboardWrites() {
  return dashboardWriteQueue;
}
