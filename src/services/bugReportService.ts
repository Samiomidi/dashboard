import type {
  BugReportAttachment,
  BugReportItem,
  DashboardData,
} from "../types/dashboard";

import type { BugReportFilterContext } from "../types/dashboard";

export interface PendingBugReportDraft {
  area: BugReportItem["area"];

  projectId?: string;
  projectName?: string;

  projectNames?: string[];

  dateRangeLabel?: string;

  filtersSummary?: BugReportFilterContext[];

  screenshotDataUrl: string;

  sectionId: string;
  sectionTitle: string;
}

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

export function appendBugReport(
  data: DashboardData,
  draft: PendingBugReportDraft,
  message: string,
  attachments: BugReportAttachment[],
): DashboardData {
  const nextReport: BugReportItem = {
    area: draft.area,
    attachments,
    createdAt: new Date().toISOString(),
    id: `bug-${Date.now()}`,
    message,
    projectId: draft.projectId,
    projectName: draft.projectName,
    projectNames: draft.projectNames,
    screenshotDataUrl: draft.screenshotDataUrl,
    sectionId: draft.sectionId,
    sectionTitle: draft.sectionTitle,
    status: "new",
  };

  return {
    ...data,
    bugReports: [nextReport, ...(data.bugReports ?? [])],
  };
}
