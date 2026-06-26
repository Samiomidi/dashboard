import { clone } from "../../utils/common";
import type { ProjectRecord } from "../../types/dashboard";
import { deriveProject } from "../dashboardDataService";
import {
  addSheet,
  createWorkbook,
  readWorkbookFile,
  rowsFrom,
  saveWorkbook,
} from "./excelWorkbook";
import { addReferenceSheets } from "./excelReferences";
import { EXCEL_TEXT } from "./excelText";
import type { ReportingExcelTab } from "./excelTypes";
import {
  addGeneralDropdowns,
  applyGeneralRows,
  applyPairRows,
  generalRows,
  pairColumns,
  pairMap,
  pairRows,
  referenceDataForProject,
} from "./excelProjectRows";

export async function downloadTabExcel(project: ProjectRecord, tab: ReportingExcelTab) {
  const workbook = await createWorkbook();

  if (tab === "general") {
    addReferenceSheets(workbook, referenceDataForProject(project));
    const worksheet = addSheet(
      workbook,
      "General",
      [
        { key: "key", header: EXCEL_TEXT.key, width: 24 },
        { key: "label", header: EXCEL_TEXT.label, width: 32 },
        { key: "value", header: EXCEL_TEXT.value, width: 36 },
      ],
      generalRows(project),
    );
    addGeneralDropdowns(worksheet);
  }

  if (tab === "progress") {
    addSheet(
      workbook,
      "Progress",
      [
        { key: "key", header: EXCEL_TEXT.key, width: 24 },
        { key: "label", header: EXCEL_TEXT.label, width: 32 },
        { key: "value", header: EXCEL_TEXT.value, width: 20 },
      ],
      [
        {
          key: "progressPercent",
          label: EXCEL_TEXT.progressPercent,
          value: project.dashboard.progress.percent,
        },
      ],
    );

    addSheet(
      workbook,
      "SCurve",
      [
        { key: "label", header: EXCEL_TEXT.label, width: 28 },
        ...project.dashboard.sCurveChart.labels.map((month) => ({
          key: month,
          header: month,
          width: 18,
        })),
      ],
      project.dashboard.sCurveChart.datasets.map((dataset) => ({
        label: dataset.amountData ? `${dataset.label} - مبلغ ریالی` : dataset.label,
        ...Object.fromEntries(
          project.dashboard.sCurveChart.labels.map((month, index) => [
            month,
            dataset.amountData?.[index] ?? dataset.data[index] ?? "",
          ]),
        ),
      })),
    );
  }

  if (tab === "financial") {
    addSheet(workbook, "BudgetRows", pairColumns(), pairRows(project.dashboard.budgetRows));
    addSheet(workbook, "DefinedCosts", pairColumns(), pairRows(project.dashboard.definedCosts));
    addSheet(workbook, "ActualCosts", pairColumns(), pairRows(project.dashboard.actualCosts));
    addSheet(workbook, "CostRows", pairColumns(), pairRows(project.dashboard.costRows));
    addSheet(workbook, "ContractRows", pairColumns(), pairRows(project.dashboard.contractRows));
  }

  await saveWorkbook(workbook, `${project.id}-${tab}.xlsx`);
}

export async function importTabExcel(
  file: File,
  tab: ReportingExcelTab,
  project: ProjectRecord,
) {
  const workbook = await readWorkbookFile(file);
  const nextProject = clone(project);

  if (tab === "general") {
    applyGeneralRows(
      nextProject,
      rowsFrom(workbook, ["General"], {
        [EXCEL_TEXT.key]: "key",
        [EXCEL_TEXT.label]: "label",
        [EXCEL_TEXT.value]: "value",
      }),
    );
  }

  if (tab === "progress") {
    const rows = rowsFrom(workbook, ["Progress"], {
      [EXCEL_TEXT.key]: "key",
      [EXCEL_TEXT.label]: "label",
      [EXCEL_TEXT.value]: "value",
    });
    const percent = rows.find((row) => row.key === "progressPercent")?.value;

    if (percent !== undefined) nextProject.dashboard.progress.percent = Number(percent) || 0;

    const sCurveRows = rowsFrom(workbook, ["SCurve"]);
    if (sCurveRows.length) {
      nextProject.dashboard.sCurveChart.datasets = nextProject.dashboard.sCurveChart.datasets.map(
        (dataset) => {
          const row = sCurveRows.find(
            (item) =>
              item.label === dataset.label ||
              item[EXCEL_TEXT.label] === dataset.label ||
              item.label === `${dataset.label} - مبلغ ریالی` ||
              item[EXCEL_TEXT.label] === `${dataset.label} - مبلغ ریالی`,
          );

          return row
            ? {
                ...dataset,
                amountData: dataset.amountData
                  ? nextProject.dashboard.sCurveChart.labels.map((month) =>
                      row[month] === "" ? null : Number(row[month]),
                    )
                  : undefined,
                data: nextProject.dashboard.sCurveChart.labels.map((month) =>
                  row[month] === "" ? null : Number(row[month]),
                ),
              }
            : dataset;
        },
      );
    }
  }

  if (tab === "financial") {
    applyPairRows(nextProject.dashboard.budgetRows, rowsFrom(workbook, ["BudgetRows"], pairMap()));
    applyPairRows(nextProject.dashboard.definedCosts, rowsFrom(workbook, ["DefinedCosts"], pairMap()));
    applyPairRows(nextProject.dashboard.actualCosts, rowsFrom(workbook, ["ActualCosts"], pairMap()));
    applyPairRows(nextProject.dashboard.costRows, rowsFrom(workbook, ["CostRows"], pairMap()));
    applyPairRows(nextProject.dashboard.contractRows, rowsFrom(workbook, ["ContractRows"], pairMap()));
  }

  return deriveProject(nextProject);
}
