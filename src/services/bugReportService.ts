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
  | "area"
  | "dashboardFilterState"
  | "dateRangeLabel"
  | "filtersSummary"
  | "projectId"
  | "projectName"
  | "projectNames"
  | "sectionId"
  | "sectionTitle"
>;

const REPORTING_ROUTE_SECTIONS: Array<{ path: string; sectionId: string; sectionTitle: string }> = [
  { path: "/reporting/financial", sectionId: "reporting-financial", sectionTitle: "شاخص‌های مالی" },
  { path: "/reporting/progress", sectionId: "reporting-progress", sectionTitle: "اطلاعات پیشرفتی پروژه" },
  { path: "/reporting/general", sectionId: "reporting-general", sectionTitle: "اطلاعات کلی پروژه" },
  { path: "/reporting", sectionId: "reporting-general", sectionTitle: "اطلاعات کلی پروژه" },
];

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
    area: draft.area,
    dashboardFilterState: draft.dashboardFilterState,
    dateRangeLabel: draft.dateRangeLabel,
    filtersSummary: draft.filtersSummary,
    projectId: draft.projectId,
    projectName: draft.projectName,
    projectNames: draft.projectNames,
    sectionId: draft.sectionId,
    sectionTitle: draft.sectionTitle,
  };
}

function currentRouteArea(): BugReportItem["area"] | undefined {
  if (typeof window === "undefined") return undefined;
  if (window.location.pathname.startsWith("/reporting")) return "reporting";
  if (window.location.pathname.startsWith("/admin")) return "admin";
  if (window.location.pathname.startsWith("/dashboard")) return "dashboard";
  return undefined;
}

function readReportingRouteSection() {
  if (typeof window === "undefined") return {};
  const routeSection = REPORTING_ROUTE_SECTIONS.find((item) => window.location.pathname.startsWith(item.path));
  if (routeSection) {
    return {
      sectionId: routeSection.sectionId,
      sectionTitle: routeSection.sectionTitle,
    };
  }
  return {};
}

function readVisibleReportSection() {
  if (typeof document === "undefined") return {};
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-report-area="reporting"][data-report-section-id]'));
  const visible = sections.find((section) => {
    const rect = section.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
  if (!visible?.dataset.reportSectionId) return {};

  const heading = visible.querySelector<HTMLElement>("h1,h2,h3,[data-card-title]");
  return {
    sectionId: visible.dataset.reportSectionId,
    sectionTitle: heading?.textContent?.replace(/\s+/g, " ").trim(),
  };
}

function readReportingProjectContext() {
  if (typeof document === "undefined") return { ...readReportingRouteSection() };
  const buttons = Array.from(document.getElementsByTagName("button"));
  const projectButton = buttons.find((button) => {
    const text = button.textContent?.replace(/\s+/g, " ").trim() ?? "";
    return text.includes(" - ") && !text.includes("خروجی") && !text.includes("ورودی") && !text.includes("بازگشت");
  });
  const rawText = projectButton?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const separatorIndex = rawText.lastIndexOf(" - ");
  const projectName = separatorIndex > 0 ? rawText.slice(0, separatorIndex).trim() : undefined;
  const projectId = separatorIndex > 0 ? rawText.slice(separatorIndex + 3).trim() : undefined;
  const label = [projectName, projectId].filter(Boolean).join(" - ");
  return {
    dashboardFilterState: undefined,
    dateRangeLabel: undefined,
    filtersSummary: label ? [{ label: "پروژه انتخاب‌شده در گزارش‌دهی", values: [label] }] : undefined,
    projectId: projectId || undefined,
    projectName: projectName || undefined,
    projectNames: projectName ? [projectName] : undefined,
    ...readVisibleReportSection(),
    ...readReportingRouteSection(),
  } satisfies BugReportScreenshotContext;
}

export function createBugReportScreenshot(
  dataUrl: string,
  number: number,
  context: BugReportScreenshotContext = {},
): BugReportScreenshot {
  const routeArea = currentRouteArea();
  const resolvedArea = routeArea ?? context.area;
  const isReportingScreenshot = resolvedArea === "reporting" || routeArea === "reporting";
  const normalizedContext = isReportingScreenshot
    ? { ...context, area: "reporting" as const, dashboardFilterState: undefined, ...readReportingProjectContext() }
    : { ...context, area: resolvedArea };
  return {
    area: normalizedContext.area,
    capturedAt: new Date().toISOString(),
    dashboardFilterState: normalizedContext.dashboardFilterState,
    dataUrl,
    dateRangeLabel: normalizedContext.dateRangeLabel,
    filtersSummary: normalizedContext.filtersSummary,
    id: `screenshot-${Date.now()}-${number}`,
    number,
    projectId: normalizedContext.projectId,
    projectName: normalizedContext.projectName,
    projectNames: normalizedContext.projectNames,
    sectionId: normalizedContext.sectionId,
    sectionTitle: normalizedContext.sectionTitle,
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
