import { initialDashboardData } from "../data/dashboardData";
import type { ChartDataset, DashboardData, ProjectRecord } from "../types/dashboard";
import { clone, parseNumber, uniqueValues } from "../utils/common";
import {
  ensureFinancialPlanDataset,
  financialKpi,
  financialRealizationChart,
  financialRealizationRatio,
  findDataset,
  lastNumber,
  percentValue,
  ratioPercent,
  receivedAmount,
} from "./financialRealizationService";

export const COST_TO_BUDGET_TITLE = "نسبت هزینه به بودجه کل";
export const COST_TO_BUDGET_FORMULA = "نسبت هزینه به بودجه کل = هزینه انجام‌شده کل ÷ بودجه کل پروژه × ۱۰۰";
export const COST_TO_BUDGET_SOURCE = "هزینه انجام‌شده کل از ردیف اول اطلاعات هزینه‌ها و صورت‌وضعیت‌ها خوانده می‌شود. بودجه کل از معادل ریالی کل بودجه و در صورت خالی بودن، از بودجه ریالی به‌علاوه بودجه ارزی ضربدر نرخ تبدیل محاسبه می‌شود.";

function normalizeText(value: unknown) {
  return String(value ?? "").trim();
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

export function projectBudget(project: ProjectRecord) {
  const rialBudget = parseNumber(project.dashboard.budgetRows?.[0]?.[1]);
  if (isRialOnlyProject(project)) return rialBudget;

  const currencyBudget = parseNumber(project.dashboard.budgetRows?.[1]?.[1]);
  const exchangeRate = parseNumber(project.dashboard.budgetRows?.[2]?.[1]);
  return rialBudget + currencyBudget * exchangeRate;
}

export function isRialOnlyProject(project: ProjectRecord) {
  const type = normalizeText(project.contractFinancialType);
  return type === "ریالی" || (type.includes("ریالی") && !type.includes("ارزی"));
}

function rialText(value: number) {
  return `${value.toLocaleString("en-US")} ریال`;
}

const SCURVE_OPENING_LABEL = "تا انتهای 1404";
const DATASET_LABELS = {
  actual: "پیشرفت فیزیکی اعلامی",
  actualLegacy: "پیشرفت واقعی",
  documents: "پیشرفت مدارک",
  financialPlan: "پیشرفت برنامه ای مالی",
  financialPlanLegacy: "مالی",
  financialPlanLegacyService: "برنامه مالی",
  planned: "برنامه‌ای",
  spent: "هزینه واقعی",
  spentLegacy: "صرف شده",
};

function normalizeDatasetLength<T>(values: Array<T | null> | undefined, length: number) {
  return Array.from({ length }, (_, index) => values?.[index] ?? null);
}

function normalizeSCurveLabels(project: ProjectRecord) {
  const chart = project.dashboard.sCurveChart;
  if (chart.labels[0] !== SCURVE_OPENING_LABEL) {
    chart.labels = [SCURVE_OPENING_LABEL, ...chart.labels.filter((label) => label !== SCURVE_OPENING_LABEL)];
    chart.datasets = chart.datasets.map((dataset) => ({
      ...dataset,
      amountData: dataset.amountData ? [null, ...dataset.amountData] : undefined,
      data: [null, ...dataset.data],
    }));
  }
}

function datasetByLabel(datasets: ChartDataset[], labels: string[]) {
  return datasets.find((dataset) => labels.some((label) => dataset.label === label || dataset.label.includes(label)));
}

function normalizeSCurveDatasets(project: ProjectRecord) {
  normalizeSCurveLabels(project);
  const chart = project.dashboard.sCurveChart;
  const length = chart.labels.length;
  const current = chart.datasets;
  const planned = datasetByLabel(current, [DATASET_LABELS.planned, "برنامه"]) ?? current[0];
  const actual = datasetByLabel(current, [DATASET_LABELS.actual, DATASET_LABELS.actualLegacy, "واقعی"]);
  const documents = datasetByLabel(current, [DATASET_LABELS.documents, "مدارک"]);
  const spent = datasetByLabel(current, [DATASET_LABELS.spent, DATASET_LABELS.spentLegacy, "صرف"]);
  const financialPlan = datasetByLabel(current, [DATASET_LABELS.financialPlan, DATASET_LABELS.financialPlanLegacyService, DATASET_LABELS.financialPlanLegacy]);
  const plannedData = normalizeDatasetLength(planned?.data, length);
  const isFinancialPlanLinked = Boolean(financialPlan?.linkedToPlanned);

  const normalizedSpent: ChartDataset = {
    color: spent?.color ?? "#f59e0b",
    data: normalizeDatasetLength(spent?.data, length),
    amountData: normalizeDatasetLength(spent?.amountData, length),
    label: DATASET_LABELS.spent,
  };

  const budget = projectBudget(project);
  if (budget) {
    normalizedSpent.data = normalizedSpent.amountData.map((amount, index) =>
      amount !== null && Number.isFinite(Number(amount))
        ? Math.round((Number(amount) / budget) * 10000) / 100
        : normalizeDatasetLength(spent?.data, length)[index],
    );
  }

  chart.datasets = [
    {
      color: planned?.color ?? "#3b82f6",
      data: plannedData,
      label: DATASET_LABELS.planned,
    },
    {
      color: financialPlan?.color ?? "#a855f7",
      data: isFinancialPlanLinked ? [...plannedData] : normalizeDatasetLength(financialPlan?.data, length),
      label: DATASET_LABELS.financialPlan,
      linkedToPlanned: isFinancialPlanLinked,
    },
    {
      color: actual?.color ?? "#059669",
      data: normalizeDatasetLength(actual?.data, length),
      label: DATASET_LABELS.actual,
    },
    {
      color: documents?.color ?? "#16a34a",
      data: normalizeDatasetLength(documents?.data, length),
      label: DATASET_LABELS.documents,
    },
    normalizedSpent,
  ];
}

function kpiGaugePercent(ratio: number) {
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

function kpiDisplayValue(ratio: number) {
  if (!Number.isFinite(ratio)) return "0٪";
  return `${Math.max(0, Math.round(ratio * 100)).toLocaleString("fa-IR")}٪`;
}

function updateKpi(project: ProjectRecord, title: string, ratio: number) {
  return project.dashboard.kpis.map((kpi) =>
    kpi.title === title ? { ...kpi, title, value: kpiDisplayValue(ratio), percent: kpiGaugePercent(ratio) } : kpi,
  );
}

export function deriveProject(project: ProjectRecord): ProjectRecord {
  const next = clone(project);
  const costValue = (label: string) => next.dashboard.costRows.find(([rowLabel]) => rowLabel === label)?.[1] ?? "0 ریال";
  next.dashboard.costRows = [
    ["هزینه انجام شده کل", costValue("هزینه انجام شده کل")],
    ["صورت وضعیت ارسال شده", costValue("صورت وضعیت ارسال شده")],
    ["صورت وضعیت‌های تایید شده", costValue("صورت وضعیت‌های تایید شده")],
    ["صورت وضعیت‌های پرداخت شده", costValue("صورت وضعیت‌های پرداخت شده")],
    ["پیش دریافت", costValue("پیش دریافت")],
    ["مانده پرداخت", costValue("مانده پرداخت")],
  ];
  normalizeSCurveDatasets(next);
  ensureFinancialPlanDataset(next);

  const chart = next.dashboard.sCurveChart;
  const planned = lastNumber(findDataset(chart, "برنامه").data);
  const actual = lastNumber(findDataset(chart, "فیزیکی").data);
  const spentProgress = lastNumber(findDataset(chart, "هزینه").data);
  const actualCost = parseNumber(next.dashboard.costRows?.[0]?.[1]);
  const approvedStatements = parseNumber(next.dashboard.costRows?.[2]?.[1]);
  const paidStatements = parseNumber(next.dashboard.costRows?.[3]?.[1]);
  const advancePayment = parseNumber(next.dashboard.costRows?.[4]?.[1]);
  next.dashboard.contractRows[2][1] = rialText(paidStatements + advancePayment);
  const received = receivedAmount(next);
  const financialRealization = financialRealizationRatio(next);
  const financialKpiRatio = actualCost ? received / actualCost : 0;
  const contractTotal = parseNumber(next.dashboard.contractRows?.[0]?.[1]);
  const budget = projectBudget(next);

  if (isRialOnlyProject(next)) {
    if (next.dashboard.budgetRows?.[1]) next.dashboard.budgetRows[1][1] = "0";
    if (next.dashboard.budgetRows?.[2]) next.dashboard.budgetRows[2][1] = "0";
  }
  if (next.dashboard.budgetEquivalent?.[1] !== undefined) {
    next.dashboard.budgetEquivalent[1] = rialText(budget);
  }
  if (next.dashboard.budgetRemaining?.[1] !== undefined) {
    next.dashboard.budgetRemaining[1] = rialText(budget - actualCost);
  }

  if (next.dashboard.costRows?.[5]) {
    next.dashboard.costRows[5][1] = rialText(approvedStatements - paidStatements);
  }
  if (next.dashboard.contractRows?.[3]) {
    next.dashboard.contractRows[3][1] = rialText(contractTotal - received);
  }

  next.dashboard.progress.percent = Math.round(actual);
  next.dashboard.progress.stats = [
    {
      label: "مدارک",
      value: `${Math.round(lastNumber(findDataset(chart, "مدارک").data))}٪`,
      highlight: true,
    },
    { label: "هزینه واقعی", value: `${Math.round(spentProgress)}٪` },
    { label: "برنامه", value: `${Math.round(planned)}٪` },
  ];

  next.dashboard.kpis = [
    {
      ...next.dashboard.kpis[0],
      title: "CPI",
      value: percentValue(planned ? spentProgress / planned : 0),
      percent: ratioPercent(planned ? spentProgress / planned : 0),
    },
    {
      ...next.dashboard.kpis[1],
      title: "SPI",
      value: percentValue(planned ? actual / planned : 0),
      percent: ratioPercent(planned ? actual / planned : 0),
    },
    financialKpi(
      next.dashboard.kpis.find((kpi) => kpi.title.includes("مالی")) ?? next.dashboard.kpis[2],
      financialKpiRatio,
    ),
  ];
  next.dashboard.budgetUsageChart = financialRealizationChart(financialRealization);

  const costToBudgetPercent = ratioPercent(budget ? actualCost / budget : 0);
  next.dashboard.costToBudgetChart = {
    ...next.dashboard.costToBudgetChart,
    data: [costToBudgetPercent, Math.max(0, 100 - costToBudgetPercent)],
  };
  const earnedValue = budget * (actual / 100);
  const plannedValue = budget * (planned / 100);

  next.dashboard.kpis = updateKpi(next, "CPI", actualCost ? earnedValue / actualCost : 0);
  next.dashboard.kpis = updateKpi(next, "SPI", plannedValue ? earnedValue / plannedValue : 0);

  return next;
}

export function getFilterOptions(data: DashboardData, id: string): string[] {
  return data.filters.filterGroups.find((group) => group.id === id)?.options ?? [];
}

export function setFilterOptions(data: DashboardData, id: string, options: string[]) {
  data.filters.filterGroups = data.filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options: uniqueValues(options) } : group,
  );
}

export function setDraftFilterOptions(
  data: DashboardData,
  id: string,
  options: string[],
) {
  data.filters.filterGroups = data.filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options } : group,
  );
}

export function setFilterGroupOptions(
  filters: DashboardData["filters"],
  id: string,
  options: string[],
) {
  if (!options.length) return;
  filters.filterGroups = filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options } : group,
  );
}

export function getClientTypeMap(data: DashboardData): Record<string, string> {
  return {
    ...(data.filters.clientTypesByClient ?? {}),
    ...Object.fromEntries(
      data.projects
        .map((project) => [normalizeText(project.client), normalizeText(project.clientType)])
        .filter(([client, clientType]) => client && clientType),
    ),
  };
}

export function normalizeAdminData(data: DashboardData): DashboardData {
  const next = clone(data);
  if (!next.projects?.length) {
    next.projects = clone(initialDashboardData.projects);
  }

  const existingProjectOptions = getFilterOptions(next, "projects");
  const existingStatusOptions = getFilterOptions(next, "status");
  const existingClientTypeOptions = getFilterOptions(next, "clientType");
  const existingClientOptions = getFilterOptions(next, "client");
  const existingManagerOptions = next.filters.projectManagers ?? [];
  const existingCostCenterOptions = next.filters.costCenterCodes ?? [];
  const existingClientTypeMap = next.filters.clientTypesByClient ?? {};

  next.projects = next.projects.map((project) => {
    const normalizedProject: ProjectRecord = {
      ...project,
      id: normalizeText(project.id),
      name: normalizeText(project.name),
      status: normalizeText(project.status),
      clientType: normalizeText(project.clientType),
      client: normalizeText(project.client),
      manager: normalizeText(project.manager),
      costCenterCode: normalizeText(project.costCenterCode),
      contractFinancialType: normalizeText(project.contractFinancialType),
      currencyType: normalizeText(project.currencyType) || inferCurrencyTypeFromBudgetRow(project),
      dashboard: {
        ...project.dashboard,
        projectInfo: project.dashboard.projectInfo.map(([label, value], index) => {
          if (index === 0) return [label, normalizeText(project.client)] as [string, string];
          if (index === 1) return [label, normalizeText(project.id)] as [string, string];
          if (index === 2) return [label, normalizeText(project.manager)] as [string, string];
          return [label, normalizeText(value)] as [string, string];
        }),
        projectStatus: normalizeText(project.status),
      },
    };

    ensureFinancialPlanDataset(normalizedProject);
    return deriveProject(normalizedProject);
  });

  const clientTypeMap = {
    ...existingClientTypeMap,
    ...getClientTypeMap(next),
  };
  next.filters.clientTypesByClient = clientTypeMap;

  setFilterOptions(
    next,
    "projects",
    [...existingProjectOptions, ...next.projects.map((project) => project.name)],
  );
  setFilterOptions(
    next,
    "status",
    [...existingStatusOptions, ...next.projects.map((project) => project.status)],
  );
  setFilterOptions(
    next,
    "clientType",
    [...existingClientTypeOptions, ...Object.values(clientTypeMap)],
  );
  setFilterOptions(
    next,
    "client",
    [...existingClientOptions, ...Object.keys(clientTypeMap)],
  );
  next.filters.projectManagers = uniqueValues([
    ...existingManagerOptions,
    ...next.projects.map((project) => String(project.manager ?? "").trim()),
  ]);
  next.filters.costCenterCodes = uniqueValues([
    ...existingCostCenterOptions,
    ...next.projects.map((project) => String(project.costCenterCode ?? "").trim()),
  ]);

  if (next.accessControl?.roles?.length) {
    next.accessControl.roles = next.accessControl.roles.map((role) =>
      role.id === "dataContributor" && !role.permissions.includes("viewDashboard")
        ? { ...role, permissions: [...role.permissions, "viewDashboard"] }
        : role,
    );
  }

  return next;
}
