import type { ProjectRecord } from "../types/dashboard";

export type ReportingTab = "general" | "progress" | "financial" | "budgeting" | "calendar";

export interface StoredReportingDraft {
  activeMenu: string;
  isGeneralEditing: boolean;
  project: ProjectRecord;
  projectTab: ReportingTab;
  savedAt: string;
}

export const REPORTING_UNSAVED_DRAFT_KEY = "dashboard-reporting-unsaved-draft-v2";

function reportingDraftKey(ownerId: string, projectId: string) {
  return `${REPORTING_UNSAVED_DRAFT_KEY}:${encodeURIComponent(ownerId)}:${encodeURIComponent(projectId)}`;
}

const reportingTabPaths: Record<ReportingTab, string> = {
  budgeting: "/reporting/budgeting",
  calendar: "/reporting/calendar",
  financial: "/reporting/financial",
  general: "/reporting/general",
  progress: "/reporting/progress",
};

export function getReportingPathForTab(tab: ReportingTab) {
  return reportingTabPaths[tab];
}

export function getReportingTabFromPath(pathname = window.location.pathname): ReportingTab {
  if (pathname.includes("/reporting/calendar")) return "calendar";
  if (pathname.includes("/reporting/budgeting")) return "budgeting";
  if (pathname.includes("/reporting/financial")) return "financial";
  if (pathname.includes("/reporting/progress")) return "progress";
  return "general";
}

export function readStoredReportingDraft(ownerId: string): StoredReportingDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const prefix = `${REPORTING_UNSAVED_DRAFT_KEY}:${encodeURIComponent(ownerId)}:`;
    const key = Object.keys(window.localStorage).find((item) => item.startsWith(prefix));
    const stored = key ? window.localStorage.getItem(key) : null;
    if (!stored) return null;
    const parsed = JSON.parse(stored) as StoredReportingDraft;
    if (!parsed?.project?.id || !parsed.projectTab) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredReportingDraft(ownerId: string, draft: Omit<StoredReportingDraft, "savedAt">) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      reportingDraftKey(ownerId, draft.project.id),
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}

export function clearStoredReportingDraft(ownerId: string, projectId?: string) {
  if (typeof window === "undefined") return;

  try {
    if (projectId) {
      window.localStorage.removeItem(reportingDraftKey(ownerId, projectId));
      return;
    }
    const prefix = `${REPORTING_UNSAVED_DRAFT_KEY}:${encodeURIComponent(ownerId)}:`;
    Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}
