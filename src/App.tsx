import { lazy, Suspense, useCallback, useState } from "react";
import { SCurveChart } from "./components/charts/SCurveChart";
import { BugReportModal } from "./components/feedback/BugReportModal";
import { initialDashboardData } from "./data/dashboardData";
import { useDashboardData } from "./hooks/useDashboardData";
import { useDashboardFilters } from "./hooks/useDashboardFilters";
import { type AppMode, useDashboardRouting } from "./hooks/useDashboardRouting";
import { adminChangeSummary } from "./services/dashboardChangeSummary";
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
} from "./services/dashboardFilterService";
import { loadDashboardData } from "./services/dashboardStorage";
import { reviewAdminImport } from "./services/adminImportReviewService";
import {
  appendBugReport,
  type PendingBugReportDraft,
} from "./services/bugReportService";
import { loadStoredTheme, saveStoredTheme } from "./services/themeStorage";
import { clone, matchesSearch } from "./utils/common";
import type { DashboardData } from "./types/dashboard";

const HomeScreen = lazy(() => import("./screens/HomeScreen"));
const DashboardScreen = lazy(() => import("./screens/DashboardScreen"));
const ReportingScreen = lazy(() => import("./screens/ReportingScreen"));
const AdminScreen = lazy(() => import("./screens/AdminScreen"));

const routeLoaderContent: Record<AppMode, { title: string; description: string }> = {
  admin: {
    title: "در حال ورود به پنل ادمین",
    description: "اطلاعات پایه و ابزارهای مدیریتی سامانه در حال آماده‌سازی است.",
  },
  dashboard: {
    title: "در حال ورود به داشبورد مدیریتی",
    description: "نمای تحلیلی پروژه‌ها، نمودارها و شاخص‌های کلیدی در حال بارگذاری است.",
  },
  home: {
    title: "در حال بازگشت به صفحه اصلی",
    description: "صفحه اصلی سامانه و مسیرهای دسترسی سریع در حال آماده‌سازی است.",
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

const DEFAULT_DATE_RANGE = {
  monthRange: [1, 12] as [number, number],
  yearRange: [1402, 1408] as [number, number],
};

const INITIAL_DASHBOARD_DATA = loadDashboardData();

export default function App() {
  const [isDark, setIsDark] = useState(
    () => (loadStoredTheme() ?? INITIAL_DASHBOARD_DATA.preferences?.theme) === "dark",
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [pendingBugReport, setPendingBugReport] =
    useState<PendingBugReportDraft | null>(null);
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

  const { isRouteLoading, mode, navigate, routeLoaderMode } =
    useDashboardRouting();

  const selectedProject =
    dashboardData.projects.find((project) => project.id === selectedProjectId) ??
    dashboardData.projects[0] ??
    initialDashboardData.projects[0];

  const {
    baseDropdowns,
    filterDropdowns,
    filteredProjects,
    focusedProject,
    sanitizedSelections,
  } = useDashboardFilters({
    dashboardData,
    dateRange,
    filterSelections,
    selectedProject,
    selectedProjectId,
    setFilterSelections,
    setSelectedProjectId,
  });

  function handleToggleTheme() {
    const nextIsDark = !isDark;
    saveStoredTheme(nextIsDark ? "dark" : "light");
    setIsDark(nextIsDark);
  }

  function handleTemporaryPreview(nextProject) {
    const calculated = saveProject(nextProject);
    setPendingDraft(calculated);
    navigate("dashboard");
  }

  function handleFinalSubmit(nextProject) {
    saveProject(nextProject);
    setPendingDraft(null);
    navigate("dashboard");
  }

  function handleSaveProject(nextProject) {
    const calculated = saveProject(nextProject);
    setPendingDraft(null);
    return calculated;
  }

  async function handleSubmitBugReport(payload: {
    attachments: any[];
    message: string;
  }) {
    if (!pendingBugReport) return;

    const nextData = appendBugReport(
      dashboardData,
      pendingBugReport,
      payload.message,
      payload.attachments,
    );

    persistData(nextData);
    setPendingBugReport(null);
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
          <>
            <HomeScreen
              isDark={isDark}
              onOpenAdmin={() => navigate("admin")}
              onOpenDashboard={() => navigate("dashboard")}
              onOpenReporting={() => navigate("reporting")}
              onToggleTheme={handleToggleTheme}
            />
            <button
              className="fixed left-4 top-20 z-20 rounded-lg border border-emerald-200 bg-white px-4 py-3 text-sm font-black text-emerald-700 shadow-xl shadow-slate-200/70 transition hover:-translate-y-0.5 hover:bg-emerald-50 dark:border-emerald-400/30 dark:bg-[#0b1626] dark:text-emerald-300 dark:shadow-black/30 dark:hover:bg-emerald-500/10"
              onClick={() => navigate("admin")}
              type="button"
            >
              پنل ادمین اطلاعات پایه
            </button>
          </>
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
            monthOptions={getMonthOptions(dashboardData.filters)}
            pendingDraft={pendingDraft}
            selectedProject={focusedProject}
            selections={sanitizedSelections}
          />
        )}

        {mode === "reporting" && (
          <ReportingScreen
            clone={clone}
            data={dashboardData}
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
                style={{ transform: `rotate(${index * 30}deg) translateX(7px)` }}
              />
            ))}
            <div className="absolute inset-7 rounded-full border border-emerald-300/50 bg-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)]" />
          </div>
        </div>
        <div className="mt-5 text-lg font-black text-white">{content.title}</div>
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
