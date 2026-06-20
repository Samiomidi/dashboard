import type { ComponentType } from "react";

export type PairRow = [string, string];

export interface ChartDataset {
  label: string;
  data: Array<number | null>;
  color: string;
}

export interface SChart {
  labels: string[];
  datasets: ChartDataset[];
}

export interface KpiItem {
  title: string;
  value: string;
  percent: number;
  color: string;
}

export interface ProgressStat {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface ProgressSummary {
  percent: number;
  subtitle: string;
  stats: ProgressStat[];
}

export interface DonutChartData {
  labels: string[];
  data: number[];
  colors: string[];
}

export interface ProjectDashboard {
  budgetRows: PairRow[];
  budgetEquivalent: PairRow;
  definedCosts: PairRow[];
  actualCosts: PairRow[];
  budgetRemaining: PairRow;
  costRows: PairRow[];
  contractRows: PairRow[];
  projectInfo: PairRow[];
  projectStatus: string;
  kpis: KpiItem[];
  progress: ProgressSummary;
  costToBudgetChart: DonutChartData;
  budgetUsageChart: DonutChartData;
  sCurveChart: SChart;
}

export interface ProjectRecord {
  id: string;
  name: string;
  status: string;
  clientType: string;
  client: string;
  manager: string;
  costCenterCode: string;
  contractFinancialType?: string;
  currencyType?: string;
  dashboard: ProjectDashboard;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: string[];
}

export interface DashboardFilters {
  filterGroups: FilterGroup[];
  projectManagers: string[];
  costCenterCodes: string[];
  monthOptions: string[];
  clientTypesByClient: Record<string, string>;
}

export interface SidebarItemData {
  id?: string;
  label: string;
  active?: boolean;
  icon: string | ComponentType<{ className?: string }>;
}

export interface DashboardPreferences {
  theme?: "dark" | "light";
}

export interface BugReportAttachment {
  dataUrl: string;
  id: string;
  name: string;
  type: string;
}

export interface BugReportFilterContext {
  label: string;
  values: string[];
}

export interface BugReportDashboardFilterState {
  dateRange: {
    yearRange: [number, number];
    monthRange: [number, number];
  };
  selections: Record<string, string[]>;
}

export interface BugReportScreenshot {
  area?: "dashboard" | "reporting" | "admin";
  capturedAt?: string;
  dashboardFilterState?: BugReportDashboardFilterState;
  dataUrl: string;
  dateRangeLabel?: string;
  filtersSummary?: BugReportFilterContext[];
  id: string;
  number: number;
  projectId?: string;
  projectName?: string;
  projectNames?: string[];
  sectionId?: string;
  sectionTitle?: string;
}

export interface BugReportItem {
  area: "dashboard" | "reporting" | "admin";
  attachments: BugReportAttachment[];
  createdAt: string;
  dashboardFilterState?: BugReportDashboardFilterState;
  dateRangeLabel?: string;
  filtersSummary?: BugReportFilterContext[];
  id: string;
  message: string;
  projectId?: string;
  projectName?: string;
  projectNames?: string[];
  screenshotDataUrl: string;
  screenshots?: BugReportScreenshot[];
  sectionId: string;
  sectionTitle: string;
  status: "new";
}

export interface DashboardData {
  bugReports?: BugReportItem[];
  filters: DashboardFilters;
  projects: ProjectRecord[];
  sidebarItems: SidebarItemData[];
  preferences?: DashboardPreferences;
}
