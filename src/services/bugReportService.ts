import type {
  BugReportAttachment,
  BugReportDashboardFilterState,
  BugReportFilterContext,
  BugReportItem,
  BugReportScreenshot,
  DashboardData,
} from "../types/dashboard";

export interface PendingBugReportDraft {
  area: BugReportItem["area"];

  dashboardFilterState?: BugReportDashboardFilterState;

  projectId?: string;
  projectName?: string;

  projectNames?: string[];

  dateRangeLabel?: string;

  filtersSummary?: BugReportFilterContext[];

  screenshotDataUrl: string;

  sectionId: string;
  sectionTitle: string;
}

export type BugReportScreenshotContext = Pick<
  PendingBugReportDraft,
  "dashboardFilterState" | "dateRangeLabel" | "filtersSummary" | "projectId" | "projectName" | "projectNames"
>;

export async function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Unable to read file"));
    reader.readAsDataURL(file);
  });
}

export async function filesToAttachments(files: File[]) {
  const attachments = await Promise.all(
    files.map(async (file, index) => {
      const dataUrl = await fileToDataUrl(file);
      return {
        dataUrl,
        id: `${Date.now()}-${index}-${file.name}`,
        name: file.name,
        type: file.type,
      } satisfies BugReportAttachment;
    }),
  );

  return attachments;
}

function getDraftScreenshotContext(draft: PendingBugReportDraft): BugReportScreenshotContext {
  return {
    dashboardFilterState: draft.dashboardFilterState,
    dateRangeLabel: draft.dateRangeLabel,
    filtersSummary: draft.filtersSummary,
    projectId: draft.projectId,
    projectName: draft.projectName,
    projectNames: draft.projectNames,
  };
}

export function createBugReportScreenshot(
  dataUrl: string,
  number: number,
  context: BugReportScreenshotContext = {},
): BugReportScreenshot {
  return {
    capturedAt: new Date().toISOString(),
    dashboardFilterState: context.dashboardFilterState,
    dataUrl,
    dateRangeLabel: context.dateRangeLabel,
    filtersSummary: context.filtersSummary,
    id: `screenshot-${Date.now()}-${number}`,
    number,
    projectId: context.projectId,
    projectName: context.projectName,
    projectNames: context.projectNames,
  };
}

export function appendBugReport(
  data: DashboardData,
  draft: PendingBugReportDraft,
  message: string,
  attachments: BugReportAttachment[],
  screenshots?: BugReportScreenshot[],
): DashboardData {
  const projectNames = (draft.projectNames ?? []).filter(Boolean);
  const projectName =
    projectNames.length > 1 ? projectNames.join("، ") : draft.projectName;
  const draftScreenshotContext = getDraftScreenshotContext(draft);
  const normalizedScreenshots = screenshots?.length
    ? screenshots.map((screenshot, index) => ({
        ...draftScreenshotContext,
        ...screenshot,
        number: index + 1,
      }))
    : [createBugReportScreenshot(draft.screenshotDataUrl, 1, draftScreenshotContext)];

  const nextReport: BugReportItem = {
    area: draft.area,
    attachments,
    createdAt: new Date().toISOString(),
    dashboardFilterState: draft.dashboardFilterState,
    dateRangeLabel: draft.dateRangeLabel,
    filtersSummary: draft.filtersSummary,
    id: `bug-${Date.now()}`,
    message,
    projectId: draft.projectId,
    projectName,
    projectNames,
    screenshotDataUrl: normalizedScreenshots[0]?.dataUrl ?? draft.screenshotDataUrl,
    screenshots: normalizedScreenshots,
    sectionId: draft.sectionId,
    sectionTitle: draft.sectionTitle,
    status: "new",
  };

  return {
    ...data,
    bugReports: [nextReport, ...(data.bugReports ?? [])],
  };
}
