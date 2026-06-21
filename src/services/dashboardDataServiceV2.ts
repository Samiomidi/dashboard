import { deriveProject as deriveBaseProject } from "./dashboardDataService";
export * from "./dashboardDataService";
import type { ProjectRecord } from "../types/dashboard";

function lastNumber(values: Array<number | null>) {
  const numeric = values.filter((value) => value !== null && Number.isFinite(Number(value))).map(Number);
  return numeric.length ? numeric[numeric.length - 1] : 0;
}

function findDataset(chart: ProjectRecord["dashboard"]["sCurveChart"], keyword: string) {
  return chart.datasets.find((dataset) => dataset.label.includes(keyword)) ?? chart.datasets[0];
}

function ratioPercent(ratio: number) {
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

function percentValue(ratio: number) {
  return `${ratioPercent(ratio)}٪`;
}

export function deriveProject(project: ProjectRecord): ProjectRecord {
  const next = deriveBaseProject(project);
  const actual = lastNumber(findDataset(next.dashboard.sCurveChart, "واقعی").data);
  const spent = lastNumber(findDataset(next.dashboard.sCurveChart, "صرف").data);
  const cpi = spent ? actual / spent : 0;

  next.dashboard.kpis = next.dashboard.kpis.map((kpi, index) =>
    index === 0 || kpi.title === "CPI"
      ? { ...kpi, title: "CPI", value: percentValue(cpi), percent: ratioPercent(cpi) }
      : kpi,
  );

  return next;
}
