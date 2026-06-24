import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SCurveChart } from "./components/charts/SCurveChart";
import { BugReportModal } from "./components/feedback/BugReportModal";
import { initialDashboardData } from "./data/dashboardData";
import { useDashboardData } from "./hooks/useDashboardData";
import { useDashboardFilters } from "./hooks/useDashboardFilters";
import { type AppMode, useDashboardRouting } from "./hooks/useDashboardRouting";
import { adminChangeSummary } from "./services/dashboardChangeSummary";
import { installAdminUnsavedGuard } from "./services/adminUnsavedGuard";
import {
  deriveProject,
  getClientTypeMap,
  getFilterOptions,
  normalizeAdminData,
  setDraftFilterOptions,
} from "./services/dashboardDataService";
import {
  buildAdminProject,
  downloadAdminExcel,
  downloadSectionExcel,
  downloadTabExcel,
  importAdminExcel,
  importSectionExcel,
  importTabExcel,
} from "./services/dashboardExcelService";
import {
  createInitialFilterSelections,
  getMonthOptions,
  type DateRangeState,
  type FilterSelections,
} from "./services/dashboardFilterService";
import { loadDashboardData } from "./services/dashboardStorage";
import { reviewAdminImport } from "./services/adminImportReviewService";
import {
  appendBugReport,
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
  DashboardData,
  ProjectRecord,
} from "./types/dashboard";

const HomeScreen = lazy(() => import("./screens/HomeScreen"));
const DashboardScreen = lazy(() => import("./screens/DashboardScreen"));
const ReportingScreen = lazy(() => import("./screens/ReportingScreen"));
const AdminScreen = lazy(() => import("./screens/AdminScreen"));
const LoginScreen = lazy(() => import("./screens/LoginScreen"));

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
  reporting: {
    title: "در حال ورود به بخش گزارش‌دهی",
    description: "فرم‌های ثبت اطلاعات و گزارش‌های پروژه در حال آماده‌سازی است.",
  },
};

const tabNames = {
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

type BugReturnTarget = { bugReportId: string; screenshotId?: string };
type ScreenshotOpenDetail = {
  area?: "dashboard" | "reporting" | "admin";
  dashboardFilterState?: BugReportDashboardFilterState;
  projectId?: string;
  projectName?: string;
  projectNames?: string[];
  returnBugReportId?: string;
  returnScreenshotId?: string;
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

function openReportingTab(sectionId?: string) {
  const tab = sectionId?.includes("financial")
    ? "financial"
    : sectionId?.includes("progress")
      ? "progress"
      : "general";
  const label = tabNames[tab];
  window.history.replaceState({}, "", reportingTabRoutes[tab]);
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
  return sessionStorage.getItem("dashboard-authenticated") === "1" && Boolean(sessionStorage.getItem("dashboard-current-user"));
}

function userFullName(user?: Partial<AccessUser> | null) {
  if (!user) return "";
  return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.username || "";
}

function readCurrentUser(): AccessUser | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "null");
  } catch {
    return null;
  }
}

function roleForUser(data: DashboardData, user?: AccessUser | null) {
  return data.accessControl?.roles.find((role) => role.id === user?.roleId);
}

function userHasPermission(data: DashboardData, user: AccessUser | null, permission: string) {
  const role = roleForUser(data, user);
  return Boolean(role?.permissions.includes("adminAll") || role?.permissions.includes(permission));
}

function currentUserCanOpenAdmin(data: DashboardData, user: AccessUser | null) {
  return userHasPermission(data, user, "manageUsers");
}

function projectIdsForUser(data: DashboardData, user: AccessUser | null) {
  if (!user) return new Set<string>();
  if (userHasPermission(data, user, "adminAll") || userHasPermission(data, user, "manageUsers")) {
    return new Set(data.projects.map((project) => project.id));
  }
  const users = data.accessControl?.users ?? [];
  const ownIds = user.projectIds ?? [];
  const subordinateIds = users
    .filter((item) => item.managerId === user.id)
    .flatMap((item) => item.projectIds ?? []);
  const ownerIds = (data.accessControl?.dataOwners ?? [])
    .filter((owner) => owner.userId === user.id || owner.approverUserId === user.id)
    .map((owner) => owner.projectId);
  return new Set([...ownIds, ...subordinateIds, ...ownerIds]);
}

function editableProjectIdsForUser(data: DashboardData, user: AccessUser | null) {
  if (!user) return new Set<string>();
  if (currentUserCanOpenAdmin(data, user)) {
    return new Set(data.projects.map((project) => project.id));
  }
  if (user.roleId === "dataContributor" || user.title === "مدیر پروژه") {
    const managedProjectIds = data.projects
      .filter((project) => project.managerUserId === user.id)
      .map((project) => project.id);
    if (managedProjectIds.length) return new Set(managedProjectIds);
  }
  return new Set(user.projectIds ?? []);
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    getInitialAuthenticationState,
  );
  const [currentUser, setCurrentUser] = useState<AccessUser | null>(readCurrentUser);
  const [isDark, setIsDark] = useState(
    () =>
      (loadStoredTheme() ?? INITIAL_DASHBOARD_DATA.preferences?.theme) ===
      "dark",
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);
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
    pendingDraft,
    persistData,
    saveProject,
    selectedProjectId,
    setPendingDraft,
    setSelectedProjectId,
  } = useDashboardData({
    initialData: INITIAL_DASHBOARD_DATA,
    onRemoteDataLoaded: handleRemoteDataLoaded,
  });
  const allowedProjectIds = useMemo(
    () => projectIdsForUser(dashboardData, currentUser),
    [dashboardData, currentUser],
  );
  const editableProjectIds = useMemo(
    () => editableProjectIdsForUser(dashboardData, currentUser),
    [dashboardData, currentUser],
  );
  const scopedDashboardData = useMemo(() => {
    if (!currentUser) return dashboardData;
    if (currentUserCanOpenAdmin(dashboardData, currentUser)) return dashboardData;
    const projects = dashboardData.projects.filter((project) => allowedProjectIds.has(project.id));
    return { ...dashboardData, projects: projects.length ? projects : [] };
  }, [allowedProjectIds, currentUser, dashboardData]);
  const scopedReportingData = useMemo(() => {
    if (!currentUser) return dashboardData;
    if (currentUserCanOpenAdmin(dashboardData, currentUser)) return dashboardData;
    return {
      ...dashboardData,
      projects: dashboardData.projects.filter((project) => editableProjectIds.has(project.id)),
    };
  }, [currentUser, dashboardData, editableProjectIds]);
  const { isRouteLoading, mode, navigate, routeLoaderMode } =
    useDashboardRouting();
  useEffect(() => {
    if (mode === "admin") installAdminUnsavedGuard();
  }, [mode]);
  useEffect(() => {
    if (!isAuthenticated) return;
    if (mode === "admin" && !currentUserCanOpenAdmin(dashboardData, currentUser)) navigate("home");
    if (
      mode === "dashboard" &&
      !userHasPermission(dashboardData, currentUser, "viewDashboard") &&
      !userHasPermission(dashboardData, currentUser, "viewPublished")
    ) navigate("home");
    if (
      mode === "reporting" &&
      !userHasPermission(dashboardData, currentUser, "createDraft") &&
      !userHasPermission(dashboardData, currentUser, "submitData")
    ) navigate("home");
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

  useEffect(() => {
    if (!isAuthenticated) return;
    const storedDraft = readStoredReportingDraft();
    if (!storedDraft || mode === "reporting") return;
    if (!scopedDashboardData.projects.some((project) => project.id === storedDraft.project.id)) {
      clearStoredReportingDraft();
      return;
    }
    window.history.replaceState(
      {},
      "",
      getReportingPathForTab(storedDraft.projectTab),
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, [isAuthenticated, mode, scopedDashboardData.projects]);

  useEffect(() => {
    sessionStorage.setItem(
      "bugReportReturnActive",
      bugReturnTarget ? "1" : "0",
    );
    if (bugReturnTarget?.bugReportId) {
      sessionStorage.setItem("bugReportReturnReportId", bugReturnTarget.bugReportId);
    } else {
      sessionStorage.removeItem("bugReportReturnReportId");
    }
    window.dispatchEvent(
      new CustomEvent("bugreport:return-state", {
        detail: { active: Boolean(bugReturnTarget) },
      }),
    );
  }, [bugReturnTarget, mode]);

  useEffect(() => {
    function logout() {
      sessionStorage.removeItem("dashboard-authenticated");
      sessionStorage.removeItem("dashboard-current-user");
      clearStoredReportingDraft();
      window.history.replaceState({}, "", "/");
      setCurrentUser(null);
      setPendingDraft(null);
      setFilterSelections(createInitialFilterSelections(INITIAL_DASHBOARD_DATA));
      setDateRange(DEFAULT_DATE_RANGE);
      setIsAuthenticated(false);
    }
    window.addEventListener("dashboard:logout", logout);
    return () => window.removeEventListener("dashboard:logout", logout);
  }, []);

  useEffect(() => {
    function tabLabelFromPath(pathname: string) {
      const adminEntry = Object.entries(adminTabRoutes).find(
        ([, path]) => path === pathname,
      );
      if (adminEntry) return adminEntry[0];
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
      openReportingTab(detail.sectionId);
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
      navigate("admin");
      openBugReportTab();
      window.setTimeout(() => {
        const selector = target?.screenshotId
          ? `[data-bug-screenshot-id="${target.screenshotId}"]`
          : target?.bugReportId
            ? `[data-bug-report-id="${target.bugReportId}"]`
            : "";
        if (!selector) return;
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return;
        const report = element.closest<HTMLElement>("[data-bug-report-id]") ?? element;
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
  }, [bugReturnTarget, scopedDashboardData.projects, navigate, setSelectedProjectId]);

  function handleToggleTheme() {
    const nextIsDark = !isDark;
    saveStoredTheme(nextIsDark ? "dark" : "light");
    setIsDark(nextIsDark);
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
    if (!currentUserCanOpenAdmin(dashboardData, currentUser) && !editableProjectIds.has(nextProject.id)) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    const calculated = saveProject(nextProject);
    setPendingDraft(calculated);
    focusDashboardOnProject(calculated);
    navigate("dashboard");
  }

  function handleFinalSubmit(nextProject) {
    if (!currentUserCanOpenAdmin(dashboardData, currentUser) && !editableProjectIds.has(nextProject.id)) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    const calculated = saveProject(nextProject);
    setPendingDraft(null);
    focusDashboardOnProject(calculated);
    navigate("dashboard");
  }

  function handleSaveProject(nextProject) {
    if (!currentUserCanOpenAdmin(dashboardData, currentUser) && !editableProjectIds.has(nextProject.id)) {
      throw new Error("شما مجاز به انجام این تغییر نیستید.");
    }
    const calculated = saveProject(nextProject);
    setPendingDraft(null);
    return calculated;
  }

  async function handleSubmitBugReport(payload: {
    attachments: BugReportAttachment[];
    message: string;
    screenshots: BugReportScreenshot[];
  }) {
    if (!pendingBugReport) return;
    const nextData = appendBugReport(
      dashboardData,
      pendingBugReport,
      payload.message,
      payload.attachments,
      payload.screenshots,
    );
    persistData(nextData);
    setPendingBugReport(null);
  }

  function handleLogin(user: AccessUser) {
    const userProjectIds = editableProjectIdsForUser(dashboardData, user);
    const isAdminUser = currentUserCanOpenAdmin(dashboardData, user);
    const allowedProjects = isAdminUser
      ? dashboardData.projects
      : dashboardData.projects.filter((project) => userProjectIds.has(project.id));
    const storedDraft = readStoredReportingDraft();
    const usableDraft = storedDraft && allowedProjects.some((project) => project.id === storedDraft.project.id)
      ? storedDraft
      : null;
    if (!usableDraft) clearStoredReportingDraft();
    const nextPath = usableDraft
      ? getReportingPathForTab(usableDraft.projectTab)
      : "/home";
    sessionStorage.setItem("dashboard-authenticated", "1");
    sessionStorage.setItem(
      "dashboard-current-user",
      JSON.stringify({ ...user, fullName: user.username === "admin" ? "ادمین" : userFullName(user) }),
    );
    setCurrentUser(user);
    setPendingDraft(null);
    setDateRange(DEFAULT_DATE_RANGE);
    setSelectedProjectId(allowedProjects[0]?.id ?? dashboardData.projects[0]?.id ?? "");
    setFilterSelections({
      ...createInitialFilterSelections(dashboardData),
      projects: allowedProjects.map((project) => project.name),
    });
    window.history.replaceState({}, "", nextPath);
    setIsAuthenticated(true);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={null}>
        <LoginScreen onLogin={handleLogin} users={dashboardData.accessControl?.users ?? []} />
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
        {mode === "dashboard" && (
          <DashboardScreen
            SCurveChartComponent={SCurveChart}
            dateRange={dateRange}
            dropdowns={filterDropdowns}
            filteredProjects={filteredProjects}
            isDark={isDark}
            isSidebarCollapsed={isSidebarCollapsed}
            onBackHome={() => navigate("home")}
            onConfirmDraft={() => setPendingDraft(null)}
            onDateRangeChange={setDateRange}
            onOpenBugReport={setPendingBugReport}
            onReturnToReporting={() => navigate("reporting")}
            onSelectionsChange={setFilterSelections}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onToggleTheme={handleToggleTheme}
            optionUniverse={baseDropdowns}
            monthOptions={getMonthOptions(scopedDashboardData.filters)}
            pendingDraft={pendingDraft}
            selectedProject={focusedProject}
            selections={sanitizedSelections}
          />
        )}
        {mode === "reporting" && (
          <ReportingScreen
            clone={clone}
            data={scopedReportingData}
            deriveProject={deriveProject}
            downloadTabExcel={downloadTabExcel}
            getFilterOptions={getFilterOptions}
            importTabExcel={importTabExcel}
            isDark={isDark}
            isSidebarCollapsed={isSidebarCollapsed}
            onBackHome={() => navigate("home")}
            onFinalSubmit={handleFinalSubmit}
            onOpenBugReport={setPendingBugReport}
            onSaveProject={handleSaveProject}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onTemporaryPreview={handleTemporaryPreview}
            onToggleTheme={handleToggleTheme}
            selectedProjectId={selectedProjectId}
            tabNames={tabNames}
          />
        )}
        {mode === "admin" && (
          <AdminScreen
            data={dashboardData}
            isDark={isDark}
            isSidebarCollapsed={isSidebarCollapsed}
            onBackHome={() => navigate("home")}
            onDataChange={(nextData) => {
              persistData({
                ...nextData,
                preferences: {
                  ...(nextData.preferences ?? {}),
                  theme: isDark ? "dark" : "light",
                },
              });
            }}
            onOpenBugReport={setPendingBugReport}
            onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
            onToggleTheme={handleToggleTheme}
            tools={{
              adminChangeSummary,
              buildAdminProject,
              clone,
              downloadAdminExcel,
              downloadSectionExcel,
              getClientTypeMap,
              getFilterOptions,
              importAdminExcel,
              importSectionExcel,
              initialDashboardData,
              matchesSearch,
              normalizeAdminData,
              reviewAdminImport,
              setDraftFilterOptions,
            }}
          />
        )}
      </Suspense>
      {isRouteLoading ? <RouteLoader mode={routeLoaderMode} /> : null}
      <BugReportModal
        currentScreenshotContext={currentBugReportScreenshotContext}
        draft={pendingBugReport}
        isOpen={Boolean(pendingBugReport)}
        onClose={() => setPendingBugReport(null)}
        onSubmit={handleSubmitBugReport}
      />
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
