import type { ProjectRecord } from "../types/dashboard";

export type ReportingTab = "general" | "progress" | "financial" | "budgeting";

export interface StoredReportingDraft {
  activeMenu: string;
  isGeneralEditing: boolean;
  project: ProjectRecord;
  projectTab: ReportingTab;
  savedAt: string;
}

export const REPORTING_UNSAVED_DRAFT_KEY = "dashboard-reporting-unsaved-draft-v1";

const reportingTabPaths: Record<ReportingTab, string> = {
  budgeting: "/reporting/budgeting",
  financial: "/reporting/financial",
  general: "/reporting/general",
  progress: "/reporting/progress",
};

export function getReportingPathForTab(tab: ReportingTab) {
  return reportingTabPaths[tab];
}

export function getReportingTabFromPath(pathname = window.location.pathname): ReportingTab {
  if (pathname.includes("/reporting/budgeting")) return "budgeting";
  if (pathname.includes("/reporting/financial")) return "financial";
  if (pathname.includes("/reporting/progress")) return "progress";
  return "general";
}

export function readStoredReportingDraft(): StoredReportingDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const stored = window.localStorage.getItem(REPORTING_UNSAVED_DRAFT_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as StoredReportingDraft;
    if (!parsed?.project?.id || !parsed.projectTab) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredReportingDraft(draft: Omit<StoredReportingDraft, "savedAt">) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      REPORTING_UNSAVED_DRAFT_KEY,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}

export function clearStoredReportingDraft() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(REPORTING_UNSAVED_DRAFT_KEY);
  } catch {
    // Browser storage may be unavailable in private mode.
  }
}
