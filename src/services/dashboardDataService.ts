import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData, ProjectRecord } from "../types/dashboard";
import { clone, parseNumber, uniqueValues } from "../utils/common";

function lastNumber(values: Array<number | null>) {
  const numeric = values
    .filter((value) => value !== null && Number.isFinite(Number(value)))
    .map(Number);
  return numeric.length ? numeric[numeric.length - 1] : 0;
}

function normalizeText(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeContractFinancialType(value: unknown) {
  return normalizeText(value) || "ریالی";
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

function ratioPercent(ratio: number) {
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

function ratioValue(ratio: number) {
  return Number.isFinite(ratio) ? ratio.toFixed(2) : "0.00";
}

function findDataset(chart: ProjectRecord["dashboard"]["sCurveChart"], keyword: string) {
  return (
    chart.datasets.find((dataset) => dataset.label.includes(keyword)) ??
    chart.datasets[0]
  );
}

export function deriveProject(project: ProjectRecord): ProjectRecord {
  const next = clone(project);
  const chart = next.dashboard.sCurveChart;
  const planned = lastNumber(findDataset(chart, "برنامه").data);
  const actual = lastNumber(findDataset(chart, "واقعی").data);
  const spentProgress = lastNumber(findDataset(chart, "صرف").data);
  const totalCost = parseNumber(next.dashboard.costRows[0]?.[1]);
  const income = parseNumber(next.dashboard.costRows[2]?.[1]);

  const cpi = planned ? spentProgress / planned : 0;
  const spi = planned ? actual / planned : 0;
  const financial = totalCost ? income / totalCost : 0;

  next.dashboard.progress.percent = Math.round(actual);
  next.dashboard.progress.stats = [
    {
      label: "مدارک",
      value: `${Math.round(lastNumber(findDataset(chart, "مدارک").data))}٪`,
      highlight: true,
    },
    { label: "صرف شده", value: `${Math.round(spentProgress)}٪` },
    { label: "برنامه", value: `${Math.round(planned)}٪` },
  ];
  next.dashboard.kpis = [
    {
      ...next.dashboard.kpis[0],
      title: "CPI",
      value: ratioValue(cpi),
      percent: ratioPercent(cpi),
    },
    {
      ...next.dashboard.kpis[1],
      title: "SPI",
      value: ratioValue(spi),
      percent: ratioPercent(spi),
    },
    {
      ...next.dashboard.kpis[2],
      title: "مالی",
      value: ratioValue(financial),
      percent: ratioPercent(financial),
    },
  ];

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

  next.projects = next.projects.map((project) => ({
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
      normalizeText(project.currencyType) || inferCurrencyTypeFromBudgetRow(project),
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
  }));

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

  return next;
}
