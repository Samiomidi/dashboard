import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData, ProjectRecord } from "../types/dashboard";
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
} from "./financialRealizationService";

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

export function deriveProject(project: ProjectRecord): ProjectRecord {
  const next = clone(project);
  ensureFinancialPlanDataset(next);

  const chart = next.dashboard.sCurveChart;
  const planned = lastNumber(findDataset(chart, "برنامه").data);
  const actual = lastNumber(findDataset(chart, "واقعی").data);
  const spentProgress = lastNumber(findDataset(chart, "صرف").data);
  const financialRealization = financialRealizationRatio(next);

  const cpi = planned ? spentProgress / planned : 0;
  const spi = planned ? actual / planned : 0;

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
      value: percentValue(cpi),
      percent: ratioPercent(cpi),
    },
    {
      ...next.dashboard.kpis[1],
      title: "SPI",
      value: percentValue(spi),
      percent: ratioPercent(spi),
    },
    financialKpi(
      next.dashboard.kpis.find((kpi) => kpi.title.includes("مالی")) ?? next.dashboard.kpis[2],
      financialRealization,
    ),
  ];
  next.dashboard.budgetUsageChart = financialRealizationChart(financialRealization);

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

  return next;
}
