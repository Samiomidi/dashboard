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
const ROUTE_LOADER_COUNT = 5;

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
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [routeLoaderIndex, setRouteLoaderIndex] = useState(0);

  useEffect(() => {
    function showRouteLoader(nextMode: string) {
      setRouteLoaderIndex((current) => (current + 1) % ROUTE_LOADER_COUNT);
      setIsRouteLoading(true);
      window.setTimeout(() => {
        setMode(nextMode);
        setIsRouteLoading(false);
      }, 850);
    }

    function handlePopState() {
      showRouteLoader(modeFromPath());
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
    if (nextMode === mode) return;

    window.history.pushState({}, "", paths[nextMode]);
    setRouteLoaderIndex((current) => (current + 1) % ROUTE_LOADER_COUNT);
    setIsRouteLoading(true);
    window.setTimeout(() => {
      setMode(nextMode);
      setIsRouteLoading(false);
    }, 850);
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
      <Suspense fallback={<RouteLoader isDark={isDark} variant={routeLoaderIndex} />}> 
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
      {isRouteLoading ? <RouteLoader isDark={isDark} variant={routeLoaderIndex} /> : null}
      <BugReportModal
        draft={pendingBugReport}
        isOpen={Boolean(pendingBugReport)}
        onClose={() => setPendingBugReport(null)}
        onSubmit={handleSubmitBugReport}
      />
    </div>
  );
}

function RouteLoader({ isDark, variant }: { isDark: boolean; variant: number }) {
  const loaders = [
    <RotorLoader key="rotor" />,
    <StartupSequenceLoader key="startup" />,
    <DigitalTwinLoader key="digital-twin" />,
    <ScadaLoader key="scada" />,
    <PowerRampLoader key="power-ramp" />,
  ];

  return (
    <div
      className={[
        "fixed inset-0 z-[280] flex items-center justify-center p-4 backdrop-blur-xl",
        isDark ? "bg-[#07111f]/92 text-slate-100" : "bg-slate-100/92 text-slate-800",
      ].join(" ")}
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-300/60 bg-white/85 p-6 text-center shadow-2xl shadow-slate-950/20 dark:border-slate-700/70 dark:bg-[#0b1626]/95 dark:shadow-black/50">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-cyan-300/80 to-transparent" />
        {loaders[variant % loaders.length]}
      </div>
    </div>
  );
}

function RotorLoader() {
  return (
    <div className="grid place-items-center gap-4">
      <div className="relative h-32 w-32 rounded-full border border-cyan-300/25 bg-cyan-400/5 shadow-[0_0_48px_rgba(34,211,238,0.22)]">
        <div className="absolute inset-4 animate-[spin_1.1s_linear_infinite] rounded-full border border-cyan-300/40 bg-gradient-to-br from-slate-800 via-slate-950 to-slate-900">
          {Array.from({ length: 16 }).map((_, index) => (
            <span
              className="absolute left-1/2 top-1/2 h-2 w-11 origin-left rounded-full bg-gradient-to-r from-cyan-200 to-slate-500/10"
              key={index}
              style={{ transform: `rotate(${index * 22.5}deg) translateX(9px)` }}
            />
          ))}
          <div className="absolute inset-8 rounded-full bg-slate-950 ring-1 ring-emerald-300/60" />
        </div>
      </div>
      <div>
        <div className="text-lg font-black text-slate-900 dark:text-white">راه‌اندازی روتور توربین</div>
        <div className="mt-2 text-sm font-bold text-slate-500 dark:text-slate-400">Synchronizing turbine dashboard...</div>
      </div>
    </div>
  );
}

function StartupSequenceLoader() {
  const steps = ["Lube Oil", "Turning Gear", "Ignition", "Acceleration", "Sync"];

  return (
    <div className="grid gap-4">
      <div className="text-lg font-black text-slate-900 dark:text-white">توالی استارت توربین</div>
      <div className="grid gap-2 text-left" dir="ltr">
        {steps.map((step, index) => (
          <div
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-black dark:border-slate-700 dark:bg-[#07111f]"
            key={step}
          >
            <span>{step}</span>
            <span className="animate-pulse text-emerald-400" style={{ animationDelay: `${index * 180}ms` }}>●</span>
          </div>
        ))}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-l from-cyan-300 via-emerald-300 to-cyan-300" />
      </div>
    </div>
  );
}

function DigitalTwinLoader() {
  const tags = ["RPM", "EGT", "VIB", "MW", "OIL"];

  return (
    <div className="grid place-items-center gap-4">
      <div className="relative h-36 w-64 rounded-3xl border border-cyan-300/25 bg-cyan-400/5 shadow-[0_0_50px_rgba(34,211,238,0.18)]">
        <div className="absolute left-1/2 top-1/2 h-12 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-200/70 bg-slate-950/80 shadow-[0_0_30px_rgba(34,211,238,0.22)]" />
        <div className="absolute left-1/2 top-1/2 h-6 w-56 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border border-emerald-300/50" />
        {tags.map((tag, index) => (
          <span
            className="absolute rounded-lg border border-cyan-300/30 bg-slate-950/70 px-2 py-1 text-[10px] font-black text-cyan-200"
            key={tag}
            style={{
              left: `${12 + index * 18}%`,
              top: index % 2 ? "70%" : "18%",
            }}
          >
            {tag}
          </span>
        ))}
      </div>
      <div>
        <div className="text-lg font-black text-slate-900 dark:text-white">Digital Twin در حال بارگذاری</div>
        <div className="mt-2 text-sm font-bold text-slate-500 dark:text-slate-400">Mapping turbine signals...</div>
      </div>
    </div>
  );
}

function ScadaLoader() {
  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border border-emerald-300/30 bg-slate-950 p-4 text-left font-mono text-xs text-emerald-300" dir="ltr">
        <div className="mb-3 text-center text-cyan-200">TURBINE CONTROL SYSTEM</div>
        {["Reading Sensors", "Checking PLC", "Loading Historian", "Calculating KPIs"].map((item, index) => (
          <div className="flex justify-between py-1" key={item}>
            <span>{item}</span>
            <span className="animate-pulse" style={{ animationDelay: `${index * 160}ms` }}>OK</span>
          </div>
        ))}
      </div>
      <div className="text-lg font-black text-slate-900 dark:text-white">اتصال به سامانه کنترل</div>
    </div>
  );
}

function PowerRampLoader() {
  return (
    <div className="grid gap-4">
      <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border border-amber-300/30 bg-amber-400/10 shadow-[0_0_40px_rgba(251,191,36,0.18)]">
        <div className="text-2xl font-black text-amber-300">72 MW</div>
      </div>
      <div className="grid gap-2">
        <div className="text-lg font-black text-slate-900 dark:text-white">افزایش توان خروجی</div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-3/4 animate-pulse rounded-full bg-gradient-to-l from-amber-300 via-emerald-300 to-cyan-300" />
        </div>
        <div className="text-sm font-bold text-slate-500 dark:text-slate-400">Generating dashboard view...</div>
      </div>
    </div>
  );
}
