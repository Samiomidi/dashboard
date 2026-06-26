import type ExcelJS from "exceljs";
import { initialDashboardData } from "../../data/dashboardData";
import type { DashboardData, PairRow, ProjectRecord } from "../../types/dashboard";
import { clone } from "../../utils/common";
import { deriveProject, normalizeAdminData } from "../dashboardDataService";
import { addDropdown, addSheet, listValidation } from "./excelWorkbook";
import { EXCEL_TEXT } from "./excelText";
import type { ExcelColumn, ExcelRow } from "./excelTypes";

const AMOUNT_SUFFIX = " - مبلغ ریالی";
const PERCENT_HELP = " - مقادیر را به صورت تجمعی و یک عدد از 0 تا 100 وارد کنید";
const RIAL_FORMAT = '#,##0 "ریال"';

export const BASE_PROJECT_COLUMNS: ExcelColumn[] = [
  { key: "order", header: EXCEL_TEXT.order, width: 10 },
  { key: "id", header: EXCEL_TEXT.id, width: 18 },
  { key: "name", header: EXCEL_TEXT.name, width: 34 },
  { key: "status", header: EXCEL_TEXT.status, width: 22 },
  { key: "clientType", header: EXCEL_TEXT.clientType, width: 22 },
  { key: "client", header: EXCEL_TEXT.client, width: 30 },
  { key: "manager", header: EXCEL_TEXT.manager, width: 24 },
  { key: "costCenterCode", header: EXCEL_TEXT.costCenter, width: 22 },
  { key: "contractFinancialType", header: EXCEL_TEXT.contractType, width: 22 },
  { key: "currencyType", header: EXCEL_TEXT.currency, width: 16 },
  { key: "startDate", header: EXCEL_TEXT.start, width: 18 },
  { key: "finishDate", header: EXCEL_TEXT.finish, width: 22 },
];

const REQUIRED_PROJECT_IMPORT_KEYS = [
  "id",
  "name",
  "status",
  "clientType",
  "client",
  "manager",
  "costCenterCode",
  "contractFinancialType",
  "currencyType",
] as const;

function valueOrFallback(value: unknown, fallback: unknown) {
  return value === undefined ? fallback : value;
}

function blankMissingNewProjectFields(project: ProjectRecord, row: ExcelRow) {
  REQUIRED_PROJECT_IMPORT_KEYS.forEach((key) => {
    if (row[key] !== undefined) return;
    (project as any)[key] = "";
  });

  if (row.id === undefined) project.dashboard.projectInfo[1][1] = "";
  if (row.client === undefined) project.dashboard.projectInfo[0][1] = "";
  if (row.manager === undefined) project.dashboard.projectInfo[2][1] = "";
  if (row.status === undefined) project.dashboard.projectStatus = "";
}

function parseOptionalNumber(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  const numberValue = Number(String(value).replace(/[,\s]/g, ""));
  return Number.isFinite(numberValue) ? numberValue : value;
}

function sCurveColumnKey(datasetIndex: number, monthIndex: number) {
  return `sCurve_${datasetIndex + 1}_${monthIndex + 1}`;
}

function sCurveHeader(dataset: ProjectRecord["dashboard"]["sCurveChart"]["datasets"][number], month: string) {
  const suffix = dataset.amountData ? AMOUNT_SUFFIX : PERCENT_HELP;
  return `S-Curve - ${dataset.label}${suffix} - ${month}`;
}

export function pairRows(rows: PairRow[]) {
  return rows.map(([label, value], index) => ({ order: index + 1, label, value }));
}

export function pairColumns(): ExcelColumn[] {
  return [
    { key: "order", header: EXCEL_TEXT.order, width: 10 },
    { key: "label", header: EXCEL_TEXT.label, width: 38 },
    { key: "value", header: EXCEL_TEXT.value, width: 28 },
  ];
}

export function pairMap() {
  return {
    [EXCEL_TEXT.order]: "order",
    [EXCEL_TEXT.label]: "label",
    [EXCEL_TEXT.value]: "value",
  };
}

export function applyPairRows(target: PairRow[], rows: ExcelRow[]) {
  rows.forEach((row) => {
    const index = Number(row.order) - 1;
    if (target[index]) target[index] = [row.label || target[index][0], row.value];
  });
}

export function pairKey(section: string, index: number) {
  return `${section}_${index + 1}`;
}

export function projectColumns(template: ProjectRecord) {
  const columns: ExcelColumn[] = [...BASE_PROJECT_COLUMNS];

  (["budgetRows", "definedCosts", "actualCosts", "costRows", "contractRows"] as const)
    .forEach((section) => {
      (template.dashboard[section] as PairRow[]).forEach(([label], index) => {
        columns.push({
          key: pairKey(section, index),
          header: `${section} - ${label}`,
          width: 28,
        });
      });
    });

  columns.push({ key: "progressPercent", header: `${EXCEL_TEXT.progressPercent}${PERCENT_HELP}`, width: 34 });

  template.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    template.dashboard.sCurveChart.labels.forEach((month, monthIndex) => {
      columns.push({
        key: sCurveColumnKey(datasetIndex, monthIndex),
        header: sCurveHeader(dataset, month),
        width: dataset.amountData ? 24 : 34,
      });
    });
  });

  return columns;
}

export function projectRow(project: ProjectRecord, index: number) {
  const row: ExcelRow = {
    order: index + 1,
    id: project.id,
    name: project.name,
    status: project.status,
    clientType: project.clientType,
    client: project.client,
    manager: project.manager,
    costCenterCode: project.costCenterCode,
    contractFinancialType: project.contractFinancialType ?? "",
    currencyType: project.currencyType ?? "",
    startDate: project.dashboard.projectInfo[4]?.[1] ?? "",
    finishDate: project.dashboard.projectInfo[3]?.[1] ?? "",
    progressPercent: project.dashboard.progress.percent,
  };

  (["budgetRows", "definedCosts", "actualCosts", "costRows", "contractRows"] as const)
    .forEach((section) => {
      (project.dashboard[section] as PairRow[]).forEach(([, value], itemIndex) => {
        row[pairKey(section, itemIndex)] = value;
      });
    });

  project.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    project.dashboard.sCurveChart.labels.forEach((_, monthIndex) => {
      row[sCurveColumnKey(datasetIndex, monthIndex)] = dataset.amountData?.[monthIndex] ?? dataset.data[monthIndex] ?? "";
    });
  });

  return row;
}

export function addProjectSheet(
  workbook: ExcelJS.Workbook,
  data: DashboardData,
  projects = data.projects,
) {
  const template = projects[0] ?? data.projects[0] ?? initialDashboardData.projects[0];
  const worksheet = addSheet(workbook, EXCEL_TEXT.projects, projectColumns(template), projects.map(projectRow));

  addDropdown(worksheet, "status", "=StatusesList");
  addDropdown(worksheet, "clientType", "=ClientTypesList");
  addDropdown(worksheet, "client", "=ClientsList");
  addDropdown(worksheet, "manager", "=ManagersList");
  addDropdown(worksheet, "costCenterCode", "=CostCentersList");
  addDropdown(worksheet, "contractFinancialType", `"${EXCEL_TEXT.contractList}"`);

  const progressColumn = worksheet.getColumn("progressPercent");
  progressColumn.numFmt = "0.##";
  for (let rowNumber = 2; rowNumber <= 1000; rowNumber += 1) {
    const cell = worksheet.getCell(rowNumber, Number(progressColumn.number));
    cell.numFmt = "0.##";
    cell.dataValidation = {
      type: "decimal",
      operator: "between",
      allowBlank: true,
      formulae: [0, 100],
      showErrorMessage: true,
      errorTitle: EXCEL_TEXT.invalidTitle,
      error: "مقادیر درصدی باید عددی بین 0 تا 100 باشند.",
    } as any;
  }

  template.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    template.dashboard.sCurveChart.labels.forEach((_, monthIndex) => {
      const column = worksheet.getColumn(sCurveColumnKey(datasetIndex, monthIndex));
      column.numFmt = dataset.amountData ? RIAL_FORMAT : "0.##";
      for (let rowNumber = 2; rowNumber <= 1000; rowNumber += 1) {
        const cell = worksheet.getCell(rowNumber, Number(column.number));
        cell.numFmt = dataset.amountData ? RIAL_FORMAT : "0.##";
        cell.dataValidation = {
          type: dataset.amountData ? "whole" : "decimal",
          operator: "between",
          allowBlank: true,
          formulae: dataset.amountData ? [0, 999999999999999] : [0, 100],
          showErrorMessage: true,
          errorTitle: EXCEL_TEXT.invalidTitle,
          error: dataset.amountData
            ? "برای مبلغ هزینه واقعی فقط عدد ریالی معتبر وارد کنید."
            : "مقادیر درصدی باید عددی بین 0 تا 100 باشند.",
        } as any;
      }
    });
  });

  return worksheet;
}

export function buildAdminProject(row: Record<string, any>, template?: ProjectRecord) {
  const base = template ?? initialDashboardData.projects[0];
  const project = clone(base);

  project.id = valueOrFallback(row.id, base.id) as string;
  project.name = valueOrFallback(row.name, base.name) as string;
  project.status = valueOrFallback(row.status, base.status) as string;
  project.clientType = valueOrFallback(row.clientType, base.clientType) as string;
  project.client = valueOrFallback(row.client, base.client) as string;
  project.manager = valueOrFallback(row.manager, base.manager) as string;
  project.costCenterCode = valueOrFallback(row.costCenterCode, base.costCenterCode) as string;
  project.contractFinancialType = valueOrFallback(row.contractFinancialType, base.contractFinancialType ?? "") as string;
  project.currencyType = valueOrFallback(row.currencyType, base.currencyType ?? "") as string;
  project.dashboard.projectInfo[0][1] = project.client;
  project.dashboard.projectInfo[1][1] = project.id;
  project.dashboard.projectInfo[2][1] = project.manager;
  project.dashboard.projectInfo[3][1] = valueOrFallback(row.finishDate, project.dashboard.projectInfo[3][1]) as string;
  project.dashboard.projectInfo[4][1] = valueOrFallback(row.startDate, project.dashboard.projectInfo[4][1]) as string;
  project.dashboard.projectStatus = project.status;

  return project;
}

export function applyProjectRow(row: ExcelRow, template: ProjectRecord, existing?: ProjectRecord) {
  const project = buildAdminProject(row, existing ?? template);

  if (!existing) {
    blankMissingNewProjectFields(project, row);
  }

  (["budgetRows", "definedCosts", "actualCosts", "costRows", "contractRows"] as const)
    .forEach((section) => {
      project.dashboard[section] = project.dashboard[section].map(([label, current], index) => [
        label,
        row[pairKey(section, index)] ?? current,
      ]);
    });

  if (row.progressPercent !== undefined) {
    project.dashboard.progress.percent = parseOptionalNumber(row.progressPercent) as any;
  }

  project.dashboard.sCurveChart.datasets = project.dashboard.sCurveChart.datasets.map(
    (dataset, datasetIndex) => ({
      ...dataset,
      amountData: dataset.amountData
        ? project.dashboard.sCurveChart.labels.map((_, monthIndex) =>
            parseOptionalNumber(row[sCurveColumnKey(datasetIndex, monthIndex)]) as any,
          )
        : undefined,
      data: project.dashboard.sCurveChart.labels.map((_, monthIndex) =>
        dataset.amountData
          ? dataset.data[monthIndex]
          : parseOptionalNumber(row[sCurveColumnKey(datasetIndex, monthIndex)]) as any,
      ),
    }),
  );

  return deriveProject(project);
}

export function referenceDataForProject(project: ProjectRecord) {
  const data = normalizeAdminData(clone(initialDashboardData));
  data.projects = [project, ...data.projects.filter((item) => item.id !== project.id)];
  return normalizeAdminData(data);
}

export function generalRows(project: ProjectRecord) {
  return [
    { key: "name", label: EXCEL_TEXT.name, value: project.name },
    { key: "id", label: EXCEL_TEXT.id, value: project.id },
    { key: "status", label: EXCEL_TEXT.status, value: project.status },
    { key: "clientType", label: EXCEL_TEXT.clientType, value: project.clientType },
    { key: "client", label: EXCEL_TEXT.client, value: project.client },
    { key: "manager", label: EXCEL_TEXT.manager, value: project.manager },
    { key: "costCenterCode", label: EXCEL_TEXT.costCenter, value: project.costCenterCode },
    { key: "contractFinancialType", label: EXCEL_TEXT.contractType, value: project.contractFinancialType ?? "" },
    { key: "currencyType", label: EXCEL_TEXT.currency, value: project.currencyType ?? "" },
    { key: "startDate", label: EXCEL_TEXT.start, value: project.dashboard.projectInfo[4]?.[1] ?? "" },
    { key: "finishDate", label: EXCEL_TEXT.finish, value: project.dashboard.projectInfo[3]?.[1] ?? "" },
  ];
}

export function applyGeneralRows(project: ProjectRecord, rows: ExcelRow[]) {
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));

  if (values.name !== undefined) project.name = values.name;
  if (values.id !== undefined) {
    project.id = values.id;
    project.dashboard.projectInfo[1][1] = values.id;
  }
  if (values.status !== undefined) {
    project.status = values.status;
    project.dashboard.projectStatus = values.status;
  }
  if (values.clientType !== undefined) project.clientType = values.clientType;
  if (values.client !== undefined) {
    project.client = values.client;
    project.dashboard.projectInfo[0][1] = values.client;
  }
  if (values.manager !== undefined) {
    project.manager = values.manager;
    project.dashboard.projectInfo[2][1] = values.manager;
  }
  if (values.costCenterCode !== undefined) project.costCenterCode = values.costCenterCode;
  if (values.contractFinancialType !== undefined) project.contractFinancialType = values.contractFinancialType;
  if (values.currencyType !== undefined) project.currencyType = values.currencyType;
  if (values.startDate !== undefined) project.dashboard.projectInfo[4][1] = values.startDate;
  if (values.finishDate !== undefined) project.dashboard.projectInfo[3][1] = values.finishDate;
}

export function addGeneralDropdowns(worksheet: ExcelJS.Worksheet) {
  const keyColumn = worksheet.getColumn("key");
  const valueColumn = worksheet.getColumn("value");

  for (let rowNumber = 2; rowNumber <= 80; rowNumber += 1) {
    const key = String(worksheet.getCell(rowNumber, Number(keyColumn.number)).value ?? "");
    const cell = worksheet.getCell(rowNumber, Number(valueColumn.number));

    if (key === "status") cell.dataValidation = listValidation("=StatusesList") as any;
    if (key === "clientType") cell.dataValidation = listValidation("=ClientTypesList") as any;
    if (key === "client") cell.dataValidation = listValidation("=ClientsList") as any;
    if (key === "manager") cell.dataValidation = listValidation("=ManagersList") as any;
    if (key === "costCenterCode") cell.dataValidation = listValidation("=CostCentersList") as any;
    if (key === "contractFinancialType") {
      cell.dataValidation = listValidation(`"${EXCEL_TEXT.contractList}"`) as any;
    }
  }
}
