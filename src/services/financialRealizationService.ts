import type { DonutChartData, KpiItem, ProjectRecord, SChart } from "../types/dashboard";
import { parseNumber } from "../utils/common";

export const FINANCIAL_PLAN_DATASET_LABEL = "پیشرفت برنامه ای مالی";
export const FINANCIAL_KPI_TITLE = "مالی";
export const FINANCIAL_REALIZATION_FORMULA = "تحقق مالی = مبلغ دریافتی تا کنون / برنامه‌ریزی مالی تا کنون × 100";
export const FINANCIAL_REALIZATION_SOURCE = "برنامه‌ریزی مالی تا کنون از آخرین مقدار ثبت‌شده در ردیف برنامه مالی S-Curve محاسبه می‌شود؛ مبلغ دریافتی تا کنون از اطلاعات قرارداد خوانده می‌شود.";

const FINANCIAL_REALIZATION_LABELS = ["تحقق یافته", "باقی‌مانده تا برنامه"];
const FINANCIAL_REALIZATION_COLORS = ["#16a34a", "#e5e7eb"];

export function lastNumber(values: Array<number | null>) {
  const numericValues = values
    .filter((value) => value !== null && Number.isFinite(Number(value)))
    .map(Number);

  return numericValues.length ? numericValues[numericValues.length - 1] : 0;
}

export function findDataset(chart: SChart, keyword: string) {
  return chart.datasets.find((dataset) => dataset.label.includes(keyword)) ?? chart.datasets[0];
}

export function ratioPercent(ratio: number) {
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

export function percentValue(ratio: number) {
  return `${ratioPercent(ratio)}٪`;
}

export function ensureFinancialPlanDataset(project: ProjectRecord) {
  const chart = project.dashboard.sCurveChart;
  const monthCount = chart.labels.length;

  chart.datasets = chart.datasets.map((dataset) => ({
    ...dataset,
    data: Array.from({ length: monthCount }, (_, index) => dataset.data[index] ?? null),
  }));

  const hasFinancialPlanDataset = chart.datasets.some((dataset) => dataset.label.includes("مالی"));

  if (!hasFinancialPlanDataset) {
    chart.datasets.push({
      label: FINANCIAL_PLAN_DATASET_LABEL,
      data: chart.labels.map(() => null),
      color: "#a855f7",
    });
  }

  project.dashboard.budgetUsageChart = normalizeFinancialRealizationChart(project.dashboard.budgetUsageChart);
}

export function normalizeFinancialRealizationChart(chart?: DonutChartData): DonutChartData {
  return {
    labels: [...FINANCIAL_REALIZATION_LABELS],
    data: chart?.data?.length ? chart.data : [0, 100],
    colors: [...FINANCIAL_REALIZATION_COLORS],
  };
}

export function totalReceivableAmount(project: ProjectRecord) {
  return (
    parseNumber(project.dashboard.contractRows?.[0]?.[1]) ||
    parseNumber(project.dashboard.budgetEquivalent?.[1]) ||
    parseNumber(project.dashboard.budgetRows?.[0]?.[1])
  );
}

export function receivedAmount(project: ProjectRecord) {
  return (
    parseNumber(project.dashboard.contractRows?.[2]?.[1]) ||
    parseNumber(project.dashboard.costRows?.[2]?.[1])
  );
}

export function plannedFinancialAmountToDate(project: ProjectRecord) {
  const financialPlanPercent = lastNumber(findDataset(project.dashboard.sCurveChart, "مالی").data);
  return totalReceivableAmount(project) * (financialPlanPercent / 100);
}

export function financialRealizationRatio(project: ProjectRecord) {
  const plannedAmount = plannedFinancialAmountToDate(project);
  return plannedAmount ? receivedAmount(project) / plannedAmount : 0;
}

export function financialRealizationChart(ratio: number): DonutChartData {
  const realizedPercent = ratioPercent(ratio);

  return {
    labels: [...FINANCIAL_REALIZATION_LABELS],
    data: [realizedPercent, Math.max(0, 100 - realizedPercent)],
    colors: [...FINANCIAL_REALIZATION_COLORS],
  };
}

export function financialKpi(base: KpiItem | undefined, ratio: number): KpiItem {
  return {
    ...base,
    title: FINANCIAL_KPI_TITLE,
    value: percentValue(ratio),
    percent: ratioPercent(ratio),
    color: "#16a34a",
  };
}
