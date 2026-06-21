import { deriveProject as deriveBaseProject } from "./dashboardDataService";
export * from "./dashboardDataService";
import type { ProjectRecord } from "../types/dashboard";
import { parseNumber } from "../utils/common";

function lastNumber(values: Array<number | null>) {
  const numeric = values.filter((value) => value !== null && Number.isFinite(Number(value))).map(Number);
  return numeric.length ? numeric[numeric.length - 1] : 0;
}

function findDataset(chart: ProjectRecord["dashboard"]["sCurveChart"], keyword: string) {
  return chart.datasets.find((dataset) => dataset.label.includes(keyword)) ?? chart.datasets[0];
}

function kpiGaugePercent(ratio: number) {
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

function kpiDisplayValue(ratio: number) {
  if (!Number.isFinite(ratio)) return "0٪";
  return `${Math.max(0, Math.round(ratio * 100)).toLocaleString("fa-IR")}٪`;
}

function projectBudget(project: ProjectRecord) {
  const equivalentBudget = parseNumber(project.dashboard.budgetEquivalent?.[1]);
  if (equivalentBudget) return equivalentBudget;

  const rialBudget = parseNumber(project.dashboard.budgetRows?.[0]?.[1]);
  const currencyBudget = parseNumber(project.dashboard.budgetRows?.[1]?.[1]);
  const exchangeRate = parseNumber(project.dashboard.budgetRows?.[2]?.[1]);
  return rialBudget + currencyBudget * exchangeRate;
}

function updateKpi(project: ProjectRecord, title: string, ratio: number) {
  return project.dashboard.kpis.map((kpi) =>
    kpi.title === title ? { ...kpi, title, value: kpiDisplayValue(ratio), percent: kpiGaugePercent(ratio) } : kpi,
  );
}

export function deriveProject(project: ProjectRecord): ProjectRecord {
  const next = deriveBaseProject(project);
  const chart = next.dashboard.sCurveChart;
  const actualProgress = lastNumber(findDataset(chart, "واقعی").data);
  const plannedProgress = lastNumber(findDataset(chart, "برنامه").data);
  const budget = projectBudget(next);
  const actualCost = parseNumber(next.dashboard.costRows?.[0]?.[1]);
  const received = parseNumber(next.dashboard.contractRows?.[2]?.[1]) || parseNumber(next.dashboard.costRows?.[2]?.[1]);

  const earnedValue = budget * (actualProgress / 100);
  const plannedValue = budget * (plannedProgress / 100);

  const cpi = actualCost ? earnedValue / actualCost : 0;
  const spi = plannedValue ? earnedValue / plannedValue : 0;
  const financial = actualCost ? received / actualCost : 0;

  next.dashboard.kpis = updateKpi(next, "CPI", cpi);
  next.dashboard.kpis = updateKpi(next, "SPI", spi);
  next.dashboard.kpis = updateKpi(next, "مالی", financial);

  return next;
}
