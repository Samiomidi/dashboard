import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import LoginScreen from "./screens/LoginScreen";
import { initialDashboardData } from "./data/dashboardData";
import { useDashboardData } from "./hooks/useDashboardData";
import { useDashboardFilters } from "./hooks/useDashboardFilters";
import { type AppMode, useDashboardRouting } from "./hooks/useDashboardRouting";
import { adminChangeSummary } from "./services/dashboardChangeSummary";
import { installAdminUnsavedGuard } from "./services/adminUnsavedGuard";
import { approvalTasksVisibleToUser, approveApprovalTask, markApprovalTasksRead, publishProjectDirectlyAsAdmin, rejectApprovalTask, submitProjectForApproval } from "./services/approvalWorkflowService";
import { OperationCatalog } from "./services/changeTracking/operationCatalog";
import { trackChange, trackProjectChange } from "./services/changeTracking/tracker";
import {
  deriveProject,
  getClientTypeMap,
  getFilterOptions,
  normalizeAdminData,
  setDraftFilterOptions,
} from "./services/dashboardDataService";
import { buildAdminProject } from "./services/excel/excelProjectRows";
import {
  createInitialFilterSelections,
  getMonthOptions,
  type DateRangeState,
  type FilterSelections,
} from "./services/dashboardFilterService";
import { loadDashboardData } from "./services/dashboardStorage";
import {
  appendBugReport,
  appendBugReportReply,
  adminBugReportsVisibleToUser,
  bugReportIsUnread,
  bugReportsVisibleToUser,
  markBugReportRead,
  resolveBugReport,
  reopenBugReport,
  type BugReportScreenshotContext,
  type PendingBugReportDraft,
} from "./services/bugReportService";
import {
  clearStoredReportingDraft,
  getReportingPathForTab,
  readStoredReportingDraft,
} from "./services/reportingDraftStorage";
import { loadStoredTheme, saveStoredTheme } from "./services/themeStorage";
import { clone, matchesSearch } from "./utils/common";
import type {
  BugReportAttachment,
  BugReportDashboardFilterState,
  BugReportFilterContext,
  BugReportScreenshot,
  AccessUser,
  ApprovalTask,
  DashboardData,
  DelegationContext,
  DelegationSource,
  ProjectRecord,
} from "./types/dashboard";

const HomeScreen = lazy(() => import("./screens/HomeScreen"));
const SCurveChart = lazy(() => import("./components/charts/SCurveChart").then((module) => ({ default: module.SCurveChart })));
const BugReportModal = lazy(() => import("./components/feedback/BugReportModal").then((module) => ({ default: module.BugReportModal })));
const DashboardScreen = lazy(() => import("./screens/DashboardScreen"));
const ReportingScreen = lazy(() => import("./screens/ReportingScreen"));
const AdminScreen = lazy(() => import("./screens/AdminScreen"));
const InboxScreen = lazy(() => import("./screens/InboxScreen"));
type DashboardExcelModule = typeof import("./services/dashboardExcelService");
const loadDashboardExcelService = () => import("./services/dashboardExcelService");

const routeLoaderContent: Record<
  AppMode,
  { title: string; description: string }
> = {
  admin: {
    title: "در حال ورود به پنل ادمین",
    description:
      "اطلاعات پایه و ابزارهای مدیریتی سامانه در حال آماده‌سازی است.",
  },
  dashboard: {
    title: "در حال ورود به داشبورد مدیریتی",
    description:
      "نمای تحلیلی پروژه‌ها، نمودارها و شاخص‌های کلیدی در حال بارگذاری است.",
  },
  home: {
    title: "در حال بازگشت به صفحه اصلی",
    description:
      "صفحه اصلی سامانه و مسیرهای دسترسی سریع در حال آماده‌سازی است.",
  },
  inbox: { title: "کارتابل", description: "در حال بارگذاری درخواست‌های تایید" },
  reporting: {
    title: "در حال ورود به بخش گزارش‌دهی",
    description: "فرم‌های ثبت اطلاعات و گزارش‌های پروژه در حال آماده‌سازی است.",
  },
};

const tabNames = {
  budgeting: "بودجه‌بندی",
  calendar: "تقویم پروژه",
  financial: "اطلاعات مالی پروژه",
  general: "اطلاعات کلی پروژه",
  progress: "اطلاعات پیشرفتی پروژه",
};
const adminTabRoutes: Record<string, string> = {
  "گزارش‌های باگ": "/admin/bug-reports",
  "نوع کارفرما": "/admin/base-info/client-types",
  کارفرماها: "/admin/base-info/clients",
  "وضعیت‌های کلان": "/admin/base-info/statuses",
  "مدیران پروژه": "/admin/base-info/managers",
  "مراکز هزینه": "/admin/base-info/cost-centers",
  "پروژه‌ها و تخصیص‌ها": "/admin/base-info/projects",
};
const reportingTabRoutes = {
  budgeting: "/reporting/budgeting",
  calendar: "/reporting/calendar",
  financial: "/reporting/financial",
  general: "/reporting/general",
  progress: "/reporting/progress",
} as const;
const DEFAULT_DATE_RANGE = {
  monthRange: [1, 12] as [number, number],
  yearRange: [1402, 1408] as [number, number],
};
const BUG_REPORT_MIN_YEAR = 1402;
const BUG_REPORT_MAX_YEAR = 1408;
const INITIAL_DASHBOARD_DATA = loadDashboardData();

type BugReturnTarget = { bugReportId: string; destination: "admin" | "inbox"; ownerUserId: string; screenshotId?: string };
type ScreenshotOpenDetail = {
  area?: "dashboard" | "reporting" | "admin";
  dashboardFilterState?: BugReportDashboardFilterState;
  projectId?: string;
  projectName?: string;
  projectNames?: string[];
  returnBugReportId?: string;
  returnScreenshotId?: string;
  returnToInbox?: boolean;
  routePath?: string;
  sectionId?: string;
};

function coerceFilterSelections(
  value: BugReportDashboardFilterState["selections"],
): FilterSelections {
  return {
    projects: [...(value.projects ?? [])],
    status: [...(value.status ?? [])],
    clientType: [...(value.clientType ?? [])],
    client: [...(value.client ?? [])],
    manager: [...(value.manager ?? [])],
    costCenter: [...(value.costCenter ?? [])],
  };
}

function coerceDateRange(
  value: BugReportDashboardFilterState["dateRange"],
): DateRangeState {
  return {
    monthRange: [...value.monthRange] as [number, number],
    yearRange: [...value.yearRange] as [number, number],
  };
}

function cloneFilterSelections(selections: FilterSelections): FilterSelections {
  return {
    projects: [...selections.projects],
    status: [...selections.status],
    clientType: [...selections.clientType],
    client: [...selections.client],
    manager: [...selections.manager],
    costCenter: [...selections.costCenter],
  };
}

function formatBugReportYear(value: number) {
  return value.toLocaleString("fa-IR", { useGrouping: false });
}

function summarizeBugReportSelection(
  filter: { options: string[] },
  selected: string[] = [],
) {
  if (selected.length === filter.options.length) return [];
  if (selected.length === 0) return ["هیچ موردی انتخاب نشده"];
  return selected;
}

function buildCurrentBugReportContext({
  dateRange,
  filteredProjects,
  focusedProjectId,
  monthOptions,
  optionUniverse,
  selections,
}: {
  dateRange: DateRangeState;
  filteredProjects: { id: string; name: string }[];
  focusedProjectId?: string;
  monthOptions: string[];
  optionUniverse: { id: string; label: string; options: string[] }[];
  selections: FilterSelections;
}): BugReportScreenshotContext {
  const filtersSummary: BugReportFilterContext[] = optionUniverse
    .map((filter) => ({
      label: filter.label,
      values: summarizeBugReportSelection(filter, selections[filter.id]),
    }))
    .filter((filter) => filter.values.length > 0);
  const isDateFiltered =
    dateRange.yearRange[0] !== BUG_REPORT_MIN_YEAR ||
    dateRange.yearRange[1] !== BUG_REPORT_MAX_YEAR ||
    dateRange.monthRange[0] !== 1 ||
    dateRange.monthRange[1] !== 12;
  const projectNames = filteredProjects.map((project) => project.name);

  return {
    area: "dashboard",
    dashboardFilterState: {
      dateRange: {
        monthRange: [...dateRange.monthRange] as [number, number],
        yearRange: [...dateRange.yearRange] as [number, number],
      },
      selections: cloneFilterSelections(selections),
    },
    dateRangeLabel: isDateFiltered
      ? `${monthOptions[dateRange.monthRange[0] - 1]} ${formatBugReportYear(dateRange.yearRange[0])} تا ${monthOptions[dateRange.monthRange[1] - 1]} ${formatBugReportYear(dateRange.yearRange[1])}`
      : undefined,
    filtersSummary,
    projectId: filteredProjects.length === 1 ? focusedProjectId : undefined,
    projectName: undefined,
    projectNames,
    sectionId: "dashboard-page",
    sectionTitle: "داشبورد مدیریتی",
  };
}

function getDraftBugReportContext(
  draft: PendingBugReportDraft,
): BugReportScreenshotContext {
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

function smoothScrollPageTop() {
  [180, 520, 980].forEach((delay) =>
    window.setTimeout(
      () => window.scrollTo({ top: 0, behavior: "smooth" }),
      delay,
    ),
  );
}

function openBugReportTab() {
  window.history.replaceState({}, "", "/admin/bug-reports");
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.setTimeout(() => {
    Array.from(document.getElementsByTagName("button"))
      .find((button) => button.textContent?.includes("گزارش‌های باگ"))
      ?.click();
  }, 320);
}

function openReportingTab(sectionId?: string, routePath?: string) {
  const tab =
    routePath?.includes("/reporting/calendar") || sectionId?.includes("calendar")
      ? "calendar"
      : routePath?.includes("/reporting/budgeting") ||
    sectionId?.includes("budgeting")
      ? "budgeting"
      : routePath?.includes("/reporting/financial") ||
    sectionId?.includes("financial")
      ? "financial"
      : routePath?.includes("/reporting/progress") ||
          sectionId?.includes("progress")
        ? "progress"
        : "general";
  const label = tabNames[tab];
  const nextPath = routePath?.startsWith("/reporting")
    ? routePath
    : reportingTabRoutes[tab];
  window.history.replaceState({}, "", nextPath);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.setTimeout(() => {
    Array.from(document.getElementsByTagName("button"))
      .find((button) => button.textContent?.includes(label))
      ?.click();
  }, 520);
  smoothScrollPageTop();
}

function optionsForPreview(
  filters: { id: string; options: string[] }[],
  id: keyof FilterSelections,
) {
  return [...(filters.find((filter) => filter.id === id)?.options ?? [])];
}

function getInitialAuthenticationState() {
  if (typeof window === "undefined") return false;
  return (
    sessionStorage.getItem("dashboard-authenticated") === "1" &&
    Boolean(sessionStorage.getItem("dashboard-current-user"))
  );
}

function userFullName(user?: Partial<AccessUser> | null) {
  if (!user) return "";
  return (
    `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() ||
    user.username ||
    ""
  );
}

function readCurrentUser(): AccessUser | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(
      sessionStorage.getItem("dashboard-current-user") ?? "null",
    );
  } catch {
    return null;
  }
}

function roleForUser(data: DashboardData, user?: AccessUser | null) {
  return data.accessControl?.roles.find((role) => role.id === user?.roleId);
}

function accessUserById(data: DashboardData, user?: AccessUser | null) {
  if (!user) return null;
  return data.accessControl?.users.find((item) => item.id === user.id) ?? user;
}

function representedUsersForUser(data: DashboardData, user: AccessUser | null) {
  const current = accessUserById(data, user);
  if (!current) return [];
  const users = data.accessControl?.users ?? [];
  const represented = users.filter((item) =>
    current.delegateForUserIds?.includes(item.id),
  );
  return [current, ...represented.filter((item) => item.id !== current.id)];
}

function representedDelegationSources(
  data: DashboardData,
  user: AccessUser | null,
): DelegationSource[] {
  return representedUsersForUser(data, user)
    .filter((item) => item.id !== user?.id)
    .map((item) => ({ id: item.id, name: userFullName(item) }));
}

function delegationContextForUser(
  data: DashboardData,
  user: AccessUser | null,
): DelegationContext {
  const representedUsers = representedUsersForUser(data, user);
  const sourceByProjectId: Record<string, DelegationSource[]> = {};
  representedUsers
    .filter((item) => item.id !== user?.id)
    .forEach((representedUser) => {
      const source = {
        id: representedUser.id,
        name: userFullName(representedUser),
      };
      const projectIds = new Set([
        ...(representedUser.projectIds ?? []),
        ...data.projects
          .filter((project) => project.managerUserId === representedUser.id)
          .map((project) => project.id),
        ...(data.accessControl?.users ?? [])
          .filter((item) => item.managerId === representedUser.id)
          .flatMap((item) => item.projectIds ?? []),
        ...(data.accessControl?.dataOwners ?? [])
          .filter(
            (owner) =>
              owner.userId === representedUser.id ||
              owner.approverUserId === representedUser.id,
          )
          .map((owner) => owner.projectId),
      ]);
      projectIds.forEach((projectId) => {
        sourceByProjectId[projectId] = [
          ...(sourceByProjectId[projectId] ?? []),
          source,
        ];
      });
    });
  return {
    sources: representedDelegationSources(data, user),
    sourceByProjectId,
  };
}

function userHasPermission(
  data: DashboardData,
  user: AccessUser | null,
  permission: string,
) {
  return representedUsersForUser(data, user).some((item) => {
    const role = roleForUser(data, item);
    return Boolean(
      role?.permissions.includes("adminAll") ||
      role?.permissions.includes(permission),
    );
  });
}

function currentUserCanOpenAdmin(data: DashboardData, user: AccessUser | null) {
  return userHasPermission(data, user, "manageUsers");
}

function isAdminOrCeo(data: DashboardData, user: AccessUser | null) {
  if (!user) return false;
  const role = roleForUser(data, user);
  return (
    role?.permissions.includes("adminAll") === true ||
    user.roleId === "executiveViewer" ||
    user.title === "مدیرعامل"
  );
}

function projectIdsForUser(data: DashboardData, user: AccessUser | null) {
  if (!user) return new Set<string>();
  if (
    isAdminOrCeo(data, user)
  ) {
    return new Set(data.projects.map((project) => project.id));
  }
  const users = data.accessControl?.users ?? [];
  const representedUsers = representedUsersForUser(data, user);
  const representedUserIds = new Set(representedUsers.map((item) => item.id));
  const ownIds = representedUsers.flatMap((item) => item.projectIds ?? []);
  const subordinateIds = users
    .filter((item) => representedUserIds.has(item.managerId))
    .flatMap((item) => item.projectIds ?? []);
  const ownerIds = (data.accessControl?.dataOwners ?? [])
    .filter(
      (owner) =>
        representedUserIds.has(owner.userId) ||
        representedUserIds.has(owner.approverUserId ?? ""),
    )
    .map((owner) => owner.projectId);
  return new Set([...ownIds, ...subordinateIds, ...ownerIds]);
}

function editableProjectIdsForUser(
  data: DashboardData,
  user: AccessUser | null,
) {
  if (!user) return new Set<string>();
  if (currentUserCanOpenAdmin(data, user)) {
    return new Set(data.projects.map((project) => project.id));
  }
  const representedUsers = representedUsersForUser(data, user);
  const representedUserIds = new Set(representedUsers.map((item) => item.id));
  const hasContributorAccess = representedUsers.some(
    (item) => item.roleId === "dataContributor" || item.title === "مدیر پروژه",
  );
  if (hasContributorAccess) {
    const managedProjectIds = data.projects
      .filter((project) => representedUserIds.has(project.managerUserId ?? ""))
      .map((project) => project.id);
    if (managedProjectIds.length)
      return new Set([
        ...managedProjectIds,
        ...representedUsers.flatMap((item) => item.projectIds ?? []),
      ]);
  }
  return new Set(representedUsers.flatMap((item) => item.projectIds ?? []));
}

function auditValue(value: unknown) {
  if (Array.isArray(value))
    return value.map((item) => auditValue(item)).join("، ");
  if (value && typeof value === "object") return JSON.stringify(value);
  if (value === undefined || value === null || value === "") return "خالی";
  return String(value);
}

function auditFieldLabel(path: string) {
  const scopedPath = path
    .replace(/^projects\.[^.]*\./, "")
    .replace(/^accessControl\.users\.[^.]*\./, "")
    .replace(/^accessControl\.roles\.[^.]*\./, "");

  return scopedPath
    .replace(/^filters\./, "فیلترها / ")
    .replace(/^dashboard\./, "")
    .replace(/dashboard\.projectInfo\.(\d+)\.1/g, "اطلاعات کلی ردیف $1")
    .replace(/projectIds/g, "پروژه‌های تخصیص‌یافته")
    .replace(/delegateForUserIds/g, "جانشینی‌ها")
    .replace(/managerUserId/g, "شناسه مدیر پروژه")
    .replace(/managerId/g, "مدیر بالادست")
    .replace(/roleId/g, "نقش")
    .replace(/status/g, "وضعیت")
    .replace(/title/g, "سمت")
    .replace(/username/g, "یوزرنیم")
    .replace(/firstName/g, "نام")
    .replace(/lastName/g, "نام خانوادگی")
    .replace(/mobile/g, "شماره همراه")
    .replace(/email/g, "ایمیل")
    .replace(/personnelCode/g, "کد پرسنلی")
    .replace(/password/g, "پسورد")
    .replace(/name/g, "نام")
    .replace(/clientType/g, "نوع کارفرما")
    .replace(/client/g, "کارفرما")
    .replace(/manager/g, "مدیر پروژه")
    .replace(/costCenterCode/g, "کد مرکز هزینه")
    .replace(/contractFinancialType/g, "نوع مالی قرارداد")
    .replace(/currencyType/g, "نوع ارز");
}

function shouldSkipAuditPath(path: string) {
  if (path === "accessAudit" || path === "userLoginEvents") return true;
  if (/^projects\.[^.]+\.dashboard\.projectStatus$/.test(path)) return true;
  if (/^projects\.[^.]+\.dashboard\.projectInfo(?:\.|$)/.test(path))
    return true;
  return false;
}

function dedupeAuditChanges(
  changes: NonNullable<DashboardData["accessAudit"]>[number]["changes"],
) {
  const seen = new Set<string>();
  return changes.filter((change) => {
    const key = `${change.field}|${change.previousValue}|${change.nextValue}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function keyedArray(path: string, value: unknown[]) {
  if (
    path === "projects" ||
    path === "accessControl.users" ||
    path === "accessControl.roles"
  ) {
    return Object.fromEntries(
      value.map((item: any, index) => [item?.id ?? index, item]),
    );
  }
  return undefined;
}

function collectAuditChanges(
  previousValue: unknown,
  nextValue: unknown,
  path = "",
): NonNullable<DashboardData["accessAudit"]>[number]["changes"] {
  if (shouldSkipAuditPath(path)) return [];
  if (JSON.stringify(previousValue) === JSON.stringify(nextValue)) return [];
  if (Array.isArray(previousValue) || Array.isArray(nextValue)) {
    const previousArray = Array.isArray(previousValue) ? previousValue : [];
    const nextArray = Array.isArray(nextValue) ? nextValue : [];
    const previousKeyed = keyedArray(path, previousArray);
    const nextKeyed = keyedArray(path, nextArray);
    if (previousKeyed || nextKeyed) {
      const keys = Array.from(
        new Set([
          ...Object.keys(previousKeyed ?? {}),
          ...Object.keys(nextKeyed ?? {}),
        ]),
      );
      return keys.flatMap((key) =>
        collectAuditChanges(
          (previousKeyed ?? {})[key],
          (nextKeyed ?? {})[key],
          `${path}.${key}`,
        ),
      );
    }
    return [
      {
        field: auditFieldLabel(path),
        previousValue: auditValue(previousArray),
        nextValue: auditValue(nextArray),
      },
    ];
  }
  if (
    previousValue &&
    nextValue &&
    typeof previousValue === "object" &&
    typeof nextValue === "object"
  ) {
    const keys = Array.from(
      new Set([
        ...Object.keys(previousValue as Record<string, unknown>),
        ...Object.keys(nextValue as Record<string, unknown>),
      ]),
    );
    return keys.flatMap((key) =>
      collectAuditChanges(
        (previousValue as Record<string, unknown>)[key],
        (nextValue as Record<string, unknown>)[key],
        path ? `${path}.${key}` : key,
      ),
    );
  }
  return [
    {
      field: auditFieldLabel(path),
      previousValue: auditValue(previousValue),
      nextValue: auditValue(nextValue),
    },
  ];
}

function isEditableEntryField(
  element: Element,
): element is
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLTextAreaElement
  | HTMLButtonElement {
  if (!(element instanceof HTMLElement)) return false;
  if (
    element.matches(
      "[disabled], [aria-disabled='true'], [readonly], [tabindex='-1']",
    )
  )
    return false;
  if (
    element.offsetParent === null &&
    getComputedStyle(element).position !== "fixed"
  )
    return false;
  if (element instanceof HTMLInputElement)
    return ![
      "button",
      "checkbox",
      "file",
      "hidden",
      "image",
      "radio",
      "reset",
      "submit",
    ].includes(element.type);
  if (element instanceof HTMLSelectElement) return true;
  if (element instanceof HTMLTextAreaElement) return true;
  return element.dataset.enterNavigation === "field";
}

function isNumericEntryField(element: HTMLElement) {
  if (!(element instanceof HTMLInputElement)) return false;
  const inputMode = element.getAttribute("inputmode");
  return (
    ["decimal", "numeric", "tel"].includes(inputMode ?? "") ||
    element.type === "number"
  );
}

function selectNumericValue(element: HTMLElement) {
  if (!isNumericEntryField(element)) return;
  const value = element.value.trim();
  if (!value) return;
  element.select();
}

function focusNextEntryField(current: HTMLElement) {
  const fields = Array.from(
    document.querySelectorAll<
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement
      | HTMLButtonElement
    >("input, select, textarea, button[data-enter-navigation='field']"),
  ).filter(isEditableEntryField);
  const currentIndex = fields.indexOf(
    current as
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement
      | HTMLButtonElement,
  );
  const nextField = fields[currentIndex + 1];
  if (!nextField) return;
  nextField.focus({ preventScroll: true });
  nextField.scrollIntoView({ block: "nearest", inline: "nearest" });
  window.setTimeout(() => selectNumericValue(nextField), 0);
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    getInitialAuthenticationState,
  );
  const [currentUser, setCurrentUser] = useState<AccessUser | null>(
    readCurrentUser,
  );
  const [approvalPreviewTask, setApprovalPreviewTask] = useState<ApprovalTask | null>(null);
  const draftOwnerId = currentUser?.id || currentUser?.username || "anonymous";
  const [isDark, setIsDark] = useState(
    () =>
      (loadStoredTheme() ?? INITIAL_DASHBOARD_DATA.preferences?.theme) ===
      "dark",
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);
  useEffect(() => {
    if (!isAuthenticated) return;

    function handleEntryFieldKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Enter" ||
        event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing
      )
        return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || !isEditableEntryField(target))
        return;
      if (target instanceof HTMLTextAreaElement) return;

      event.preventDefault();
      focusNextEntryField(target);
    }

    document.addEventListener("keydown", handleEntryFieldKeyDown, true);
    return () =>
      document.removeEventListener("keydown", handleEntryFieldKeyDown, true);
  }, [isAuthenticated]);
  const [pendingBugReport, setPendingBugReport] =
    useState<PendingBugReportDraft | null>(null);
  const [bugReturnTarget, setBugReturnTarget] =
    useState<BugReturnTarget | null>(null);
  const [filterSelections, setFilterSelections] = useState(() =>
    createInitialFilterSelections(INITIAL_DASHBOARD_DATA),
  );
  const [dateRange, setDateRange] = useState(DEFAULT_DATE_RANGE);
  const handleRemoteDataLoaded = useCallback((remoteData: DashboardData) => {
    setIsDark((loadStoredTheme() ?? remoteData.preferences?.theme) === "dark");
  }, []);
  const {
    dashboardData,
    discardDraft,
    finalData,
    pendingDraft,
    persistData,
    saveProject,
    selectedProjectId,
    setPendingDraft,
    setSelectedProjectId,
  } = useDashboardData({
    draftOwnerId,
    initialData: INITIAL_DASHBOARD_DATA,
    onRemoteDataLoaded: handleRemoteDataLoaded,
    trackingActor: currentUser
      ? {
          displayName: userFullName(currentUser),
          id: currentUser.id,
          roleId: currentUser.roleId,
          username: currentUser.username,
        }
      : undefined,
  });
  const isSystemAdminUser = Boolean(currentUser && roleForUser(dashboardData, currentUser)?.permissions.includes("adminAll"));
  const adminBugReportUnreadCount = isSystemAdminUser && currentUser
    ? adminBugReportsVisibleToUser(dashboardData, currentUser.id).filter((report) => bugReportIsUnread(report, currentUser.id)).length
    : 0;
  useEffect(() => {
    const count = currentUser
      ? approvalTasksVisibleToUser(dashboardData, currentUser).filter((task) => {
          const needsAction = task.status === "pending" && task.currentApproverUserId === currentUser.id;
          const hasUnreadUpdate = task.history.some((item) =>
            Boolean(item.seenByUserIds) && !item.seenByUserIds?.includes(currentUser.id),
          );
          return needsAction || hasUnreadUpdate;
        }).length + (isSystemAdminUser ? 0 : bugReportsVisibleToUser(dashboardData, currentUser.id).filter((report) => bugReportIsUnread(report, currentUser.id)).length)
      : 0;
    sessionStorage.setItem("dashboard-inbox-pending-count", String(count));
    window.dispatchEvent(new CustomEvent("dashboard:inbox-count", { detail: { count } }));
    sessionStorage.setItem("dashboard-admin-bug-count", String(adminBugReportUnreadCount));
    sessionStorage.setItem("dashboard-admin-bug-visible", isSystemAdminUser ? "1" : "0");
    window.dispatchEvent(new CustomEvent("dashboard:admin-bug-count", { detail: { count: adminBugReportUnreadCount, visible: isSystemAdminUser } }));
  }, [adminBugReportUnreadCount, currentUser, dashboardData.approvalTasks, dashboardData.bugReports, isSystemAdminUser]);
  useEffect(() => {
    if (!currentUser) return;
    const freshUser = dashboardData.accessControl?.users.find(
      (user) => user.id === currentUser.id,
    );
    if (!freshUser || JSON.stringify(freshUser) === JSON.stringify(currentUser))
      return;
    setCurrentUser(freshUser);
    sessionStorage.setItem("dashboard-current-user", JSON.stringify(freshUser));
  }, [currentUser, dashboardData.accessControl?.users]);
  const allowedProjectIds = useMemo(
    () => projectIdsForUser(dashboardData, currentUser),
    [dashboardData, currentUser],
  );
  const editableProjectIds = useMemo(
    () => editableProjectIdsForUser(dashboardData, currentUser),
    [dashboardData, currentUser],
  );
  const delegationContext = useMemo(
    () => delegationContextForUser(dashboardData, currentUser),
    [dashboardData, currentUser],
  );
  const scopedDashboardData = useMemo(() => {
    if (!currentUser) return dashboardData;
    if (isAdminOrCeo(dashboardData, currentUser))
      return dashboardData;
    const projects = dashboardData.projects.filter((project) =>
      allowedProjectIds.has(project.id),
    );
    return { ...dashboardData, projects: projects.length ? projects : [] };
  }, [allowedProjectIds, currentUser, dashboardData]);
  const scopedReportingData = useMemo(() => {
    if (!currentUser) return dashboardData;
    if (currentUserCanOpenAdmin(dashboardData, currentUser))
      return dashboardData;
    return {
      ...dashboardData,
      projects: dashboardData.projects.filter((project) =>
        editableProjectIds.has(project.id),
      ),
    };
  }, [currentUser, dashboardData, editableProjectIds]);
  const { isRouteLoading, mode, navigate, routeLoaderMode } =
    useDashboardRouting();
  useEffect(() => {
    if (mode === "admin") installAdminUnsavedGuard();
  }, [mode]);
  useEffect(() => {
    if (!isAuthenticated) return;
    if (
      mode === "admin" &&
      !currentUserCanOpenAdmin(dashboardData, currentUser)
    )
      navigate("home");
    if (
      mode === "dashboard" &&
      !userHasPermission(dashboardData, currentUser, "viewDashboard") &&
      !userHasPermission(dashboardData, currentUser, "viewPublished")
    )
      navigate("home");
    if (
      mode === "reporting" &&
      !userHasPermission(dashboardData, currentUser, "createDraft") &&
      !userHasPermission(dashboardData, currentUser, "submitData")
    )
      navigate("home");
  }, [currentUser, dashboardData, isAuthenticated, mode, navigate]);

  const selectedProject =
    scopedDashboardData.projects.find(
      (project) => project.id === selectedProjectId,
    ) ??
    scopedDashboardData.projects[0] ??
    initialDashboardData.projects[0];
  const {
    baseDropdowns,
    filterDropdowns,
    filteredProjects,
    focusedProject,
    sanitizedSelections,
  } = useDashboardFilters({
    dashboardData: scopedDashboardData,
    dateRange,
    filterSelections,
    selectedProject,
    selectedProjectId,
    setFilterSelections,
    setSelectedProjectId,
  });
  const approvalStampApproverName = useMemo(() => {
    if (!isAdminOrCeo(finalData, currentUser)) return undefined;
    const latestTask = [...(finalData.approvalTasks ?? [])]
      .filter(
        (task) =>
          task.projectId === focusedProject.id && task.status === "published",
      )
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
    return [...(latestTask?.history ?? [])]
      .reverse()
      .find((item) => item.action === "approve")?.actorUserName;
  }, [currentUser, finalData, focusedProject.id]);
  const currentBugReportScreenshotContext = useMemo(() => {
    if (!pendingBugReport) return undefined;
    if (mode === "dashboard")
      return buildCurrentBugReportContext({
        dateRange,
        filteredProjects,
        focusedProjectId: focusedProject.id,
        monthOptions: getMonthOptions(scopedDashboardData.filters),
        optionUniverse: baseDropdowns,
        selections: sanitizedSelections,
      });
    return getDraftBugReportContext(pendingBugReport);
  }, [
    baseDropdowns,
    scopedDashboardData.filters,
    dateRange,
    filteredProjects,
    focusedProject.id,
    mode,
    pendingBugReport,
    sanitizedSelections,
  ]);
  const bugReportRecipientUsers = useMemo(() => {
    if (!currentUser || !currentBugReportScreenshotContext) return [];
    const selectedNames = currentBugReportScreenshotContext.projectNames?.length
      ? currentBugReportScreenshotContext.projectNames
      : currentBugReportScreenshotContext.dashboardFilterState?.selections.projects ?? [];
    const selectedIds = dashboardData.projects
      .filter((project) => selectedNames.includes(project.name) || project.id === currentBugReportScreenshotContext.projectId)
      .map((project) => project.id);
    if (!selectedIds.length) return [];
    return (dashboardData.accessControl?.users ?? []).filter((user) => {
      if (user.status !== "active" || user.id === currentUser.id) return false;
      const accessibleIds = projectIdsForUser(dashboardData, user);
      if (!selectedIds.every((projectId) => accessibleIds.has(projectId))) return false;
      const permissions = roleForUser(dashboardData, user)?.permissions ?? [];
      if (permissions.includes("adminAll")) return false;
      if (selectedIds.length === 1) return true;
      return permissions.includes("approveSenior") || permissions.includes("approveCeo");
    });
  }, [currentBugReportScreenshotContext, currentUser, dashboardData]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const storedDraft = readStoredReportingDraft(draftOwnerId);
    if (!storedDraft || mode === "reporting") return;
    if (
      !scopedDashboardData.projects.some(
        (project) => project.id === storedDraft.project.id,
      )
    ) {
      clearStoredReportingDraft(draftOwnerId, storedDraft.project.id);
      return;
    }
    window.history.replaceState(
      {},
      "",
      getReportingPathForTab(storedDraft.projectTab),
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, [draftOwnerId, isAuthenticated, mode, scopedDashboardData.projects]);

  useEffect(() => {
    const ownerId = sessionStorage.getItem("bugReportReturnOwnerId");
    if (ownerId && ownerId !== currentUser?.id) {
      setBugReturnTarget(null);
      sessionStorage.removeItem("bugReportReturnActive");
      sessionStorage.removeItem("bugReportReturnReportId");
      sessionStorage.removeItem("bugReportReturnOwnerId");
      window.dispatchEvent(new CustomEvent("bugreport:return-state", { detail: { active: false } }));
    }
  }, [currentUser?.id]);

  useEffect(() => {
    const returnStateActive = Boolean(bugReturnTarget && currentUser && bugReturnTarget.ownerUserId === currentUser.id);
    sessionStorage.setItem(
      "bugReportReturnActive",
      returnStateActive ? "1" : "0",
    );
    if (returnStateActive && bugReturnTarget?.bugReportId) {
      sessionStorage.setItem(
        "bugReportReturnReportId",
        bugReturnTarget.bugReportId,
      );
      sessionStorage.setItem("bugReportReturnOwnerId", currentUser?.id ?? "");
    } else {
      sessionStorage.removeItem("bugReportReturnReportId");
      sessionStorage.removeItem("bugReportReturnOwnerId");
    }
    window.dispatchEvent(
      new CustomEvent("bugreport:return-state", {
        detail: { active: returnStateActive },
      }),
    );
  }, [bugReturnTarget, currentUser, mode]);

  useEffect(() => {
    function logout() {
      if (currentUser) {
        persistData(trackChange(finalData, {
          actor: {
            displayName: userFullName(currentUser),
            id: currentUser.id,
            roleId: currentUser.roleId,
            username: currentUser.username,
          },
          context: { source: "ui" },
          entity: {
            id: currentUser.id,
            label: userFullName(currentUser),
            module: "auth",
            type: "session",
          },
          metadata: { route: window.location.pathname },
          operation: OperationCatalog.Auth.Logout,
          source: "ui",
        }).data, true);
      }
      sessionStorage.removeItem("dashboard-authenticated");
      sessionStorage.removeItem("dashboard-current-user");
      sessionStorage.removeItem("dashboard-admin-bug-count");
      sessionStorage.removeItem("dashboard-admin-bug-visible");
      window.dispatchEvent(new CustomEvent("dashboard:admin-bug-count", { detail: { count: 0, visible: false } }));
      sessionStorage.removeItem("bugReportReturnActive");
      sessionStorage.removeItem("bugReportReturnReportId");
      sessionStorage.removeItem("bugReportReturnOwnerId");
      setBugReturnTarget(null);
      window.dispatchEvent(new CustomEvent("bugreport:return-state", { detail: { active: false } }));
      window.history.replaceState({}, "", "/");
      setCurrentUser(null);
      setFilterSelections(
        createInitialFilterSelections(INITIAL_DASHBOARD_DATA),
      );
      setDateRange(DEFAULT_DATE_RANGE);
      setIsAuthenticated(false);
    }
    window.addEventListener("dashboard:logout", logout);
    return () => window.removeEventListener("dashboard:logout", logout);
  }, [currentUser, finalData, persistData]);

  useEffect(() => {
    function tabLabelFromPath(pathname: string) {
      const adminEntry = Object.entries(adminTabRoutes).find(
        ([, path]) => path === pathname,
      );
      if (adminEntry) return adminEntry[0];
      if (pathname === reportingTabRoutes.calendar) return tabNames.calendar;
      if (pathname === reportingTabRoutes.budgeting) return tabNames.budgeting;
      if (pathname === reportingTabRoutes.financial) return tabNames.financial;
      if (pathname === reportingTabRoutes.progress) return tabNames.progress;
      if (pathname === reportingTabRoutes.general) return tabNames.general;
      return undefined;
    }
    function activatePathTab() {
      if (mode === "admin" && window.location.pathname === "/admin") {
        window.history.replaceState({}, "", adminTabRoutes["گزارش‌های باگ"]);
      }
      const label = tabLabelFromPath(window.location.pathname);
      if (!label) return;
      [80, 420, 920].forEach((delay) =>
        window.setTimeout(
          () =>
            Array.from(document.getElementsByTagName("button"))
              .find((button) => button.textContent?.trim() === label)
              ?.click(),
          delay,
        ),
      );
    }
    function handleTabClick(event: MouseEvent) {
      const button = (event.target as HTMLElement).closest("button");
      const label = button?.textContent?.trim();
      if (!label) return;
      const adminPath = adminTabRoutes[label];
      const reportingEntry = Object.entries(tabNames).find(
        ([, title]) => title === label,
      ) as [keyof typeof reportingTabRoutes, string] | undefined;
      const nextPath =
        adminPath ??
        (reportingEntry ? reportingTabRoutes[reportingEntry[0]] : undefined);
      if (nextPath && window.location.pathname !== nextPath)
        window.history.pushState({}, "", nextPath);
    }
    document.addEventListener("click", handleTabClick);
    window.addEventListener("popstate", activatePathTab);
    activatePathTab();
    return () => {
      document.removeEventListener("click", handleTabClick);
      window.removeEventListener("popstate", activatePathTab);
    };
  }, [mode]);

  useEffect(() => {
    function rememberReturnTarget(detail?: ScreenshotOpenDetail) {
      if (detail?.returnBugReportId)
        setBugReturnTarget({
          bugReportId: detail.returnBugReportId,
          destination: detail.returnToInbox ? "inbox" : "admin",
          ownerUserId: currentUser?.id ?? "",
          screenshotId: detail.returnScreenshotId,
        });
    }
    function findProject(detail: ScreenshotOpenDetail) {
      const singleProjectName =
        detail.projectNames?.length === 1
          ? detail.projectNames[0]
          : detail.projectName;
      return scopedDashboardData.projects.find(
        (project) =>
          project.id === detail.projectId ||
          project.name === singleProjectName ||
          detail.projectNames?.includes(project.name),
      );
    }
    function openDashboardState(detail: ScreenshotOpenDetail) {
      if (!detail.dashboardFilterState) return;
      const nextSelections = coerceFilterSelections(
        detail.dashboardFilterState.selections,
      );
      const nextDateRange = coerceDateRange(
        detail.dashboardFilterState.dateRange,
      );
      const singleProjectName =
        detail.projectNames?.length === 1
          ? detail.projectNames[0]
          : detail.projectName;
      const matchedProject = scopedDashboardData.projects.find(
        (project) =>
          project.id === detail.projectId ||
          project.name === singleProjectName ||
          nextSelections.projects.includes(project.name),
      );
      setDateRange(nextDateRange);
      setFilterSelections(nextSelections);
      if (matchedProject?.id) setSelectedProjectId(matchedProject.id);
      rememberReturnTarget(detail);
      navigate("dashboard");
      smoothScrollPageTop();
    }
    function openReportingState(detail: ScreenshotOpenDetail) {
      const matchedProject = findProject(detail);
      if (matchedProject?.id) setSelectedProjectId(matchedProject.id);
      rememberReturnTarget(detail);
      navigate("reporting");
      openReportingTab(detail.sectionId, detail.routePath);
    }
    function openScreenshotState(event: Event) {
      const detail = (event as CustomEvent<ScreenshotOpenDetail>).detail;
      if (detail?.area === "reporting") {
        openReportingState(detail);
        return;
      }
      if (detail?.area === "admin") {
        rememberReturnTarget(detail);
        navigate("admin");
        if (detail.routePath?.startsWith("/admin")) {
          window.history.replaceState({}, "", detail.routePath);
          window.dispatchEvent(new PopStateEvent("popstate"));
        } else {
          openBugReportTab();
        }
        smoothScrollPageTop();
        return;
      }
      openDashboardState(detail ?? {});
    }
    function handleReturnToAdmin() {
      const target = bugReturnTarget;
      setBugReturnTarget(null);
      if (target?.destination === "inbox") {
        sessionStorage.setItem("inboxInitialTab", "bugReports");
        sessionStorage.setItem("inboxSelectedBugReportId", target.bugReportId);
        navigate("inbox");
      } else {
        navigate("admin");
        openBugReportTab();
      }
      window.setTimeout(() => {
        const selector = target?.screenshotId
          ? `[data-bug-screenshot-id="${target.screenshotId}"]`
          : target?.bugReportId
            ? `[data-bug-report-id="${target.bugReportId}"]`
            : "";
        if (!selector) return;
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return;
        const report =
          element.closest<HTMLElement>("[data-bug-report-id]") ?? element;
        report.scrollIntoView({ behavior: "smooth", block: "center" });
        report.style.borderColor = "rgb(16 185 129)";
        report.style.boxShadow = "0 0 0 4px rgb(16 185 129 / 0.32)";
        report.style.transition = "border-color 300ms, box-shadow 300ms";
        window.setTimeout(() => {
          report.style.borderColor = "";
          report.style.boxShadow = "";
          report.style.transition = "";
        }, 4500);
      }, 760);
    }
    function handleNavigate(event: Event) {
      const targetMode = (event as CustomEvent<{ mode?: AppMode }>).detail
        ?.mode;
      if (
        targetMode === "dashboard" ||
        targetMode === "reporting" ||
        targetMode === "admin"
      )
        navigate(targetMode);
    }
    window.addEventListener(
      "bugreport:open-screenshot-state",
      openScreenshotState,
    );
    window.addEventListener(
      "dashboard:applyBugReportFilters",
      openScreenshotState,
    );
    window.addEventListener("bugreport:return-to-admin", handleReturnToAdmin);
    window.addEventListener("bugreport:navigate", handleNavigate);
    return () => {
      window.removeEventListener(
        "bugreport:open-screenshot-state",
        openScreenshotState,
      );
      window.removeEventListener(
        "dashboard:applyBugReportFilters",
        openScreenshotState,
      );
      window.removeEventListener(
        "bugreport:return-to-admin",
        handleReturnToAdmin,
      );
      window.removeEventListener("bugreport:navigate", handleNavigate);
    };
  }, [
    bugReturnTarget,
    currentUser?.id,
    scopedDashboardData.projects,
    navigate,
    setSelectedProjectId,
  ]);

  function handleToggleTheme() {
    const nextIsDark = !isDark;
    saveStoredTheme(nextIsDark ? "dark" : "light");
    setIsDark(nextIsDark);
  }

  function appendAccessAudit(
    previousData: DashboardData,
    nextData: DashboardData,
    action: string,
    project?: ProjectRecord,
  ) {
    const sources = project
      ? (delegationContext.sourceByProjectId[project.id] ?? [])
      : [];
    if (!currentUser) return nextData;
    const changes = dedupeAuditChanges(
      collectAuditChanges(previousData, nextData),
    );
    if (!changes.length) return nextData;
    return {
      ...nextData,
      accessAudit: [
        ...(nextData.accessAudit ?? []),
        {
          action,
          actorUserId: currentUser.id,
          actorUserName: userFullName(currentUser),
          changes,
          createdAt: new Date().toISOString(),
          delegatedFromUserIds: sources.map((source) => source.id),
          delegatedFromUserNames: sources.map((source) => source.name),
          id: `audit-${Date.now()}`,
          projectId: project?.id,
          projectName: project?.name,
        },
      ].slice(-200),
    };
  }

  function dataWithProject(data: DashboardData, project: ProjectRecord) {
    return {
      ...data,
      projects: data.projects.map((item) =>
        item.id === project.id ? project : item,
      ),
    };
  }

  function focusDashboardOnProject(project: ProjectRecord) {
    setSelectedProjectId(project.id);
    setDateRange(DEFAULT_DATE_RANGE);
    setFilterSelections({
      projects: [project.name],
      status: optionsForPreview(baseDropdowns, "status"),
      clientType: optionsForPreview(baseDropdowns, "clientType"),
      client: optionsForPreview(baseDropdowns, "client"),
      manager: optionsForPreview(baseDropdowns, "manager"),
      costCenter: optionsForPreview(baseDropdowns, "costCenter"),
    });
  }

  function handleTemporaryPreview(nextProject) {
    if (
      !currentUserCanOpenAdmin(dashboardData, currentUser) &&
      !editableProjectIds.has(nextProject.id)
    ) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    const calculated = saveProject(nextProject, OperationCatalog.Project.Update);
    setPendingDraft(calculated);
    focusDashboardOnProject(calculated);
    navigate("dashboard");
  }

  function handleTemporarySave(nextProject) {
    if (
      !currentUserCanOpenAdmin(dashboardData, currentUser) &&
      !editableProjectIds.has(nextProject.id)
    ) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    return saveProject(nextProject, OperationCatalog.Project.SaveDraft);
  }

  function handleFinalSubmit(nextProject, comment?: string, mode: "approval" | "direct" = "approval") {
    if (
      !currentUserCanOpenAdmin(dashboardData, currentUser) &&
      !editableProjectIds.has(nextProject.id)
    ) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    if (!currentUser) throw new Error("کاربر جاری برای ارسال درخواست تایید مشخص نیست.");
    const calculated = deriveProject(nextProject);
    if (mode === "direct") {
      persistData(publishProjectDirectlyAsAdmin(finalData, calculated, currentUser, comment));
      return;
    }
    const submission = submitProjectForApproval(finalData, calculated, currentUser, comment);
    persistData(submission.data);
  }

  function handleApproveTask(taskId: string, comment?: string) {
    if (!currentUser) throw new Error("کاربر جاری مشخص نیست.");
    persistData(approveApprovalTask(finalData, taskId, currentUser, comment), true);
  }

  function handleRejectTask(taskId: string, comment: string) {
    if (!currentUser) throw new Error("کاربر جاری مشخص نیست.");
    persistData(rejectApprovalTask(finalData, taskId, currentUser, comment), true);
  }

  function handleMarkInboxRead(taskIds: string[]) {
    if (!currentUser || !taskIds.length) return;
    persistData(markApprovalTasksRead(finalData, taskIds, currentUser.id), true);
  }

  function handleMarkBugReportRead(reportId: string) {
    if (!currentUser) return;
    persistData(markBugReportRead(finalData, reportId, currentUser.id), true);
  }

  function handleMarkAdminBugReportsRead(reportId: string) {
    if (!currentUser) return;
    persistData(markBugReportRead(finalData, reportId, currentUser.id), true);
  }

  function handleBugReportReply(reportId: string, message: string) {
    if (!currentUser || !message.trim()) return;
    persistData(appendBugReportReply(finalData, reportId, { id: currentUser.id, name: userFullName(currentUser) }, message.trim()), true);
  }

  function handleResolveBugReport(reportId: string) {
    if (!currentUser) return;
    persistData(resolveBugReport(finalData, reportId, { id: currentUser.id, name: userFullName(currentUser) }), true);
  }

  function handleReopenBugReport(reportId: string) {
    if (!currentUser) return;
    persistData(reopenBugReport(finalData, reportId, { id: currentUser.id, name: userFullName(currentUser) }), true);
  }

  function handleApprovalPreview(task: ApprovalTask) {
    setApprovalPreviewTask(task);
    focusDashboardOnProject(task.proposedProject);
    navigate("dashboard");
  }

  function handleSaveProject(nextProject) {
    if (
      !currentUserCanOpenAdmin(dashboardData, currentUser) &&
      !editableProjectIds.has(nextProject.id)
    ) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    return saveProject(nextProject, OperationCatalog.Project.Update);
  }

  async function handleSubmitBugReport(payload: {
    attachments: BugReportAttachment[];
    message: string;
    recipientId: string;
    screenshots: BugReportScreenshot[];
  }) {
    if (!pendingBugReport) return;
    if (!currentUser) return;
    const recipientUser = dashboardData.accessControl?.users.find((user) => user.id === payload.recipientId);
    if (payload.recipientId !== "admin" && !bugReportRecipientUsers.some((user) => user.id === payload.recipientId)) return;
    const nextData = appendBugReport(
      dashboardData,
      pendingBugReport,
      payload.message,
      payload.attachments,
      payload.screenshots,
      { id: currentUser.id, name: userFullName(currentUser) },
      payload.recipientId === "admin"
        ? { type: "admin", userName: "مدیر سامانه" }
        : { type: "user", userId: recipientUser?.id, userName: recipientUser ? userFullName(recipientUser) : "" },
    );
    persistData(appendAccessAudit(dashboardData, nextData, "bugReportSubmit"));
    setPendingBugReport(null);
  }

  function handleLogin(user: AccessUser) {
    sessionStorage.removeItem("bugReportReturnActive");
    sessionStorage.removeItem("bugReportReturnReportId");
    sessionStorage.removeItem("bugReportReturnOwnerId");
    setBugReturnTarget(null);
    const loginIsSystemAdmin = Boolean(roleForUser(dashboardData, user)?.permissions.includes("adminAll"));
    const loginAdminBugCount = loginIsSystemAdmin
      ? adminBugReportsVisibleToUser(dashboardData, user.id).filter((report) => bugReportIsUnread(report, user.id)).length
      : 0;
    sessionStorage.setItem("dashboard-admin-bug-visible", loginIsSystemAdmin ? "1" : "0");
    sessionStorage.setItem("dashboard-admin-bug-count", String(loginAdminBugCount));
    window.dispatchEvent(new CustomEvent("dashboard:admin-bug-count", { detail: { count: loginAdminBugCount, visible: loginIsSystemAdmin } }));
    const dashboardProjectIds = projectIdsForUser(dashboardData, user);
    const reportingProjectIds = editableProjectIdsForUser(dashboardData, user);
    const isAdminUser = currentUserCanOpenAdmin(dashboardData, user);
    const canOpenDashboard =
      userHasPermission(dashboardData, user, "viewDashboard") ||
      userHasPermission(dashboardData, user, "viewPublished");
    const canOpenReporting =
      userHasPermission(dashboardData, user, "createDraft") ||
      userHasPermission(dashboardData, user, "submitData");
    const allowedProjects = isAdminOrCeo(dashboardData, user)
      ? dashboardData.projects
      : dashboardData.projects.filter((project) =>
          dashboardProjectIds.has(project.id),
        );
    const reportingProjects = isAdminUser
      ? dashboardData.projects
      : dashboardData.projects.filter((project) => reportingProjectIds.has(project.id));
    const loginDraftOwnerId = user.id || user.username;
    const storedDraft = readStoredReportingDraft(loginDraftOwnerId);
    const usableDraft =
      canOpenReporting &&
      storedDraft &&
      reportingProjects.some((project) => project.id === storedDraft.project.id)
        ? storedDraft
        : null;
    if (!usableDraft) clearStoredReportingDraft(loginDraftOwnerId);
    const nextPath = usableDraft
      ? getReportingPathForTab(usableDraft.projectTab)
      : canOpenDashboard && !canOpenReporting && !isAdminUser
        ? "/dashboard"
        : "/home";
    sessionStorage.setItem("dashboard-authenticated", "1");
    sessionStorage.setItem(
      "dashboard-current-user",
      JSON.stringify({
        ...user,
        fullName: user.username === "admin" ? "ادمین" : userFullName(user),
      }),
    );
    setCurrentUser(user);
    setDateRange(DEFAULT_DATE_RANGE);
    setSelectedProjectId("");
    setFilterSelections({
      ...createInitialFilterSelections(dashboardData),
      projects: allowedProjects.map((project) => project.name),
    });
    persistData(trackChange(dashboardData, {
      actor: {
        displayName: userFullName(user),
        id: user.id,
        roleId: user.roleId,
        username: user.username,
      },
      context: { source: "ui" },
      entity: {
        id: user.id,
        label: userFullName(user),
        module: "auth",
        type: "session",
      },
      metadata: { restoredDraftProjectId: usableDraft?.project.id },
      operation: OperationCatalog.Auth.Login,
      source: "ui",
    }).data, true);
    setSelectedProjectId("");
    window.history.replaceState({}, "", nextPath);
    setIsAuthenticated(true);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  function handleFailedLogin(username: string) {
    persistData(trackChange(dashboardData, {
      context: { source: "ui" },
      entity: {
        id: username || "unknown",
        label: username || "unknown",
        module: "auth",
        type: "session",
      },
      metadata: { attemptedUsername: username || undefined },
      operation: OperationCatalog.Auth.FailedLogin,
      source: "ui",
    }).data, true);
  }

  const adminTools = useMemo(
    () => ({
      adminChangeSummary,
      buildAdminProject,
      clone,
      downloadAdminExcel: async (...args: Parameters<DashboardExcelModule["downloadAdminExcel"]>) => {
        const { downloadAdminExcel } = await loadDashboardExcelService();
        await downloadAdminExcel(...args);
        persistData(trackChange(dashboardData, {
          actor: currentUser ? {
            displayName: userFullName(currentUser),
            id: currentUser.id,
            roleId: currentUser.roleId,
            username: currentUser.username,
          } : undefined,
          metadata: { kind: "adminFull" },
          nextValue: { projectCount: args[0].projects.length },
          operation: OperationCatalog.Excel.Export,
          previousValue: undefined,
          source: "export",
        }).data, true);
      },
      downloadSectionExcel: async (...args: Parameters<DashboardExcelModule["downloadSectionExcel"]>) => {
        const { downloadSectionExcel } = await loadDashboardExcelService();
        await downloadSectionExcel(...args);
        persistData(trackChange(dashboardData, {
          actor: currentUser ? {
            displayName: userFullName(currentUser),
            id: currentUser.id,
            roleId: currentUser.roleId,
            username: currentUser.username,
          } : undefined,
          metadata: { kind: "adminSection", section: args[1] },
          nextValue: { section: args[1] },
          operation: OperationCatalog.Excel.Export,
          previousValue: undefined,
          source: "export",
        }).data, true);
      },
      getClientTypeMap,
      getFilterOptions,
      importAdminExcel: async (...args: Parameters<DashboardExcelModule["importAdminExcel"]>) => {
        const { importAdminExcel } = await loadDashboardExcelService();
        const imported = await importAdminExcel(...args);
        persistData(trackChange(dashboardData, {
          actor: currentUser ? {
            displayName: userFullName(currentUser),
            id: currentUser.id,
            roleId: currentUser.roleId,
            username: currentUser.username,
          } : undefined,
          metadata: { kind: "adminFull" },
          nextValue: imported,
          operation: OperationCatalog.Excel.Import,
          previousValue: args[1],
          source: "import",
        }).data, true);
        return imported;
      },
      importSectionExcel: async (...args: Parameters<DashboardExcelModule["importSectionExcel"]>) => {
        const { importSectionExcel } = await loadDashboardExcelService();
        const imported = await importSectionExcel(...args);
        persistData(trackChange(dashboardData, {
          actor: currentUser ? {
            displayName: userFullName(currentUser),
            id: currentUser.id,
            roleId: currentUser.roleId,
            username: currentUser.username,
          } : undefined,
          metadata: { kind: "adminSection", section: args[1] },
          nextValue: imported,
          operation: OperationCatalog.Excel.Import,
          previousValue: args[2],
          source: "import",
        }).data, true);
        return imported;
      },
      initialDashboardData,
      matchesSearch,
      normalizeAdminData,
      setDraftFilterOptions,
    }),
    [currentUser, dashboardData, persistData],
  );

  if (!isAuthenticated) {
    return (
      <Suspense fallback={null}>
        <LoginScreen
          onFailedLogin={handleFailedLogin}
          onLogin={handleLogin}
          users={dashboardData.accessControl?.users ?? []}
        />
      </Suspense>
    );
  }

  return (
    <div
      dir="rtl"
      className={[
        "min-h-screen font-sans text-slate-800 transition-colors duration-300",
        isDark ? "dark bg-[#07111f] text-slate-100" : "bg-slate-100",
      ].join(" ")}
    >
      <Suspense fallback={<RouteLoader mode={routeLoaderMode} />}>
        {mode === "home" && (
          <HomeScreen
            canOpenAdmin={currentUserCanOpenAdmin(dashboardData, currentUser)}
            canOpenDashboard={
              userHasPermission(dashboardData, currentUser, "viewDashboard") ||
              userHasPermission(dashboardData, currentUser, "viewPublished")
            }
            canOpenReporting={
              userHasPermission(dashboardData, currentUser, "createDraft") ||
              userHasPermission(dashboardData, currentUser, "submitData")
            }
            isDark={isDark}
            onOpenAdmin={() => navigate("admin")}
            onOpenDashboard={() => navigate("dashboard")}
            onOpenReporting={() => navigate("reporting")}
            onToggleTheme={handleToggleTheme}
          />
        )}
        {mode === "inbox" && currentUser && (
          <InboxScreen
            currentUser={currentUser}
            data={{ ...finalData, approvalTasks: approvalTasksVisibleToUser(finalData, currentUser) }}
            delegationContext={delegationContext}
            isDark={isDark}
            isSidebarCollapsed={isSidebarCollapsed}
            onApprove={handleApproveTask}
            onBackHome={() => navigate("home")}
            onMarkRead={handleMarkInboxRead}
            onMarkBugReportRead={handleMarkBugReportRead}
            onOpenBugReport={setPendingBugReport}
            onPreview={handleApprovalPreview}
            onReject={handleRejectTask}
            onReplyBugReport={handleBugReportReply}
            onResolveBugReport={handleResolveBugReport}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onToggleTheme={handleToggleTheme}
          />
        )}
        {mode === "dashboard" && (
          <DashboardScreen
            approvalPreview={Boolean(approvalPreviewTask)}
            approvalStampApproverName={approvalStampApproverName}
            SCurveChartComponent={SCurveChart}
            dateRange={dateRange}
            delegationContext={delegationContext}
            dropdowns={filterDropdowns}
            filteredProjects={filteredProjects}
            isDark={isDark}
            isSidebarCollapsed={isSidebarCollapsed}
            onBackHome={() => navigate("home")}
            onConfirmDraft={() => navigate("reporting")}
            onDateRangeChange={setDateRange}
            onOpenBugReport={setPendingBugReport}
            onReturnToReporting={() => navigate("reporting")}
            onReturnToInbox={() => { setApprovalPreviewTask(null); navigate("inbox"); }}
            onSelectionsChange={setFilterSelections}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onToggleTheme={handleToggleTheme}
            optionUniverse={baseDropdowns}
            monthOptions={getMonthOptions(scopedDashboardData.filters)}
            pendingDraft={approvalPreviewTask?.proposedProject ?? pendingDraft}
            selectedProject={focusedProject}
            selections={sanitizedSelections}
          />
        )}
        {mode === "reporting" && (
          <ReportingScreen
            clone={clone}
            data={scopedReportingData}
            draftOwnerId={draftOwnerId}
            finalizedData={finalData}
            delegationContext={delegationContext}
            deriveProject={deriveProject}
            downloadTabExcel={async (...args) => {
              const { downloadTabExcel } = await loadDashboardExcelService();
              await downloadTabExcel(...args);
              persistData(trackProjectChange(dashboardData, {
                actor: currentUser ? {
                  displayName: userFullName(currentUser),
                  id: currentUser.id,
                  roleId: currentUser.roleId,
                  username: currentUser.username,
                } : undefined,
                metadata: { tab: args[1] },
                nextValue: args[0],
                operation: OperationCatalog.Excel.Export,
                previousValue: args[0],
                projectId: args[0].id,
                projectName: args[0].name,
                skipIfNoChanges: false,
                source: "export",
              }).data, true);
            }}
            getFilterOptions={getFilterOptions}
            importTabExcel={async (...args) => {
              const { importTabExcel } = await loadDashboardExcelService();
              const imported = await importTabExcel(...args);
              persistData(trackProjectChange(dashboardData, {
                actor: currentUser ? {
                  displayName: userFullName(currentUser),
                  id: currentUser.id,
                  roleId: currentUser.roleId,
                  username: currentUser.username,
                } : undefined,
                metadata: { tab: args[1] },
                nextValue: imported,
                operation: OperationCatalog.Excel.Import,
                previousValue: args[2],
                projectId: imported.id,
                projectName: imported.name,
                skipIfNoChanges: false,
                source: "import",
              }).data, true);
              return imported;
            }}
            isAdmin={Boolean(currentUser && roleForUser(dashboardData, currentUser)?.permissions.includes("adminAll"))}
            isDark={isDark}
            isSidebarCollapsed={isSidebarCollapsed}
            onBackHome={() => navigate("home")}
            onFinalSubmit={handleFinalSubmit}
            onDiscardDraft={discardDraft}
            onOpenBugReport={setPendingBugReport}
            onSaveProject={handleSaveProject}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onTemporaryPreview={handleTemporaryPreview}
            onTemporarySave={handleTemporarySave}
            onToggleTheme={handleToggleTheme}
            selectedProjectId={selectedProjectId}
            pendingDraft={pendingDraft}
            tabNames={tabNames}
          />
        )}
        {mode === "admin" && (
          <AdminScreen
            adminBugReportUnreadCount={adminBugReportUnreadCount}
            currentUserId={currentUser?.id ?? ""}
            data={dashboardData}
            delegationContext={delegationContext}
            isDark={isDark}
            isSystemAdmin={isSystemAdminUser}
            isSidebarCollapsed={isSidebarCollapsed}
            onBackHome={() => navigate("home")}
            onDataChange={(nextData) => {
              const normalizedNextData: DashboardData = {
                ...nextData,
                preferences: {
                  ...(nextData.preferences ?? {}),
                  theme: isDark ? "dark" : "light",
                },
              };
              persistData(
                appendAccessAudit(
                  dashboardData,
                  trackChange(normalizedNextData, {
                    actor: currentUser ? {
                      displayName: userFullName(currentUser),
                      id: currentUser.id,
                      roleId: currentUser.roleId,
                      username: currentUser.username,
                    } : undefined,
                    metadata: { area: "admin" },
                    nextValue: normalizedNextData,
                    operation: OperationCatalog.Access.UserChange,
                    previousValue: dashboardData,
                    source: "ui",
                  }).data,
                  "adminDataChange",
                ),
              );
            }}
            onMarkAdminBugReportsRead={handleMarkAdminBugReportsRead}
            onCloseBugReport={handleResolveBugReport}
            onOpenBugReport={setPendingBugReport}
            onReplyBugReport={handleBugReportReply}
            onReopenBugReport={handleReopenBugReport}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onToggleTheme={handleToggleTheme}
            tools={adminTools}
          />
        )}
      </Suspense>
      {isRouteLoading ? <RouteLoader mode={routeLoaderMode} /> : null}
      {pendingBugReport ? <Suspense fallback={null}><BugReportModal
        currentScreenshotContext={currentBugReportScreenshotContext}
        currentUser={currentUser}
        draft={pendingBugReport}
        isOpen={Boolean(pendingBugReport)}
        onClose={() => setPendingBugReport(null)}
        onSubmit={handleSubmitBugReport}
        users={bugReportRecipientUsers}
      /></Suspense> : null}
    </div>
  );
}

function RouteLoader({ mode }: { mode: AppMode }) {
  const content = routeLoaderContent[mode];
  return (
    <div className="fixed inset-0 z-[280] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-600/60 bg-[#07111f]/95 p-6 text-center shadow-2xl shadow-black/50">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-cyan-300/70 to-transparent" />
        <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/5 shadow-[0_0_45px_rgba(34,211,238,0.18)]">
          <div className="relative h-24 w-24 animate-[spin_1.4s_linear_infinite] rounded-full border border-cyan-300/30 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 shadow-inner">
            {Array.from({ length: 12 }).map((_, index) => (
              <span
                className="absolute left-1/2 top-1/2 h-2 w-10 origin-left rounded-full bg-gradient-to-r from-cyan-200/90 to-slate-500/20"
                key={index}
                style={{
                  transform: `rotate(${index * 30}deg) translateX(7px)`,
                }}
              />
            ))}
            <div className="absolute inset-7 rounded-full border border-emerald-300/50 bg-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)]" />
          </div>
        </div>
        <div className="mt-5 text-lg font-black text-white">
          {content.title}
        </div>
        <p className="mt-2 text-sm font-bold leading-7 text-slate-400">
          {content.description}
        </p>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-l from-cyan-300 via-emerald-300 to-cyan-300" />
        </div>
      </div>
    </div>
  );
}
