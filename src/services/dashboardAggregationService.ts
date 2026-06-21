import type { ProjectDashboard, ProjectRecord } from "../types/dashboard";
import { clone, parseNumber } from "../utils/common";
import { financialRealizationChart, plannedFinancialAmountToDate, receivedAmount } from "./financialRealizationService";

function formatRial(value: number) {
  return `${value.toLocaleString("fa-IR")} ریال`;
}

function formatPlainNumber(value: number) {
  return value.toLocaleString("fa-IR");
}

function formatLikeTemplate(templateValue: string, value: number) {
  return String(templateValue).includes("ریال")
    ? formatRial(value)
    : formatPlainNumber(value);
}

function formatCurrency(value: number, currencyType: string) {
  return `${value.toLocaleString("fa-IR")} ${currencyType}`.trim();
}

function sumDashboardRowValues(
  filteredProjects: ProjectRecord[],
  rowsSelector: (project: ProjectRecord) => Array<[string, string]>,
  rowIndex: number,
) {
  return filteredProjects.reduce((sum, project) => {
    return sum + parseNumber(rowsSelector(project)[rowIndex]?.[1]);
  }, 0);
}

function aggregateFinancialRealizationChart(projects: ProjectRecord[]) {
  const planned = projects.reduce((sum, project) => sum + plannedFinancialAmountToDate(project), 0);
  const received = projects.reduce((sum, project) => sum + receivedAmount(project), 0);
  return financialRealizationChart(planned ? received / planned : 0);
}

export function buildDashboardBudgetView(
  selectedProject: ProjectRecord,
  filteredProjects: ProjectRecord[],
): ProjectDashboard {
  const nextDashboard = clone(selectedProject.dashboard);
  const effectiveProjects = filteredProjects.length ? filteredProjects : [selectedProject];
  const budgetLabel = nextDashboard.budgetRows[0]?.[0] ?? "بودجه ریالی";
  const totalBudgetRial = sumDashboardRowValues(
    effectiveProjects,
    (project) => project.dashboard.budgetRows,
    0,
  );

  const currencyTotals = new Map<string, number>();
  effectiveProjects.forEach((project) => {
    const financialType = String(project.contractFinancialType ?? "ریالی").trim();
    const currencyType = String(project.currencyType ?? "").trim();

    if (
      (financialType === "ارزی" || financialType === "ریالی، ارزی") &&
      currencyType
    ) {
      const currentTotal = currencyTotals.get(currencyType) ?? 0;
      currencyTotals.set(
        currencyType,
        currentTotal + parseNumber(project.dashboard.budgetRows[1]?.[1]),
      );
    }
  });

  nextDashboard.budgetRows = [
    [budgetLabel, formatRial(totalBudgetRial)],
    ...Array.from(currencyTotals.entries()).map(([currencyType, total]) => [
      `بودجه ارزی (${currencyType})`,
      formatCurrency(total, currencyType),
    ] as [string, string]),
  ];
  nextDashboard.budgetUsageChart = aggregateFinancialRealizationChart(effectiveProjects);

  if (filteredProjects.length <= 1) {
    return nextDashboard;
  }

  nextDashboard.budgetEquivalent = [
    nextDashboard.budgetEquivalent[0],
    formatRial(
      filteredProjects.reduce((sum, project) => {
        return sum + parseNumber(project.dashboard.budgetEquivalent[1]);
      }, 0),
    ),
  ];

  nextDashboard.contractRows = nextDashboard.contractRows.map(([label], index) => [
    label,
    formatRial(
      sumDashboardRowValues(
        filteredProjects,
        (project) => project.dashboard.contractRows,
        index,
      ),
    ),
  ]);

  nextDashboard.definedCosts = nextDashboard.definedCosts.map(([label, value], index) => [
    label,
    formatLikeTemplate(
      value,
      sumDashboardRowValues(
        filteredProjects,
        (project) => project.dashboard.definedCosts,
        index,
      ),
    ),
  ]);

  nextDashboard.actualCosts = nextDashboard.actualCosts.map(([label, value], index) => [
    label,
    formatLikeTemplate(
      value,
      sumDashboardRowValues(
        filteredProjects,
        (project) => project.dashboard.actualCosts,
        index,
      ),
    ),
  ]);

  nextDashboard.budgetRemaining = [
    nextDashboard.budgetRemaining[0],
    formatRial(
      filteredProjects.reduce((sum, project) => {
        return sum + parseNumber(project.dashboard.budgetRemaining[1]);
      }, 0),
    ),
  ];

  nextDashboard.costRows = nextDashboard.costRows.map(([label], index) => [
    label,
    formatRial(
      sumDashboardRowValues(
        filteredProjects,
        (project) => project.dashboard.costRows,
        index,
      ),
    ),
  ]);

  return nextDashboard;
}
