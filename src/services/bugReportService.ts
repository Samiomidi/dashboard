import type {
  BugReportAttachment,
  BugReportDashboardFilterState,
  BugReportFilterContext,
  BugReportItem,
  BugReportScreenshot,
  DashboardData,
} from "../types/dashboard";
import { OperationCatalog } from "./changeTracking/operationCatalog";
import { trackChange } from "./changeTracking/tracker";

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
> & { routeLabel?: string; routePath?: string };

const REPORTING_ROUTE_SECTIONS: Array<{ path: string; sectionId: string; sectionTitle: string }> = [
  { path: "/reporting/financial", sectionId: "reporting-financial", sectionTitle: "شاخص‌های مالی" },
  { path: "/reporting/budgeting", sectionId: "reporting-budgeting", sectionTitle: "بودجه‌بندی" },
  { path: "/reporting/progress", sectionId: "reporting-progress", sectionTitle: "اطلاعات پیشرفتی پروژه" },
  { path: "/reporting/general", sectionId: "reporting-general", sectionTitle: "اطلاعات کلی پروژه" },
  { path: "/reporting", sectionId: "reporting-general", sectionTitle: "اطلاعات کلی پروژه" },
];

const ADMIN_ROUTE_SECTIONS: Array<{ label: string; path: string; sectionId: string; sectionTitle: string }> = [
  { label: "پنل ادمین / اطلاعات پایه / نوع کارفرما", path: "/admin/base-info/client-types", sectionId: "admin-clientTypes", sectionTitle: "اطلاعات پایه - نوع کارفرما" },
  { label: "پنل ادمین / اطلاعات پایه / کارفرماها", path: "/admin/base-info/clients", sectionId: "admin-clients", sectionTitle: "اطلاعات پایه - کارفرماها" },
  { label: "پنل ادمین / اطلاعات پایه / وضعیت‌های کلان", path: "/admin/base-info/statuses", sectionId: "admin-statuses", sectionTitle: "اطلاعات پایه - وضعیت‌های کلان" },
  { label: "پنل ادمین / اطلاعات پایه / مدیران پروژه", path: "/admin/base-info/managers", sectionId: "admin-managers", sectionTitle: "اطلاعات پایه - مدیران پروژه" },
  { label: "پنل ادمین / اطلاعات پایه / مراکز هزینه", path: "/admin/base-info/cost-centers", sectionId: "admin-costCenters", sectionTitle: "اطلاعات پایه - مراکز هزینه" },
  { label: "پنل ادمین / اطلاعات پایه / پروژه‌ها و تخصیص‌ها", path: "/admin/base-info/projects", sectionId: "admin-projects", sectionTitle: "اطلاعات پایه - پروژه‌ها و تخصیص‌ها" },
  { label: "پنل ادمین / اطلاعات پایه / نوع کارفرما", path: "/admin/base-info", sectionId: "admin-clientTypes", sectionTitle: "اطلاعات پایه - نوع کارفرما" },
  { label: "پنل ادمین / گزارش‌های باگ", path: "/admin/bug-reports", sectionId: "admin-bugReports", sectionTitle: "گزارش‌های باگ" },
  { label: "پنل ادمین / نقش‌ها", path: "/admin/roles", sectionId: "admin-roles", sectionTitle: "نقش‌ها" },
  { label: "پنل ادمین / مدیریت کاربران / کاربران", path: "/admin/users/list", sectionId: "admin-users", sectionTitle: "مدیریت کاربران - کاربران" },
  { label: "پنل ادمین / مدیریت کاربران / دسترسی‌ها", path: "/admin/users/access", sectionId: "admin-users", sectionTitle: "مدیریت کاربران - دسترسی‌ها" },
  { label: "پنل ادمین / مدیریت کاربران / سمت‌ها", path: "/admin/users/titles", sectionId: "admin-users", sectionTitle: "مدیریت کاربران - سمت‌ها" },
  { label: "پنل ادمین / مدیریت کاربران / کاربران", path: "/admin/users", sectionId: "admin-users", sectionTitle: "مدیریت کاربران - کاربران" },
  { label: "پنل ادمین / تنظیمات عمومی", path: "/admin/settings", sectionId: "admin-generalSettings", sectionTitle: "تنظیمات عمومی" },
  { label: "پنل ادمین / امنیت", path: "/admin/security", sectionId: "admin-security", sectionTitle: "امنیت" },
  { label: "پنل ادمین / گزارش‌های باگ", path: "/admin", sectionId: "admin-bugReports", sectionTitle: "گزارش‌های باگ" },
];

const LEGACY_ADMIN_ROUTE_SECTIONS: Array<{ label: string; path: string; sectionId: string; sectionTitle: string }> = [
  { label: "پنل ادمین / اطلاعات پایه / نوع کارفرما", path: "/admin/client-types", sectionId: "admin-clientTypes", sectionTitle: "اطلاعات پایه - نوع کارفرما" },
  { label: "پنل ادمین / اطلاعات پایه / کارفرماها", path: "/admin/clients", sectionId: "admin-clients", sectionTitle: "اطلاعات پایه - کارفرماها" },
  { label: "پنل ادمین / اطلاعات پایه / وضعیت‌های کلان", path: "/admin/statuses", sectionId: "admin-statuses", sectionTitle: "اطلاعات پایه - وضعیت‌های کلان" },
  { label: "پنل ادمین / اطلاعات پایه / مدیران پروژه", path: "/admin/managers", sectionId: "admin-managers", sectionTitle: "اطلاعات پایه - مدیران پروژه" },
  { label: "پنل ادمین / اطلاعات پایه / مراکز هزینه", path: "/admin/cost-centers", sectionId: "admin-costCenters", sectionTitle: "اطلاعات پایه - مراکز هزینه" },
  { label: "پنل ادمین / اطلاعات پایه / پروژه‌ها و تخصیص‌ها", path: "/admin/projects", sectionId: "admin-projects", sectionTitle: "اطلاعات پایه - پروژه‌ها و تخصیص‌ها" },
];

function normalizedRoutePath() {
  if (typeof window === "undefined") return undefined;
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function pathnameOnly() {
  if (typeof window === "undefined") return "";
  return window.location.pathname.replace(/\/+$/, "") || "/";
}

function browserName(userAgent: string) {
  if (/Edg\//.test(userAgent)) return "Microsoft Edge";
  if (/Chrome\//.test(userAgent)) return "Google Chrome";
  if (/Firefox\//.test(userAgent)) return "Mozilla Firefox";
  if (/Safari\//.test(userAgent)) return "Safari";
  return "نامشخص";
}

function deviceModel() {
  if (typeof navigator === "undefined") return "نامشخص";
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean; platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || "نامشخص";
  const type = nav.userAgentData?.mobile || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "موبایل/تبلت" : "دسکتاپ";
  return `${type} - ${platform}`;
}

function currentReporterName() {
  if (typeof sessionStorage === "undefined") return "نامشخص";
  try {
    const user = JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "{}");
    return user.fullName || user.username || "نامشخص";
  } catch {
    return "نامشخص";
  }
}

function captureEnvironment() {
  const userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return {
    browserName: browserName(userAgent),
    deviceModel: deviceModel(),
    ipAddress: "نامشخص",
    reporterName: currentReporterName(),
    userAgent,
  };
}

export function routeContextFromLocation(): Partial<BugReportScreenshotContext> {
  if (typeof window === "undefined") return {};
  const pathname = pathnameOnly();
  const routePath = normalizedRoutePath();
  const adminRoute = [...ADMIN_ROUTE_SECTIONS, ...LEGACY_ADMIN_ROUTE_SECTIONS].find((item) => pathname === item.path);
  if (adminRoute) return { area: "admin", routeLabel: adminRoute.label, routePath, sectionId: adminRoute.sectionId, sectionTitle: adminRoute.sectionTitle };
  const reportingRoute = REPORTING_ROUTE_SECTIONS.find((item) => pathname.startsWith(item.path));
  if (reportingRoute) return { area: "reporting", routeLabel: `پنل گزارش‌دهی / ${reportingRoute.sectionTitle}`, routePath, sectionId: reportingRoute.sectionId, sectionTitle: reportingRoute.sectionTitle };
  if (pathname.startsWith("/dashboard")) return { area: "dashboard", routeLabel: "داشبورد مدیریتی", routePath, sectionId: "dashboard-page", sectionTitle: "داشبورد مدیریتی" };
  if (pathname === "/" || pathname === "/home") return { routeLabel: "خانه", routePath };
  return { routePath };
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
    ...routeContextFromLocation(),
  };
}

export function openBugReportImage(dataUrl: string) {
  try {
    if (!dataUrl.startsWith("data:")) {
      window.open(dataUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const [header, payload = ""] = dataUrl.split(",");
    const mime = header.match(/data:(.*?);base64/)?.[1] || "image/png";
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
    if (opened) window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    else window.location.href = dataUrl;
  } catch {
    window.open(dataUrl, "_blank", "noopener,noreferrer");
  }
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
  const routeContext = routeContextFromLocation();
  const normalizedContext = isReportingScreenshot
    ? { ...context, area: "reporting" as const, dashboardFilterState: undefined, dateRangeLabel: undefined, filtersSummary: undefined, ...readReportingProjectContext(), ...routeContext }
    : resolvedArea === "admin"
      ? { ...context, area: resolvedArea, dashboardFilterState: undefined, dateRangeLabel: undefined, filtersSummary: undefined, projectId: undefined, projectName: undefined, projectNames: undefined, ...routeContext }
      : { ...routeContext, ...context, area: resolvedArea, routeLabel: routeContext.routeLabel, routePath: routeContext.routePath };
  const environment = captureEnvironment();
  return {
    area: normalizedContext.area,
    browserName: environment.browserName,
    capturedAt: new Date().toISOString(),
    dashboardFilterState: normalizedContext.dashboardFilterState,
    dataUrl,
    dateRangeLabel: normalizedContext.dateRangeLabel,
    deviceModel: environment.deviceModel,
    filtersSummary: normalizedContext.filtersSummary,
    id: `screenshot-${Date.now()}-${number}`,
    ipAddress: environment.ipAddress,
    number,
    projectId: normalizedContext.projectId,
    projectName: normalizedContext.projectName,
    projectNames: normalizedContext.projectNames,
    reporterName: environment.reporterName,
    routeLabel: normalizedContext.routeLabel,
    routePath: normalizedContext.routePath,
    sectionId: normalizedContext.sectionId,
    sectionTitle: normalizedContext.sectionTitle,
    userAgent: environment.userAgent,
  };
}

export function appendBugReport(
  data: DashboardData,
  draft: PendingBugReportDraft,
  message: string,
  attachments: BugReportAttachment[],
  screenshots?: BugReportScreenshot[],
  sender?: { id: string; name: string },
  recipient?: { type: "admin" | "user"; userId?: string; userName?: string },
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
        userMessage: message,
      }))
    : [{ ...createBugReportScreenshot(draft.screenshotDataUrl, 1, draftScreenshotContext), userMessage: message }];

  const nextReport: BugReportItem = {
    area: draft.area,
    attachments,
    createdAt: new Date().toISOString(),
    dashboardFilterState: draft.dashboardFilterState,
    dateRangeLabel: draft.dateRangeLabel,
    filtersSummary: draft.filtersSummary,
    id: `bug-${Date.now()}`,
    message,
    messages: sender ? [{
      createdAt: new Date().toISOString(),
      id: `bug-message-${Date.now()}`,
      message,
      seenByUserIds: [sender.id],
      senderUserId: sender.id,
      senderUserName: sender.name,
    }] : undefined,
    projectId: draft.projectId,
    projectName,
    projectNames,
    screenshotDataUrl: normalizedScreenshots[0]?.dataUrl ?? draft.screenshotDataUrl,
    screenshots: normalizedScreenshots,
    sectionId: draft.sectionId,
    sectionTitle: draft.sectionTitle,
    recipientType: recipient?.type ?? "admin",
    recipientUserId: recipient?.userId,
    recipientUserName: recipient?.userName,
    senderUserId: sender?.id,
    senderUserName: sender?.name,
    status: "new",
  };

  const nextData = {
    ...data,
    bugReports: [nextReport, ...(data.bugReports ?? [])],
  };
  return trackChange(nextData, {
    context: { source: "ui" },
    entity: {
      id: nextReport.id,
      label: nextReport.sectionTitle,
      module: "bugReport",
      type: "bugReport",
    },
    metadata: {
      area: nextReport.area,
      projectId: nextReport.projectId,
      screenshotCount: normalizedScreenshots.length,
    },
    nextValue: {
      ...nextReport,
      attachments: nextReport.attachments.map((attachment) => ({ ...attachment, dataUrl: "[omitted]" })),
      screenshotDataUrl: "[omitted]",
      screenshots: nextReport.screenshots?.map((screenshot) => ({ ...screenshot, dataUrl: "[omitted]" })),
    },
    operation: OperationCatalog.BugReport.Create,
    previousValue: undefined,
    source: "ui",
  }).data;
}

function userIsAdmin(data: DashboardData, userId: string) {
  const access = data.accessControl;
  const user = access?.users.find((item) => item.id === userId);
  const role = access?.roles.find((item) => item.id === user?.roleId);
  return Boolean(role?.permissions.includes("adminAll"));
}

export function bugReportsVisibleToUser(data: DashboardData, userId: string) {
  return (data.bugReports ?? []).filter((report) => {
    if ((report.recipientType ?? "admin") === "admin") {
      return report.senderUserId === userId && (report.messages ?? []).some((item) => item.senderUserId !== userId);
    }
    return report.senderUserId === userId || report.recipientUserId === userId;
  });
}

export function adminBugReportsVisibleToUser(data: DashboardData, userId: string) {
  if (!userIsAdmin(data, userId)) return [];
  return (data.bugReports ?? []).filter((report) => (report.recipientType ?? "admin") === "admin");
}

export function bugReportIsUnread(report: BugReportItem, userId: string) {
  return (report.messages ?? []).some((item) =>
    Boolean(item.seenByUserIds) && !item.seenByUserIds?.includes(userId),
  );
}

export function markBugReportRead(data: DashboardData, reportId: string, userId: string): DashboardData {
  const canRead = bugReportsVisibleToUser(data, userId).some((report) => report.id === reportId)
    || adminBugReportsVisibleToUser(data, userId).some((report) => report.id === reportId);
  if (!canRead) return data;
  return {
    ...data,
    bugReports: (data.bugReports ?? []).map((report) => report.id === reportId ? {
      ...report,
      messages: report.messages?.map((item) => ({
        ...item,
        seenByUserIds: [...new Set([...(item.seenByUserIds ?? []), userId])],
      })),
    } : report),
  };
}

export function appendBugReportReply(
  data: DashboardData,
  reportId: string,
  sender: { id: string; name: string },
  message: string,
): DashboardData {
  const canReply = bugReportsVisibleToUser(data, sender.id).some((report) => report.id === reportId)
    || adminBugReportsVisibleToUser(data, sender.id).some((report) => report.id === reportId);
  if (!canReply) return data;
  if (data.bugReports?.find((report) => report.id === reportId)?.status === "resolved") return data;
  const createdAt = new Date().toISOString();
  return {
    ...data,
    bugReports: (data.bugReports ?? []).map((report) => report.id === reportId ? {
      ...report,
      messages: [...(report.messages ?? []), {
        createdAt,
        id: `bug-message-${Date.now()}`,
        message,
        seenByUserIds: [sender.id],
        senderUserId: sender.id,
        senderUserName: sender.name,
      }],
      status: report.status,
    } : report),
  };
}

export function resolveBugReport(data: DashboardData, reportId: string, actor: { id: string; name: string }): DashboardData {
  const report = data.bugReports?.find((item) => item.id === reportId);
  if (!report || report.status === "resolved") return data;
  const isOwner = report.senderUserId === actor.id;
  const isAdminRecipient = (report.recipientType ?? "admin") === "admin"
    && adminBugReportsVisibleToUser(data, actor.id).some((item) => item.id === reportId);
  if (!isOwner && !isAdminRecipient) return data;
  const createdAt = new Date().toISOString();
  return {
    ...data,
    bugReports: (data.bugReports ?? []).map((item) => item.id === reportId ? {
      ...item,
      messages: [...(item.messages ?? []), {
        createdAt,
        id: `bug-message-${Date.now()}`,
        message: `گزارش توسط ${actor.name} بسته و بایگانی شد.`,
        seenByUserIds: [actor.id],
        senderUserId: actor.id,
        senderUserName: actor.name,
      }],
      status: "resolved",
    } : item),
  };
}

export function reopenBugReport(data: DashboardData, reportId: string, actor: { id: string; name: string }): DashboardData {
  const report = adminBugReportsVisibleToUser(data, actor.id).find((item) => item.id === reportId);
  if (!report || report.status !== "resolved") return data;
  const createdAt = new Date().toISOString();
  return {
    ...data,
    bugReports: (data.bugReports ?? []).map((item) => item.id === reportId ? {
      ...item,
      messages: [...(item.messages ?? []), {
        createdAt,
        id: `bug-message-${Date.now()}`,
        message: `گزارش توسط ${actor.name} دوباره باز شد.`,
        seenByUserIds: [actor.id],
        senderUserId: actor.id,
        senderUserName: actor.name,
      }],
      status: "open",
    } : item),
  };
}
