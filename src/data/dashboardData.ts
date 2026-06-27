import publicDashboardData from "./dashboard.public.json";
import {
  DocumentIcon,
  FolderIcon,
  ScaleIcon,
  SettingsIcon,
  TrendIcon,
  UserIcon,
  UsersIcon,
  WalletIcon,
} from "../components/icons";
import type { DashboardData, ProjectRecord, SidebarItemData } from "../types/dashboard";

function normalizeText(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeContractFinancialType(value: unknown) {
  return normalizeText(value) || "ریالی";
}

function normalizeCurrencyType(value: unknown) {
  return normalizeText(value);
}

function inferCurrencyTypeFromBudgetRow(project: ProjectRecord) {
  const budgetValue = normalizeText(project.dashboard.budgetRows?.[1]?.[1] ?? "");
  if (budgetValue.includes("دلار")) return "دلار";
  if (budgetValue.includes("یورو")) return "یورو";
  if (budgetValue.includes("پوند")) return "پوند";
  if (budgetValue.includes("یوان")) return "یوان";
  if (budgetValue.includes("درهم")) return "درهم";
  return "";
}

function inferContractFinancialType(project: ProjectRecord) {
  const explicitType = normalizeText(project.contractFinancialType);
  if (explicitType) return explicitType;
  return inferCurrencyTypeFromBudgetRow(project) ? "ریالی، ارزی" : "ریالی";
}

function sanitizeProject(project: ProjectRecord): ProjectRecord {
  const sanitizedProjectInfo = project.dashboard.projectInfo.map(([label, value], index) => {
    if (index === 0) return [label, normalizeText(project.client)] as [string, string];
    if (index === 1) return [label, normalizeText(project.id)] as [string, string];
    if (index === 2) return [label, normalizeText(project.manager)] as [string, string];
    return [label, normalizeText(value)] as [string, string];
  });

  return {
    ...project,
    id: normalizeText(project.id),
    name: normalizeText(project.name),
    status: normalizeText(project.status),
    clientType: normalizeText(project.clientType),
    client: normalizeText(project.client),
    manager: normalizeText(project.manager),
    costCenterCode: normalizeText(project.costCenterCode),
    contractFinancialType: inferContractFinancialType(project),
    currencyType:
      normalizeCurrencyType(project.currencyType) ||
      inferCurrencyTypeFromBudgetRow(project),
    dashboard: {
      ...project.dashboard,
      projectInfo: sanitizedProjectInfo,
      projectStatus: normalizeText(project.status),
    },
  };
}

// Keep the large private dataset out of the startup bundle. The data hook loads
// it from `/api/dashboard-data` after first paint and falls back to this compact
// public snapshot when the endpoint is unavailable.
const dashboardData = publicDashboardData as unknown as DashboardData;

const fallbackProject: ProjectRecord = {
  id: "PRJ-DEMO-001",
  name: "پروژه نمونه",
  status: "در حال اجرا",
  clientType: "نامشخص",
  client: "نامشخص",
  manager: "نامشخص",
  costCenterCode: "نامشخص",
  contractFinancialType: "ریالی",
  currencyType: "",
  dashboard: {
    budgetRows: [["بودجه ریالی", "0 ریال"], ["بودجه ارزی", "0"], ["نرخ تبدیل", "0"]],
    budgetEquivalent: ["معادل ریالی کل بودجه", "0 ریال"],
    definedCosts: [["نفرساعت", "0"], ["پیمانکاری", "0"], ["متریال، تست و سایر هزینه", "0"]],
    actualCosts: [["نفرساعت", "0"], ["پیمانکاری", "0"], ["متریال، تست و سایر هزینه‌ها", "0"]],
    budgetRemaining: ["باقی‌مانده بودجه", "0 ریال"],
    costRows: [["هزینه انجام شده کل", "0 ریال"], ["صورت وضعیت ارسال شده", "0 ریال"], ["صورت وضعیت‌های تایید شده", "0 ریال"], ["صورت وضعیت‌های پرداخت شده", "0 ریال"], ["پیش دریافت", "0 ریال"], ["مانده پرداخت", "0 ریال"]],
    contractRows: [["مبلغ کل قرارداد/متمم/الحاقیه‌ها", "0 ریال"], ["قرارداد/متمم/الحاقیه‌های بلاتکلیف", "0 ریال"], ["مبلغ کل دریافتی تا کنون", "0 ریال"], ["مبلغ باقی‌مانده قرارداد", "0 ریال"]],
    projectInfo: [["کارفرما", "نامشخص"], ["کد پروژه", "PRJ-DEMO-001"], ["مدیر پروژه", "نامشخص"], ["تاریخ پایان برنامه‌ای", ""], ["تاریخ شروع", ""]],
    projectStatus: "در حال اجرا",
    kpis: [
      { title: "CPI", value: "0.00", percent: 0, color: "#059669" },
      { title: "SPI", value: "0.00", percent: 0, color: "#3b82f6" },
      { title: "مالی", value: "0.00", percent: 0, color: "#16a34a" },
    ],
    progress: {
      percent: 0,
      subtitle: "پیشرفت کل فیزیکی پروژه",
      stats: [
        { label: "مدارک", value: "0٪", highlight: true },
        { label: "صرف شده", value: "0٪" },
        { label: "برنامه", value: "0٪" },
      ],
    },
    costToBudgetChart: { labels: ["هزینه شده", "باقی‌مانده"], data: [0, 100], colors: ["#ef4444", "#e5e7eb"] },
    budgetUsageChart: { labels: ["مصرف شده", "باقی‌مانده"], data: [0, 100], colors: ["#3b82f6", "#e5e7eb"] },
    sCurveChart: {
      labels: ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"],
      datasets: [
        { label: "برنامه‌ای", data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], color: "#3b82f6" },
        { label: "پیشرفت واقعی", data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, null], color: "#059669" },
        { label: "پیشرفت مدارک", data: [0, 0, 0, 0, 0, 0, 0, 0, 0, null, null, null], color: "#16a34a" },
        { label: "صرف شده", data: [0, 0, 0, 0, 0, 0, 0, 0, 0, null, null, null], color: "#f59e0b" },
      ],
    },
  },
};

const safeDashboardData: DashboardData = {
  ...dashboardData,
  bugReports: dashboardData.bugReports ?? [],
  filters: {
    filterGroups: dashboardData.filters?.filterGroups ?? [],
    projectManagers: dashboardData.filters?.projectManagers ?? [],
    costCenterCodes: dashboardData.filters?.costCenterCodes ?? [],
    monthOptions: dashboardData.filters?.monthOptions ?? [],
    clientTypesByClient: dashboardData.filters?.clientTypesByClient ?? {},
  },
  projects: (dashboardData.projects?.length ? dashboardData.projects : [fallbackProject]).map(sanitizeProject),
  sidebarItems: dashboardData.sidebarItems ?? [],
};

const sidebarIconMap: Record<string, SidebarItemData["icon"]> = {
  document: DocumentIcon,
  folder: FolderIcon,
  scale: ScaleIcon,
  settings: SettingsIcon,
  trend: TrendIcon,
  user: UserIcon,
  users: UsersIcon,
  wallet: WalletIcon,
};

export const initialDashboardData: DashboardData = safeDashboardData;
export const sidebarItems = safeDashboardData.sidebarItems.map((item) => ({
  ...item,
  icon:
    typeof item.icon === "string"
      ? sidebarIconMap[item.icon] ?? FolderIcon
      : item.icon,
}));

export const filterGroups = safeDashboardData.filters.filterGroups;
export const projectManagers = safeDashboardData.filters.projectManagers;
export const costCenterCodes = safeDashboardData.filters.costCenterCodes;
export const monthOptions = safeDashboardData.filters.monthOptions;

export const initialProject = safeDashboardData.projects[0];
export const budgetRows = initialProject.dashboard.budgetRows;
export const definedCosts = initialProject.dashboard.definedCosts;
export const actualCosts = initialProject.dashboard.actualCosts;
export const costRows = initialProject.dashboard.costRows;
export const contractRows = initialProject.dashboard.contractRows;
export const projectInfo = initialProject.dashboard.projectInfo;
export const kpis = initialProject.dashboard.kpis;
export const progressStats = initialProject.dashboard.progress.stats;
export const costToBudgetChart = initialProject.dashboard.costToBudgetChart;
export const budgetUsageChart = initialProject.dashboard.budgetUsageChart;
export const sCurveChart = initialProject.dashboard.sCurveChart;
