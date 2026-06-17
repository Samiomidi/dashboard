import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { SCurveChart } from "./components/charts/SCurveChart";
import { BugReportModal } from "./components/feedback/BugReportModal";
import type { ColumnDef, ColumnFiltersState, FilterFn } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { initialDashboardData } from "./data/dashboardData";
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
  buildDashboardDropdowns,
  getMonthOptions,
  projectMatchesDateRange,
  projectValueByFilter,
  sanitizeSelections,
} from "./services/dashboardFilterService";
import {
  DASHBOARD_DATA_API,
  loadDashboardData,
  writeDashboardData,
} from "./services/dashboardStorage";
import {
  appendBugReport,
  type PendingBugReportDraft,
} from "./services/bugReportService";
import { loadStoredTheme, saveStoredTheme } from "./services/themeStorage";
import { clone, matchesSearch } from "./utils/common";
import type { ProjectRecord } from "./types/dashboard";

const HomeScreen = lazy(() => import("./screens/HomeScreen"));
const DashboardScreen = lazy(() => import("./screens/DashboardScreen"));
const ReportingScreen = lazy(() => import("./screens/ReportingScreen"));
const AdminScreen = lazy(() => import("./screens/AdminScreen"));

const routes = {
  "/admin": "admin",
  "/": "home",
  "/dashboard": "dashboard",
  "/reporting": "reporting",
};

const paths = {
  admin: "/admin",
  dashboard: "/dashboard",
  home: "/",
  reporting: "/reporting",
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

function modeFromPath() {
  return routes[window.location.pathname] ?? "home";
}

export default function App() {
  const [mode, setMode] = useState(modeFromPath);
  const [isDark, setIsDark] = useState(
    () => (loadStoredTheme() ?? INITIAL_DASHBOARD_DATA.preferences?.theme) === "dark",
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [dashboardData, setDashboardData] = useState(INITIAL_DASHBOARD_DATA);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => INITIAL_DASHBOARD_DATA.projects[0]?.id,
  );
  const [pendingDraft, setPendingDraft] = useState(null);
  const [pendingBugReport, setPendingBugReport] =
    useState<PendingBugReportDraft | null>(null);
  const [filterSelections, setFilterSelections] = useState(() =>
    createInitialFilterSelections(INITIAL_DASHBOARD_DATA),
  );
  const [dateRange, setDateRange] = useState(DEFAULT_DATE_RANGE);

  useEffect(() => {
    function handlePopState() {
      setMode(modeFromPath());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    fetch(DASHBOARD_DATA_API)
      .then((response) => (response.ok ? response.json() : null))
      .then((remoteData) => {
        if (!remoteData) return;
        const normalized = normalizeAdminData(remoteData);
        setDashboardData(normalized);
        setSelectedProjectId(normalized.projects[0]?.id);
        setIsDark((loadStoredTheme() ?? normalized.preferences?.theme) === "dark");
      })
      .catch(() => {});
  }, []);

  const selectedProject =
    dashboardData.projects.find(
      (project) => project.id === selectedProjectId,
    ) ?? dashboardData.projects[0];

  const baseDropdowns = useMemo(
    () => buildDashboardDropdowns(dashboardData),
    [dashboardData],
  );

  const sanitizedSelections = useMemo(
    () => sanitizeSelections(filterSelections, baseDropdowns),
    [filterSelections, baseDropdowns],
  );

  const dateFilteredProjects = useMemo(
    () => dashboardData.projects.filter((project) => projectMatchesDateRange(project, dateRange)),
    [dashboardData.projects, dateRange],
  );

  const arrayIncludesSome: FilterFn<ProjectRecord> = (row, columnId, filterValue) => {
    const values = Array.isArray(filterValue) ? filterValue : [];
    if (!values.length) return true;
    return values.includes(row.getValue(columnId));
  };

  const columnDefinitions = useMemo<ColumnDef<ProjectRecord>[]>(
    () => [
      { accessorFn: (row) => row.name, filterFn: arrayIncludesSome, id: "projects" },
      { accessorFn: (row) => row.status, filterFn: arrayIncludesSome, id: "status" },
      { accessorFn: (row) => row.clientType, filterFn: arrayIncludesSome, id: "clientType" },
      { accessorFn: (row) => row.client, filterFn: arrayIncludesSome, id: "client" },
      { accessorFn: (row) => row.manager, filterFn: arrayIncludesSome, id: "manager" },
      { accessorFn: (row) => row.costCenterCode, filterFn: arrayIncludesSome, id: "costCenter" },
    ],
    [],
  );

  const columnFilters = useMemo<ColumnFiltersState>(
    () =>
      (Object.entries(sanitizedSelections) as [keyof typeof sanitizedSelections, string[]][])
        .map(([id, value]) => ({ id, value })),
    [sanitizedSelections],
  );

  const facetingTable = useReactTable({
    columns: columnDefinitions,
    data: dateFilteredProjects,
    filterFns: { arrayIncludesSome },
    getCoreRowModel: getCoreRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFilteredRowModel: getFilteredRowModel(),
    state: { columnFilters },
  });

  const filterDropdowns = useMemo(
    () =>
      baseDropdowns.map((group) => {
        const column = facetingTable.getColumn(group.id);
        const faceted = column
          ? [...column.getFacetedUniqueValues().keys()].map(String)
          : [];

        return {
          ...group,
          options: group.options.filter((option) => faceted.includes(option)),
        };
      }),
    [baseDropdowns, columnFilters, dateFilteredProjects, facetingTable],
  );

  const filteredProjects = useMemo(
    () =>
      dateFilteredProjects.filter((project) =>
        (Object.entries(sanitizedSelections) as [keyof typeof sanitizedSelections, string[]][])
          .every(([id, values]) => values.length > 0 && values.includes(projectValueByFilter(project, id))),
      ),
    [dateFilteredProjects, sanitizedSelections],
  );

  const focusedProject =
    filteredProjects.find((project) => project.id === selectedProjectId) ??
    filteredProjects[0] ??
    selectedProject;

  useEffect(() => {
    const changed =
      JSON.stringify(filterSelections) !== JSON.stringify(sanitizedSelections);
    if (changed) {
      setFilterSelections(sanitizedSelections);
    }
  }, [filterSelections, sanitizedSelections]);

  useEffect(() => {
    if (focusedProject?.id && focusedProject.id !== selectedProjectId) {
      setSelectedProjectId(focusedProject.id);
    }
  }, [focusedProject, selectedProjectId]);

  useEffect(() => {
    if (sanitizedSelections.projects.length !== 1) {
      return;
    }

    const matchedProject = dashboardData.projects.find(
      (project) => project.name === sanitizedSelections.projects[0],
    );

    if (matchedProject?.id && matchedProject.id !== selectedProjectId) {
      setSelectedProjectId(matchedProject.id);
    }
  }, [dashboardData.projects, sanitizedSelections.projects, selectedProjectId]);

  function navigate(nextMode) {
    window.history.pushState({}, "", paths[nextMode]);
    setMode(nextMode);
  }

  function persistData(nextData) {
    const normalized = normalizeAdminData(nextData);
    setDashboardData(normalized);
    setSelectedProjectId(normalized.projects[0]?.id);
    writeDashboardData(normalized).catch(() => {});
    return normalized;
  }

  function handleToggleTheme() {
    const nextIsDark = !isDark;
    saveStoredTheme(nextIsDark ? "dark" : "light");
    setIsDark(nextIsDark);
  }

  function saveProject(nextProject) {
    const calculated = deriveProject(nextProject);
    setDashboardData((current) => {
      const nextData = {
        ...current,
        projects: current.projects.map((project) =>
          project.id === calculated.id ? calculated : project,
        ),
      };
      persistData(nextData);
      return nextData;
    });
    setSelectedProjectId(calculated.id);
    return calculated;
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
      <Suspense fallback={<ScreenLoader isDark={isDark} />}>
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
              setDraftFilterOptions,
            }}
          />
        )}
      </Suspense>
      <BugReportModal
        draft={pendingBugReport}
        isOpen={Boolean(pendingBugReport)}
        onClose={() => setPendingBugReport(null)}
        onSubmit={handleSubmitBugReport}
      />
    </div>
  );
}

function ScreenLoader({ isDark }: { isDark: boolean }) {
  return (
    <div
      className={[
        "flex min-h-screen items-center justify-center",
        isDark ? "bg-[#07111f] text-slate-100" : "bg-slate-100 text-slate-700",
      ].join(" ")}
    >
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-black shadow-lg dark:border-slate-800 dark:bg-[#0b1626]">
        در حال بارگذاری...
      </div>
    </div>
  );
}
