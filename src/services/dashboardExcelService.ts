import ExcelJS from "exceljs";
import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData, PairRow, ProjectRecord } from "../types/dashboard";
import { clone, uniqueValues } from "../utils/common";
import {
  deriveProject,
  getClientTypeMap,
  getFilterOptions,
  normalizeAdminData,
  setFilterGroupOptions,
  setFilterOptions,
} from "./dashboardDataService";

type SheetRow = Record<string, any>;
type AdminTab = "clients" | "clientTypes" | "statuses" | "managers" | "costCenters" | "projects";

function fa(value: string) {
  return new TextDecoder().decode(
    Uint8Array.from(atob(value), (char) => char.charCodeAt(0)),
  );
}

const T = {
  projects: fa("2b7YsdmI2pjZh+KAjNmH2Kcg2Ygg2KrYrti124zYteKAjNmH2Kc="),
  clients: fa("2qnYp9ix2YHYsdmF2KfZh9in"),
  clientTypes: fa("2YbZiNi5INqp2KfYsdmB2LHZhdin"),
  statuses: fa("2YjYtti524zYquKAjNmH2KfbjCDaqdmE2KfZhg=="),
  managers: fa("2YXYr9uM2LHYp9mGINm+2LHZiNqY2Yc="),
  costCenters: fa("2YXYsdin2qnYsiDZh9iy24zZhtmH"),
  order: fa("2LHYr9uM2YE="),
  id: fa("2qnYryDZvtix2YjamNmH"),
  name: fa("2YbYp9mFINm+2LHZiNqY2Yc="),
  status: fa("2YjYtti524zYqiDZvtix2YjamNmH"),
  clientType: fa("2YbZiNi5INqp2KfYsdmB2LHZhdin"),
  client: fa("2qnYp9ix2YHYsdmF2Kc="),
  manager: fa("2YXYr9uM2LEg2b7YsdmI2pjZhw=="),
  costCenterCode: fa("2qnYryDZhdix2qnYsiDZh9iy24zZhtmH"),
  contractFinancialType: fa("2YbZiNi5INmF2KfZhNuMINmC2LHYp9ix2K/Yp9iv"),
  currencyType: fa("2YbZiNi5INin2LHYsg=="),
  startDate: fa("2KrYp9ix24zYriDYtNix2YjYuQ=="),
  finishDate: fa("2KrYp9ix24zYriDZvtin24zYp9mGINio2LHZhtin2YXZh+KAjNin24w="),
  budget: fa("2KjZiNiv2KzZhw=="),
  definedBudget: fa("2KjZiNiv2KzZhyDYqti52LHbjNmB4oCM2LTYr9mH"),
  actualCost: fa("2YfYstuM2YbZhyDYp9mG2KzYp9mF4oCM2LTYr9mH"),
  costRows: fa("2YfYstuM2YbZh+KAjNmH2Kcg2Ygg2LXZiNix2KrigIzZiNi22LnbjNiq4oCM2YfYpw=="),
  contractRows: fa("2KfYt9mE2KfYudin2Kog2YLYsdin2LHYr9in2K8="),
  budgetEquivalent: fa("2YXYudin2K/ZhCDYsduM2KfZhNuMINqp2YQg2KjZiNiv2KzZhw=="),
  budgetRemaining: fa("2KjYp9mC24zigIzZhdin2YbYr9mHINio2YjYr9is2Yc="),
  costToBudgetSpent: fa("2YXZgtiv2KfYsSDZh9iy24zZhtmH4oCM2LTYr9mHINiv2LEg2YbZhdmI2K/Yp9ixINmH2LLbjNmG2Ycv2KjZiNiv2KzZhw=="),
  costToBudgetRemaining: fa("2YXZgtiv2KfYsSDYqNin2YLbjOKAjNmF2KfZhtiv2Ycg2K/YsSDZhtmF2YjYr9in2LEg2YfYstuM2YbZhy/YqNmI2K/YrNmH"),
  budgetUsage: fa("2K/Ysdi12K8g2KjZiNiv2KzZhyDZhdi12LHZgeKAjNi02K/Zhw=="),
  progressPercent: fa("2b7bjNi02LHZgdiqINqp2YQ="),
  key: fa("2qnZhNuM2K8="),
  label: fa("2LnZhtmI2KfZhg=="),
  value: fa("2YXZgtiv2KfYsQ=="),
  progressReal: fa("2K/Ysdi12K8g2b7bjNi02LHZgdiqINmI2KfZgti524w="),
  invalidValue: fa("2YXZgtiv2KfYsSDZhtin2YXYudiq2KjYsQ=="),
  invalidMessage: fa("2YTYt9mB2KfZiyDZhdmC2K/Yp9ixINix2Kcg2KfYsiDZhNuM2LPYqiDZhdis2KfYsiDYp9mG2KrYrtin2Kgg2qnZhtuM2K8u"),
  contractTypes: fa("2LHbjNin2YTbjCzYp9ix2LLbjCzYsduM2KfZhNuM2Iwg2KfYsdiy24w="),
  completeFile: fa("ZGFzaGJvYXJkLWNvbXBsZXRlLWRhdGEueGxzeA=="),
};

const LEGACY_SHEETS = {
  projects: "Projects",
  clients: "Clients",
  clientTypes: "ClientTypes",
  statuses: "StatusOptions",
  managers: "ProjectManagers",
  costCenters: "CostCenters",
};

const BASE_PROJECT_COLUMNS = [
  { key: "order", header: T.order, width: 10 },
  { key: "id", header: T.id, width: 18 },
  { key: "name", header: T.name, width: 36 },
  { key: "status", header: T.status, width: 22 },
  { key: "clientType", header: T.clientType, width: 22 },
  { key: "client", header: T.client, width: 30 },
  { key: "manager", header: T.manager, width: 24 },
  { key: "costCenterCode", header: T.costCenterCode, width: 22 },
  { key: "contractFinancialType", header: T.contractFinancialType, width: 22 },
  { key: "currencyType", header: T.currencyType, width: 16 },
  { key: "startDate", header: T.startDate, width: 18 },
  { key: "finishDate", header: T.finishDate, width: 22 },
];

function cellValue(value: ExcelJS.CellValue) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if ("text" in value) return String(value.text ?? "");
    if ("result" in value) return String(value.result ?? "");
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join("");
    }
  }
  return String(value);
}

function columnHeaderMap(columns: Array<{ key: string; header: string }>) {
  return Object.fromEntries(columns.map((column) => [column.header, column.key]));
}

function readWorksheetRows(
  workbook: ExcelJS.Workbook,
  sheetNames: string[],
  headerMap: Record<string, string> = {},
): SheetRow[] {
  const sheet = sheetNames
    .map((sheetName) => workbook.getWorksheet(sheetName))
    .find(Boolean);

  if (!sheet) return [];

  const headerRow = sheet.getRow(1);
  const headers = headerRow.values as ExcelJS.CellValue[];
  const keys = headers.map((header) => {
    const headerText = cellValue(header);
    return headerMap[headerText] ?? headerText;
  });

  const rows: SheetRow[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const item: SheetRow = {};
    let hasValue = false;

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const key = keys[colNumber];
      if (!key) return;
      const value = cellValue(cell.value);
      item[key] = value;
      if (value !== "") hasValue = true;
    });

    if (hasValue) rows.push(item);
  });

  return rows;
}

async function loadWorkbook(file: File) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load((await file.arrayBuffer()) as any);
  return workbook;
}

async function saveWorkbook(workbook: ExcelJS.Workbook, fileName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function setupSheet(sheet: ExcelJS.Worksheet, columns: Array<{ key: string; header: string; width: number }>) {
  sheet.views = [{ rightToLeft: true, state: "frozen", ySplit: 1 }];
  sheet.columns = columns;
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle" };
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };
}

function addRowsSheet(
  workbook: ExcelJS.Workbook,
  name: string,
  columns: Array<{ key: string; header: string; width: number }>,
  rows: SheetRow[],
) {
  const sheet = workbook.addWorksheet(name);
  setupSheet(sheet, columns);
  sheet.addRows(rows);
  return sheet;
}

function addDefinedName(workbook: ExcelJS.Workbook, name: string, range: string) {
  workbook.definedNames.add(range, name);
}

function addDropdown(
  sheet: ExcelJS.Worksheet,
  columnKey: string,
  formula: string,
  fromRow = 2,
  toRow = 1000,
) {
  const column = sheet.getColumn(columnKey);
  for (let rowNumber = fromRow; rowNumber <= toRow; rowNumber += 1) {
    sheet.getCell(rowNumber, Number(column.number)).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [formula],
      showErrorMessage: true,
      errorTitle: T.invalidValue,
      error: T.invalidMessage,
    };
  }
}

function addReferenceSheets(workbook: ExcelJS.Workbook, data: DashboardData) {
  const clientTypeRows = optionRows(getFilterOptions(data, "clientType"));
  const statusRows = optionRows(getFilterOptions(data, "status"));
  const clients = clientRows(data);
  const managerRows = optionRows(data.filters.projectManagers);
  const costCenterRows = optionRows(data.filters.costCenterCodes);

  const clientTypesSheet = addRowsSheet(
    workbook,
    T.clientTypes,
    [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.clientType, width: 28 },
    ],
    clientTypeRows,
  );

  const clientsSheet = addRowsSheet(
    workbook,
    T.clients,
    [
      { key: "order", header: T.order, width: 10 },
      { key: "name", header: T.client, width: 36 },
      { key: "type", header: T.clientType, width: 28 },
    ],
    clients,
  );

  const statusesSheet = addRowsSheet(
    workbook,
    T.statuses,
    [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.status, width: 28 },
    ],
    statusRows,
  );

  const managersSheet = addRowsSheet(
    workbook,
    T.managers,
    [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.manager, width: 30 },
    ],
    managerRows,
  );

  const costCentersSheet = addRowsSheet(
    workbook,
    T.costCenters,
    [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.costCenterCode, width: 30 },
    ],
    costCenterRows,
  );

  addDefinedName(workbook, "ClientTypesList", `'${T.clientTypes}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "ClientsList", `'${T.clients}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "StatusesList", `'${T.statuses}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "ManagersList", `'${T.managers}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "CostCentersList", `'${T.costCenters}'!$B$2:$B$1048576`);

  addDropdown(clientsSheet, "type", "=ClientTypesList");

  return {
    clientTypesSheet,
    clientsSheet,
    statusesSheet,
    managersSheet,
    costCentersSheet,
  };
}

function optionRows(options: string[] = []) {
  return uniqueValues(options).map((value, index) => ({ order: index + 1, value }));
}

function readOptions(rows: SheetRow[]) {
  return uniqueValues(rows.map((row) => row.value ?? row.name).filter(Boolean));
}

function clientRows(data: DashboardData) {
  const clientTypeMap = getClientTypeMap(data);
  return getFilterOptions(data, "client").map((client, index) => ({
    order: index + 1,
    name: client,
    type: clientTypeMap[client] ?? "",
  }));
}

function pairRows(rows: PairRow[]) {
  return rows.map(([label, value], index) => ({
    order: index + 1,
    label,
    value,
  }));
}

function applyPairRows(targetRows: PairRow[], rows: SheetRow[]) {
  rows.forEach((row) => {
    const index = Number(row.order) - 1;
    if (targetRows[index]) {
      targetRows[index] = [row.label || targetRows[index][0], row.value];
    }
  });
}

function generalRows(project: ProjectRecord) {
  return [
    { key: "name", label: T.name, value: project.name },
    { key: "id", label: T.id, value: project.id },
    { key: "status", label: T.status, value: project.status },
    { key: "clientType", label: T.clientType, value: project.clientType },
    { key: "client", label: T.client, value: project.client },
    { key: "manager", label: T.manager, value: project.manager },
    { key: "costCenterCode", label: T.costCenterCode, value: project.costCenterCode },
    { key: "contractFinancialType", label: T.contractFinancialType, value: project.contractFinancialType ?? "" },
    { key: "currencyType", label: T.currencyType, value: project.currencyType ?? "" },
    { key: "startDate", label: T.startDate, value: project.dashboard.projectInfo[4]?.[1] ?? "" },
    { key: "finishDate", label: T.finishDate, value: project.dashboard.projectInfo[3]?.[1] ?? "" },
  ];
}

function applyGeneralRows(project: ProjectRecord, rows: SheetRow[]) {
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
  if (values.client !== undefined) {
    project.client = values.client;
    project.dashboard.projectInfo[0][1] = values.client;
  }
  if (values.clientType !== undefined) project.clientType = values.clientType;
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

function makePairColumnKey(prefix: string, index: number) {
  return `${prefix}_${index + 1}`;
}

function makePairColumnHeader(prefix: string, label: string) {
  return `${prefix} - ${label}`;
}

function makeSCurveColumnKey(datasetIndex: number, monthIndex: number) {
  return `sCurve_${datasetIndex + 1}_${monthIndex + 1}`;
}

function makeSCurveColumnHeader(datasetLabel: string, month: string) {
  return `S-Curve - ${datasetLabel} - ${month}`;
}

function getProjectSheetColumns(template: ProjectRecord) {
  const columns = [...BASE_PROJECT_COLUMNS];

  template.dashboard.budgetRows.forEach(([label], index) => {
    columns.push({ key: makePairColumnKey("budgetRows", index), header: makePairColumnHeader(T.budget, label), width: 28 });
  });
  template.dashboard.definedCosts.forEach(([label], index) => {
    columns.push({ key: makePairColumnKey("definedCosts", index), header: makePairColumnHeader(T.definedBudget, label), width: 28 });
  });
  template.dashboard.actualCosts.forEach(([label], index) => {
    columns.push({ key: makePairColumnKey("actualCosts", index), header: makePairColumnHeader(T.actualCost, label), width: 28 });
  });
  template.dashboard.costRows.forEach(([label], index) => {
    columns.push({ key: makePairColumnKey("costRows", index), header: makePairColumnHeader(T.costRows, label), width: 32 });
  });
  template.dashboard.contractRows.forEach(([label], index) => {
    columns.push({ key: makePairColumnKey("contractRows", index), header: makePairColumnHeader(T.contractRows, label), width: 32 });
  });

  columns.push(
    { key: "budgetEquivalent", header: T.budgetEquivalent, width: 26 },
    { key: "budgetRemaining", header: T.budgetRemaining, width: 26 },
    { key: "costToBudgetSpent", header: T.costToBudgetSpent, width: 34 },
    { key: "costToBudgetRemaining", header: T.costToBudgetRemaining, width: 34 },
    { key: "budgetUsage", header: T.budgetUsage, width: 24 },
    { key: "progressPercent", header: T.progressPercent, width: 18 },
  );

  template.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    template.dashboard.sCurveChart.labels.forEach((month, monthIndex) => {
      columns.push({
        key: makeSCurveColumnKey(datasetIndex, monthIndex),
        header: makeSCurveColumnHeader(dataset.label, month),
        width: 24,
      });
    });
  });

  return columns;
}

function projectToFullRow(project: ProjectRecord, index: number) {
  const row: SheetRow = {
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
    budgetEquivalent: project.dashboard.budgetEquivalent?.[1] ?? "",
    budgetRemaining: project.dashboard.budgetRemaining?.[1] ?? "",
    costToBudgetSpent: project.dashboard.costToBudgetChart?.data?.[0] ?? "",
    costToBudgetRemaining: project.dashboard.costToBudgetChart?.data?.[1] ?? "",
    budgetUsage: project.dashboard.budgetUsageChart?.data?.[0] ?? "",
    progressPercent: project.dashboard.progress?.percent ?? "",
  };

  project.dashboard.budgetRows.forEach(([, value], index) => {
    row[makePairColumnKey("budgetRows", index)] = value;
  });
  project.dashboard.definedCosts.forEach(([, value], index) => {
    row[makePairColumnKey("definedCosts", index)] = value;
  });
  project.dashboard.actualCosts.forEach(([, value], index) => {
    row[makePairColumnKey("actualCosts", index)] = value;
  });
  project.dashboard.costRows.forEach(([, value], index) => {
    row[makePairColumnKey("costRows", index)] = value;
  });
  project.dashboard.contractRows.forEach(([, value], index) => {
    row[makePairColumnKey("contractRows", index)] = value;
  });
  project.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    project.dashboard.sCurveChart.labels.forEach((_, monthIndex) => {
      row[makeSCurveColumnKey(datasetIndex, monthIndex)] =
        dataset.data[monthIndex] ?? "";
    });
  });

  return row;
}

function applyFullRowToProject(row: SheetRow, template: ProjectRecord, existing?: ProjectRecord) {
  const project = buildAdminProject(row, existing ?? template);

  function applySection(
    sectionKey: "budgetRows" | "definedCosts" | "actualCosts" | "costRows" | "contractRows",
  ) {
    project.dashboard[sectionKey] = project.dashboard[sectionKey].map(
      ([label, currentValue], index) => {
        const value = row[makePairColumnKey(sectionKey, index)];
        return [label, value !== undefined ? String(value ?? "") : currentValue];
      },
    );
  }

  applySection("budgetRows");
  applySection("definedCosts");
  applySection("actualCosts");
  applySection("costRows");
  applySection("contractRows");

  if (row.budgetEquivalent !== undefined) project.dashboard.budgetEquivalent[1] = String(row.budgetEquivalent ?? "");
  if (row.budgetRemaining !== undefined) project.dashboard.budgetRemaining[1] = String(row.budgetRemaining ?? "");
  if (row.costToBudgetSpent !== undefined) project.dashboard.costToBudgetChart.data[0] = Number(row.costToBudgetSpent) || 0;
  if (row.costToBudgetRemaining !== undefined) project.dashboard.costToBudgetChart.data[1] = Number(row.costToBudgetRemaining) || 0;
  if (row.budgetUsage !== undefined) {
    project.dashboard.budgetUsageChart.data[0] = Number(row.budgetUsage) || 0;
    project.dashboard.budgetUsageChart.data[1] = Math.max(0, 100 - project.dashboard.budgetUsageChart.data[0]);
  }
  if (row.progressPercent !== undefined) project.dashboard.progress.percent = Number(row.progressPercent) || 0;

  project.dashboard.sCurveChart.datasets = project.dashboard.sCurveChart.datasets.map(
    (dataset, datasetIndex) => ({
      ...dataset,
      data: project.dashboard.sCurveChart.labels.map((_, monthIndex) => {
        const value = row[makeSCurveColumnKey(datasetIndex, monthIndex)];
        return value === "" || value === undefined || value === null ? null : Number(value);
      }),
    }),
  );

  return deriveProject(project);
}

function addProjectSheet(workbook: ExcelJS.Workbook, data: DashboardData, projects = data.projects) {
  const template = projects[0] ?? data.projects[0] ?? initialDashboardData.projects[0];
  const columns = getProjectSheetColumns(template);
  const sheet = addRowsSheet(
    workbook,
    T.projects,
    columns,
    projects.map(projectToFullRow),
  );

  addDropdown(sheet, "status", "=StatusesList");
  addDropdown(sheet, "clientType", "=ClientTypesList");
  addDropdown(sheet, "client", "=ClientsList");
  addDropdown(sheet, "manager", "=ManagersList");
  addDropdown(sheet, "costCenterCode", "=CostCentersList");
  addDropdown(sheet, "contractFinancialType", `"${T.contractTypes}"`);

  return { sheet, columns };
}

function referenceDataForProject(project: ProjectRecord): DashboardData {
  const data = normalizeAdminData(clone(initialDashboardData));
  data.projects = uniqueValues([project.id]).length ? uniqueProjects([project, ...data.projects]) : data.projects;
  return normalizeAdminData(data);
}

function uniqueProjects(projects: ProjectRecord[]) {
  const map = new Map<string, ProjectRecord>();
  projects.forEach((project) => map.set(project.id, project));
  return Array.from(map.values());
}

function addGeneralDropdowns(sheet: ExcelJS.Worksheet) {
  const keyColumn = sheet.getColumn("key");
  const valueColumn = sheet.getColumn("value");
  for (let rowNumber = 2; rowNumber <= 80; rowNumber += 1) {
    const key = String(sheet.getCell(rowNumber, Number(keyColumn.number)).value ?? "");
    const valueCell = sheet.getCell(rowNumber, Number(valueColumn.number));
    if (key === "status") valueCell.dataValidation = listValidation("=StatusesList");
    if (key === "clientType") valueCell.dataValidation = listValidation("=ClientTypesList");
    if (key === "client") valueCell.dataValidation = listValidation("=ClientsList");
    if (key === "manager") valueCell.dataValidation = listValidation("=ManagersList");
    if (key === "costCenterCode") valueCell.dataValidation = listValidation("=CostCentersList");
    if (key === "contractFinancialType") valueCell.dataValidation = listValidation(`"${T.contractTypes}"`);
  }
}

function listValidation(formula: string) {
  return {
    type: "list",
    allowBlank: true,
    formulae: [formula],
    showErrorMessage: true,
    errorTitle: T.invalidValue,
    error: T.invalidMessage,
  };
}\n
function sectionRows(data: DashboardData, section: string) {
  const rows: Record<string, SheetRow[]> = {
    clients: clientRows(data),
    clientTypes: optionRows(getFilterOptions(data, "clientType")),
    statuses: optionRows(getFilterOptions(data, "status")),
    managers: optionRows(data.filters.projectManagers),
    costCenters: optionRows(data.filters.costCenterCodes),
    projects: data.projects.map(projectToFullRow),
  };
  return rows[section] ?? [];
}

function sectionSheetName(section: string) {
  const map: Record<string, string> = {
    clients: T.clients,
    clientTypes: T.clientTypes,
    statuses: T.statuses,
    managers: T.managers,
    costCenters: T.costCenters,
    projects: T.projects,
  };
  return map[section] ?? section;
}

function sectionColumns(section: string, template: ProjectRecord) {
  if (section === "clients") {
    return [
      { key: "order", header: T.order, width: 10 },
      { key: "name", header: T.client, width: 36 },
      { key: "type", header: T.clientType, width: 28 },
    ];
  }
  if (section === "clientTypes") {
    return [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.clientType, width: 28 },
    ];
  }
  if (section === "statuses") {
    return [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.status, width: 28 },
    ];
  }
  if (section === "managers") {
    return [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.manager, width: 30 },
    ];
  }
  if (section === "costCenters") {
    return [
      { key: "order", header: T.order, width: 10 },
      { key: "value", header: T.costCenterCode, width: 30 },
    ];
  }
  return getProjectSheetColumns(template);
}

export function buildAdminProject(row: Record<string, any>, template?: ProjectRecord) {
  const base = template ?? initialDashboardData.projects[0];
  const project = clone(base);
  project.id = row.id || base.id;
  project.name = row.name || base.name;
  project.status = row.status || base.status;
  project.clientType = row.clientType || base.clientType;
  project.client = row.client || base.client;
  project.manager = row.manager || base.manager;
  project.costCenterCode = row.costCenterCode || base.costCenterCode;
  project.contractFinancialType = row.contractFinancialType || base.contractFinancialType || "";
  project.currencyType = row.currencyType || base.currencyType || "";
  project.dashboard.projectInfo[0][1] = project.client;
  project.dashboard.projectInfo[1][1] = project.id;
  project.dashboard.projectInfo[2][1] = project.manager;
  project.dashboard.projectInfo[3][1] = row.finishDate || project.dashboard.projectInfo[3][1];
  project.dashboard.projectInfo[4][1] = row.startDate || project.dashboard.projectInfo[4][1];
  project.dashboard.projectStatus = project.status;
  return project;
}

export async function downloadTabExcel(
  project: ProjectRecord,
  tab: "general" | "progress" | "financial",
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Turbotec Dashboard";
  const referenceData = referenceDataForProject(project);

  if (tab === "general") {
    addReferenceSheets(workbook, referenceData);
    const sheet = addRowsSheet(
      workbook,
      "General",
      [
        { key: "key", header: T.key, width: 24 },
        { key: "label", header: T.label, width: 32 },
        { key: "value", header: T.value, width: 36 },
      ],
      generalRows(project),
    );
    addGeneralDropdowns(sheet);
  }

  if (tab === "progress") {
    addRowsSheet(
      workbook,
      "Progress",
      [
        { key: "key", header: T.key, width: 28 },
        { key: "label", header: T.label, width: 32 },
        { key: "value", header: T.value, width: 20 },
      ],
      [{ key: "progressPercent", label: T.progressReal, value: project.dashboard.progress.percent }],
    );
    addRowsSheet(
      workbook,
      "SCurve",
      [
        { key: "label", header: T.label, width: 28 },
        ...project.dashboard.sCurveChart.labels.map((month) => ({
          key: month,
          header: month,
          width: 18,
        })),
      ],
      project.dashboard.sCurveChart.datasets.map((dataset) => ({
        label: dataset.label,
        ...Object.fromEntries(
          project.dashboard.sCurveChart.labels.map((month, index) => [
            month,
            dataset.data[index] ?? "",
          ]),
        ),
      })),
    );
  }

  if (tab === "financial") {
    addRowsSheet(workbook, "BudgetRows", pairColumns(), pairRows(project.dashboard.budgetRows));
    addRowsSheet(workbook, "DefinedCosts", pairColumns(), pairRows(project.dashboard.definedCosts));
    addRowsSheet(workbook, "ActualCosts", pairColumns(), pairRows(project.dashboard.actualCosts));
    addRowsSheet(workbook, "CostRows", pairColumns(), pairRows(project.dashboard.costRows));
    addRowsSheet(workbook, "ContractRows", pairColumns(), pairRows(project.dashboard.contractRows));
    addRowsSheet(
      workbook,
      "Summary",
      [
        { key: "key", header: T.key, width: 30 },
        { key: "label", header: T.label, width: 42 },
        { key: "value", header: T.value, width: 26 },
      ],
      [
        { key: "budgetEquivalent", label: project.dashboard.budgetEquivalent[0], value: project.dashboard.budgetEquivalent[1] },
        { key: "budgetRemaining", label: project.dashboard.budgetRemaining[0], value: project.dashboard.budgetRemaining[1] },
        { key: "costToBudgetSpent", label: T.costToBudgetSpent, value: project.dashboard.costToBudgetChart.data[0] },
        { key: "costToBudgetRemaining", label: T.costToBudgetRemaining, value: project.dashboard.costToBudgetChart.data[1] },
        { key: "budgetUsage", label: T.budgetUsage, value: project.dashboard.budgetUsageChart.data[0] },
      ],
    );
  }

  await saveWorkbook(workbook, `${project.id}-${tab}.xlsx`);
}

function pairColumns() {
  return [
    { key: "order", header: T.order, width: 10 },
    { key: "label", header: T.label, width: 38 },
    { key: "value", header: T.value, width: 28 },
  ];
}

export async function importTabExcel(
  file: File,
  tab: "general" | "progress" | "financial",
  project: ProjectRecord,
) {
  const workbook = await loadWorkbook(file);
  const next = clone(project);

  if (tab === "general") {
    const rows = readWorksheetRows(workbook, ["General"], {
      [T.key]: "key",
      [T.label]: "label",
      [T.value]: "value",
    });
    applyGeneralRows(next, rows);
  }

  if (tab === "progress") {
    const progressRows = readWorksheetRows(workbook, ["Progress"], {
      [T.key]: "key",
      [T.label]: "label",
      [T.value]: "value",
    });
    const progressPercent = progressRows.find((row) => row.key === "progressPercent")?.value;
    if (progressPercent !== undefined) next.dashboard.progress.percent = Number(progressPercent) || 0;

    const sCurveRows = readWorksheetRows(workbook, ["SCurve"]);
    if (sCurveRows.length) {
      next.dashboard.sCurveChart.datasets = next.dashboard.sCurveChart.datasets.map((dataset) => {
        const row = sCurveRows.find((item) => item.label === dataset.label || item[T.label] === dataset.label);
        return row
          ? {
              ...dataset,
              data: next.dashboard.sCurveChart.labels.map((month) =>
                row[month] === "" ? null : Number(row[month]),
              ),
            }
          : dataset;
      });
    }
  }

  if (tab === "financial") {
    applyPairRows(next.dashboard.budgetRows, readWorksheetRows(workbook, ["BudgetRows"], pairHeaderMap()));
    applyPairRows(next.dashboard.definedCosts, readWorksheetRows(workbook, ["DefinedCosts"], pairHeaderMap()));
    applyPairRows(next.dashboard.actualCosts, readWorksheetRows(workbook, ["ActualCosts"], pairHeaderMap()));
    applyPairRows(next.dashboard.costRows, readWorksheetRows(workbook, ["CostRows"], pairHeaderMap()));
    applyPairRows(next.dashboard.contractRows, readWorksheetRows(workbook, ["ContractRows"], pairHeaderMap()));

    const summary = readWorksheetRows(workbook, ["Summary"], {
      [T.key]: "key",
      [T.label]: "label",
      [T.value]: "value",
    });
    const byKey = Object.fromEntries(summary.map((row) => [row.key, row.value]));
    if (byKey.budgetEquivalent !== undefined) next.dashboard.budgetEquivalent[1] = byKey.budgetEquivalent;
    if (byKey.budgetRemaining !== undefined) next.dashboard.budgetRemaining[1] = byKey.budgetRemaining;
    if (byKey.costToBudgetSpent !== undefined) next.dashboard.costToBudgetChart.data[0] = Number(byKey.costToBudgetSpent) || 0;
    if (byKey.costToBudgetRemaining !== undefined) next.dashboard.costToBudgetChart.data[1] = Number(byKey.costToBudgetRemaining) || 0;
    if (byKey.budgetUsage !== undefined) {
      next.dashboard.budgetUsageChart.data[0] = Number(byKey.budgetUsage) || 0;
      next.dashboard.budgetUsageChart.data[1] = Math.max(0, 100 - next.dashboard.budgetUsageChart.data[0]);
    }
  }

  return deriveProject(next);
}

function pairHeaderMap() {
  return {
    [T.order]: "order",
    [T.label]: "label",
    [T.value]: "value",
  };
}

export async function downloadAdminExcel(data: DashboardData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Turbotec Dashboard";
  workbook.created = new Date();
  workbook.modified = new Date();

  addReferenceSheets(workbook, data);
  addProjectSheet(workbook, data);

  await saveWorkbook(workbook, T.completeFile);
}

export async function downloadSectionExcel(data: DashboardData, section: string) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Turbotec Dashboard";

  const template = data.projects[0] ?? initialDashboardData.projects[0];

  if (section === "projects") {
    addReferenceSheets(workbook, data);
  }

  if (section === "clients") {
    addRowsSheet(
      workbook,
      T.clientTypes,
      [
        { key: "order", header: T.order, width: 10 },
        { key: "value", header: T.clientType, width: 28 },
      ],
      optionRows(getFilterOptions(data, "clientType")),
    );
    addDefinedName(workbook, "ClientTypesList", `'${T.clientTypes}'!$B$2:$B$1048576`);
  }

  const columns = sectionColumns(section, template);
  const sheet = addRowsSheet(
    workbook,
    sectionSheetName(section),
    columns,
    sectionRows(data, section),
  );

  if (section === "clients") addDropdown(sheet, "type", "=ClientTypesList");
  if (section === "projects") {
    addDropdown(sheet, "status", "=StatusesList");
    addDropdown(sheet, "clientType", "=ClientTypesList");
    addDropdown(sheet, "client", "=ClientsList");
    addDropdown(sheet, "manager", "=ManagersList");
    addDropdown(sheet, "costCenterCode", "=CostCentersList");
    addDropdown(sheet, "contractFinancialType", `"${T.contractTypes}"`);
  }

  await saveWorkbook(workbook, `${section}-admin-data.xlsx`);
}

export async function importSectionExcel(
  file: File,
  section: string,
  data: DashboardData,
) {
  const workbook = await loadWorkbook(file);
  const next = clone(data);
  const template = next.projects[0] ?? initialDashboardData.projects[0];
  const rows = readWorksheetRows(workbook, [sectionSheetName(section), section], columnHeaderMap(sectionColumns(section, template)));
  if (!rows.length) return next;

  if (section === "clients") {
    const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };
    rows.forEach((row) => {
      if (row.name) clientTypeMap[row.name] = row.type ?? clientTypeMap[row.name] ?? "";
    });
    next.filters.clientTypesByClient = clientTypeMap;
    setFilterOptions(next, "client", Object.keys(clientTypeMap));
    setFilterOptions(next, "clientType", uniqueValues([...getFilterOptions(next, "clientType"), ...Object.values(clientTypeMap)]));
  }

  if (section === "statuses") setFilterOptions(next, "status", rows.map((row) => row.value));
  if (section === "clientTypes") setFilterOptions(next, "clientType", rows.map((row) => row.value));
  if (section === "managers") next.filters.projectManagers = uniqueValues(rows.map((row) => row.value));
  if (section === "costCenters") next.filters.costCenterCodes = uniqueValues(rows.map((row) => row.value));

  if (section === "projects") {
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = rows.map((row) => applyFullRowToProject(row, template, byId.get(row.id)));
  }

  return normalizeAdminData(next);
}

export async function importAdminExcel(file: File, data: DashboardData) {
  const workbook = await loadWorkbook(file);
  const next = clone(data);
  const template = next.projects[0] ?? initialDashboardData.projects[0];

  const statusRows = readWorksheetRows(workbook, [T.statuses, LEGACY_SHEETS.statuses], {
    [T.order]: "order",
    [T.status]: "value",
    value: "value",
  });
  const clientTypeRows = readWorksheetRows(workbook, [T.clientTypes, LEGACY_SHEETS.clientTypes], {
    [T.order]: "order",
    [T.clientType]: "value",
    value: "value",
  });
  const clientRowsData = readWorksheetRows(workbook, [T.clients, LEGACY_SHEETS.clients], {
    [T.order]: "order",
    [T.client]: "name",
    [T.clientType]: "type",
    name: "name",
    type: "type",
    value: "name",
  });
  const managerRows = readWorksheetRows(workbook, [T.managers, LEGACY_SHEETS.managers], {
    [T.order]: "order",
    [T.manager]: "value",
    value: "value",
  });
  const costCenterRows = readWorksheetRows(workbook, [T.costCenters, LEGACY_SHEETS.costCenters], {
    [T.order]: "order",
    [T.costCenterCode]: "value",
    value: "value",
  });

  if (statusRows.length) setFilterGroupOptions(next.filters, "status", readOptions(statusRows));
  if (clientTypeRows.length) setFilterGroupOptions(next.filters, "clientType", readOptions(clientTypeRows));

  if (clientRowsData.length) {
    const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };
    clientRowsData.forEach((row) => {
      const clientName = row.name ?? row.value;
      if (clientName) clientTypeMap[clientName] = row.type ?? clientTypeMap[clientName] ?? "";
    });
    next.filters.clientTypesByClient = clientTypeMap;
    setFilterOptions(next, "client", Object.keys(clientTypeMap));
    setFilterOptions(next, "clientType", uniqueValues([...getFilterOptions(next, "clientType"), ...Object.values(clientTypeMap)]));
  }

  if (managerRows.length) next.filters.projectManagers = readOptions(managerRows);
  if (costCenterRows.length) next.filters.costCenterCodes = readOptions(costCenterRows);

  const projectColumns = getProjectSheetColumns(template);
  const projectRows = readWorksheetRows(
    workbook,
    [T.projects, LEGACY_SHEETS.projects],
    columnHeaderMap(projectColumns),
  );

  if (projectRows.length) {
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = projectRows.map((row) => applyFullRowToProject(row, template, byId.get(row.id)));
  }

  applyLegacySections(workbook, next);

  return normalizeAdminData(next);
}

function applyLegacySections(workbook: ExcelJS.Workbook, data: DashboardData) {
  const sectionSheets: Array<[string, keyof ProjectRecord["dashboard"]]> = [
    ["BudgetRows", "budgetRows"],
    ["DefinedCosts", "definedCosts"],
    ["ActualCosts", "actualCosts"],
    ["CostRows", "costRows"],
    ["ContractRows", "contractRows"],
  ];

  const importedSections = sectionSheets.map(([sheetName, sectionKey]) => [
    readWorksheetRows(workbook, [sheetName], {
      projectId: "projectId",
      [T.order]: "order",
      order: "order",
      [T.label]: "label",
      label: "label",
      [T.value]: "value",
      value: "value",
    }),
    sectionKey,
  ] as const);

  const summary = readWorksheetRows(workbook, ["Summary"], {
    projectId: "projectId",
    key: "key",
    [T.key]: "key",
    value: "value",
    [T.value]: "value",
  });

  if (!importedSections.some(([rows]) => rows.length) && !summary.length) return;

  data.projects = data.projects.map((project) => {
    const updated = clone(project);

    importedSections.forEach(([rows, sectionKey]) => {
      const projectRows = rows.filter((row) => row.projectId === updated.id);
      if (!projectRows.length) return;
      (updated.dashboard[sectionKey] as PairRow[]) = projectRows
        .sort((a, b) => Number(a.order) - Number(b.order))
        .map((row) => [row.label, row.value]);
    });

    summary
      .filter((row) => row.projectId === updated.id)
      .forEach((row) => {
        if (row.key === "budgetEquivalent") updated.dashboard.budgetEquivalent[1] = row.value;
        if (row.key === "budgetRemaining") updated.dashboard.budgetRemaining[1] = row.value;
        if (row.key === "projectStatus") updated.dashboard.projectStatus = row.value;
      });

    return deriveProject(updated);
  });
}
