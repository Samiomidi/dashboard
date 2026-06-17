import * as XLSX from "xlsx";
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

function appendSheet(workbook: XLSX.WorkBook, rows: any[], name: string) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), name);
}

function readSheet(workbook: XLSX.WorkBook, name: string): SheetRow[] {
  const sheet = workbook.Sheets[name];
  return sheet ? (XLSX.utils.sheet_to_json(sheet, { defval: "" }) as SheetRow[]) : [];
}

function pairRows(rows: PairRow[]) {
  return rows.map(([label, value], index) => ({
    order: index + 1,
    label,
    value,
  }));
}

function applyPairRows(targetRows: PairRow[], importedRows: SheetRow[]) {
  importedRows.forEach((row) => {
    const index = Number(row.order) - 1;
    if (targetRows[index]) {
      targetRows[index] = [row.label || targetRows[index][0], row.value];
    }
  });
}

function generalRows(project: ProjectRecord) {
  return [
    { key: "name", label: "نام پروژه", value: project.name },
    { key: "id", label: "کد پروژه", value: project.id },
    { key: "status", label: "وضعیت پروژه", value: project.status },
    { key: "client", label: "کارفرما", value: project.client },
    { key: "clientType", label: "نوع کارفرما", value: project.clientType },
    { key: "manager", label: "مدیر پروژه", value: project.manager },
    { key: "costCenterCode", label: "کد مرکز هزینه", value: project.costCenterCode },
    { key: "contractFinancialType", label: "نوع مالی قرارداد", value: project.contractFinancialType ?? "" },
    { key: "currencyType", label: "نوع ارز", value: project.currencyType ?? "" },
    { key: "startDate", label: "تاریخ شروع", value: project.dashboard.projectInfo[4][1] },
    { key: "finishDate", label: "تاریخ پایان برنامه‌ای", value: project.dashboard.projectInfo[3][1] },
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
  if (values.contractFinancialType !== undefined) {
    project.contractFinancialType = values.contractFinancialType;
  }
  if (values.currencyType !== undefined) {
    project.currencyType = values.currencyType;
  }
  if (values.startDate !== undefined) project.dashboard.projectInfo[4][1] = values.startDate;
  if (values.finishDate !== undefined) project.dashboard.projectInfo[3][1] = values.finishDate;
}

function optionRows(options: string[] = []) {
  return options.map((value, index) => ({ order: index + 1, value }));
}

function readOptions(workbook: XLSX.WorkBook, sheetName: string): string[] {
  return readSheet(workbook, sheetName).map((row) => row.value).filter(Boolean);
}

function clientRows(data: DashboardData) {
  const clientTypeMap = getClientTypeMap(data);
  return getFilterOptions(data, "client").map((client, index) => ({
    order: index + 1,
    name: client,
    type: clientTypeMap[client] ?? "",
  }));
}

function projectMasterRows(data: DashboardData) {
  return data.projects.map((project, index) => ({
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
  }));
}

function scopedPairRows(projects: ProjectRecord[], sectionKey: keyof ProjectRecord["dashboard"]) {
  return projects.flatMap((project) =>
    ((project.dashboard[sectionKey] as PairRow[]) ?? []).map(([label, value], index) => ({
      projectId: project.id,
      order: index + 1,
      label,
      value,
    })),
  );
}

function summaryRows(projects: ProjectRecord[]) {
  return projects.flatMap((project) => [
    {
      projectId: project.id,
      key: "budgetEquivalent",
      label: project.dashboard.budgetEquivalent[0],
      value: project.dashboard.budgetEquivalent[1],
    },
    {
      projectId: project.id,
      key: "budgetRemaining",
      label: project.dashboard.budgetRemaining[0],
      value: project.dashboard.budgetRemaining[1],
    },
    {
      projectId: project.id,
      key: "projectStatus",
      label: "وضعیت پروژه در داشبورد",
      value: project.dashboard.projectStatus,
    },
  ]);
}

function applyScopedPairRows(project: ProjectRecord, rows: SheetRow[], sectionKey: keyof ProjectRecord["dashboard"]) {
  const projectRows = rows.filter((row) => row.projectId === project.id);
  if (!projectRows.length) return;
  (project.dashboard[sectionKey] as PairRow[]) = projectRows
    .sort((a, b) => Number(a.order) - Number(b.order))
    .map((row) => [row.label, row.value]);
}

export function buildAdminProject(row: Record<string, any>, template?: ProjectRecord) {
  const baseTemplate = template ?? initialDashboardData.projects[0];
  const project = clone(baseTemplate);
  project.id = row.id || baseTemplate.id;
  project.name = row.name || baseTemplate.name;
  project.status = row.status || baseTemplate.status;
  project.clientType = row.clientType || baseTemplate.clientType;
  project.client = row.client || baseTemplate.client;
  project.manager = row.manager || baseTemplate.manager;
  project.costCenterCode = row.costCenterCode || baseTemplate.costCenterCode;
  project.contractFinancialType =
    row.contractFinancialType || baseTemplate.contractFinancialType || "ریالی";
  project.currencyType = row.currencyType || baseTemplate.currencyType || "";
  project.dashboard.projectInfo[0][1] = project.client;
  project.dashboard.projectInfo[1][1] = project.id;
  project.dashboard.projectInfo[2][1] = project.manager;
  project.dashboard.projectInfo[3][1] = row.finishDate || project.dashboard.projectInfo[3][1];
  project.dashboard.projectInfo[4][1] = row.startDate || project.dashboard.projectInfo[4][1];
  project.dashboard.projectStatus = project.status;
  return project;
}

export function downloadTabExcel(
  project: ProjectRecord,
  tab: "general" | "progress" | "financial",
) {
  const workbook = XLSX.utils.book_new();

  if (tab === "general") {
    appendSheet(workbook, generalRows(project), "General");
  }

  if (tab === "progress") {
    appendSheet(workbook, [{ key: "progressPercent", label: "درصد پیشرفت واقعی", value: project.dashboard.progress.percent }], "Progress");
    appendSheet(
      workbook,
      project.dashboard.sCurveChart.datasets.map((dataset) => ({
        label: dataset.label,
        ...Object.fromEntries(
          project.dashboard.sCurveChart.labels.map((month, index) => [month, dataset.data[index] ?? ""]),
        ),
      })),
      "SCurve",
    );
  }

  if (tab === "financial") {
    appendSheet(workbook, pairRows(project.dashboard.budgetRows), "BudgetRows");
    appendSheet(workbook, pairRows(project.dashboard.definedCosts), "DefinedCosts");
    appendSheet(workbook, pairRows(project.dashboard.actualCosts), "ActualCosts");
    appendSheet(workbook, pairRows(project.dashboard.costRows), "CostRows");
    appendSheet(workbook, pairRows(project.dashboard.contractRows), "ContractRows");
    appendSheet(
      workbook,
      [
        { key: "budgetEquivalent", label: project.dashboard.budgetEquivalent[0], value: project.dashboard.budgetEquivalent[1] },
        { key: "budgetRemaining", label: project.dashboard.budgetRemaining[0], value: project.dashboard.budgetRemaining[1] },
        { key: "costToBudgetSpent", label: "مقدار هزینه شده در نمودار هزینه/بودجه", value: project.dashboard.costToBudgetChart.data[0] },
        { key: "costToBudgetRemaining", label: "مقدار باقی‌مانده در نمودار هزینه/بودجه", value: project.dashboard.costToBudgetChart.data[1] },
        { key: "budgetUsage", label: "درصد بودجه مصرف شده", value: project.dashboard.budgetUsageChart.data[0] },
      ],
      "Summary",
    );
  }

  XLSX.writeFile(workbook, `${project.id}-${tab}.xlsx`);
}

export async function importTabExcel(
  file: File,
  tab: "general" | "progress" | "financial",
  project: ProjectRecord,
) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const next = clone(project);

  if (tab === "general") applyGeneralRows(next, readSheet(workbook, "General"));

  if (tab === "progress") {
    const progressRows = readSheet(workbook, "Progress");
    const progressPercent = progressRows.find((row) => row.key === "progressPercent")?.value;
    if (progressPercent !== undefined) next.dashboard.progress.percent = Number(progressPercent) || 0;

    const sCurveRows = readSheet(workbook, "SCurve");
    if (sCurveRows.length) {
      next.dashboard.sCurveChart.datasets = next.dashboard.sCurveChart.datasets.map((dataset) => {
        const row = sCurveRows.find((item) => item.label === dataset.label);
        return row
          ? {
              ...dataset,
              data: next.dashboard.sCurveChart.labels.map((month) => (row[month] === "" ? null : Number(row[month]))),
            }
          : dataset;
      });
    }
  }

  if (tab === "financial") {
    applyPairRows(next.dashboard.budgetRows, readSheet(workbook, "BudgetRows"));
    applyPairRows(next.dashboard.definedCosts, readSheet(workbook, "DefinedCosts"));
    applyPairRows(next.dashboard.actualCosts, readSheet(workbook, "ActualCosts"));
    applyPairRows(next.dashboard.costRows, readSheet(workbook, "CostRows"));
    applyPairRows(next.dashboard.contractRows, readSheet(workbook, "ContractRows"));

    const summary = readSheet(workbook, "Summary");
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

export function downloadAdminExcel(data: DashboardData) {
  const workbook = XLSX.utils.book_new();
  appendSheet(workbook, projectMasterRows(data), "Projects");
  appendSheet(workbook, optionRows(getFilterOptions(data, "status")), "StatusOptions");
  appendSheet(workbook, optionRows(getFilterOptions(data, "clientType")), "ClientTypes");
  appendSheet(workbook, clientRows(data), "Clients");
  appendSheet(workbook, optionRows(data.filters.projectManagers), "ProjectManagers");
  appendSheet(workbook, optionRows(data.filters.costCenterCodes), "CostCenters");
  appendSheet(workbook, scopedPairRows(data.projects, "budgetRows"), "BudgetRows");
  appendSheet(workbook, scopedPairRows(data.projects, "definedCosts"), "DefinedCosts");
  appendSheet(workbook, scopedPairRows(data.projects, "actualCosts"), "ActualCosts");
  appendSheet(workbook, scopedPairRows(data.projects, "costRows"), "CostRows");
  appendSheet(workbook, scopedPairRows(data.projects, "contractRows"), "ContractRows");
  appendSheet(workbook, summaryRows(data.projects), "Summary");
  XLSX.writeFile(workbook, "admin-master-data.xlsx");
}

export function downloadSectionExcel(data: DashboardData, section: string) {
  const workbook = XLSX.utils.book_new();
  const sectionRows: Record<string, any[]> = {
    clients: clientRows(data),
    clientTypes: optionRows(getFilterOptions(data, "clientType")),
    statuses: optionRows(getFilterOptions(data, "status")),
    managers: optionRows(data.filters.projectManagers),
    costCenters: optionRows(data.filters.costCenterCodes),
    projects: projectMasterRows(data),
  };
  appendSheet(workbook, sectionRows[section] ?? [], section);
  XLSX.writeFile(workbook, `${section}-admin-data.xlsx`);
}

export async function importSectionExcel(file: File, section: string, data: DashboardData) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const rows = readSheet(workbook, section);
  const next = clone(data);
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
    const template = next.projects[0] ?? initialDashboardData.projects[0];
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = rows.map((row) => buildAdminProject(row, byId.get(row.id) ?? template));
  }

  return normalizeAdminData(next);
}

export async function importAdminExcel(file: File, data: DashboardData) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const next = clone(data);
  const projectRows = readSheet(workbook, "Projects");
  const template = next.projects[0] ?? initialDashboardData.projects[0];

  setFilterGroupOptions(next.filters, "status", readOptions(workbook, "StatusOptions"));
  setFilterGroupOptions(next.filters, "clientType", readOptions(workbook, "ClientTypes"));

  const clientSheetRows = readSheet(workbook, "Clients");
  const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };
  clientSheetRows.forEach((row) => {
    const clientName = row.name ?? row.value;
    if (clientName) clientTypeMap[clientName] = row.type ?? clientTypeMap[clientName] ?? "";
  });
  if (clientSheetRows.length) {
    next.filters.clientTypesByClient = clientTypeMap;
    setFilterOptions(next, "client", Object.keys(clientTypeMap));
  }

  next.filters.projectManagers = readOptions(workbook, "ProjectManagers").length
    ? readOptions(workbook, "ProjectManagers")
    : next.filters.projectManagers;
  next.filters.costCenterCodes = readOptions(workbook, "CostCenters").length
    ? readOptions(workbook, "CostCenters")
    : next.filters.costCenterCodes;

  if (projectRows.length) {
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = projectRows.map((row) => buildAdminProject(row, byId.get(row.id) ?? template));
  }

  const sectionSheets: Array<[string, keyof ProjectRecord["dashboard"]]> = [
    ["BudgetRows", "budgetRows"],
    ["DefinedCosts", "definedCosts"],
    ["ActualCosts", "actualCosts"],
    ["CostRows", "costRows"],
    ["ContractRows", "contractRows"],
  ];
  const importedSections = sectionSheets.map(([sheetName, sectionKey]) => [readSheet(workbook, sheetName), sectionKey] as const);
  const summary = readSheet(workbook, "Summary");

  next.projects = next.projects.map((project) => {
    const updated = clone(project);
    importedSections.forEach(([rows, sectionKey]) => applyScopedPairRows(updated, rows, sectionKey));

    summary.filter((row) => row.projectId === updated.id).forEach((row) => {
      if (row.key === "budgetEquivalent") updated.dashboard.budgetEquivalent[1] = row.value;
      if (row.key === "budgetRemaining") updated.dashboard.budgetRemaining[1] = row.value;
      if (row.key === "projectStatus") updated.dashboard.projectStatus = row.value;
    });

    return deriveProject(updated);
  });

  return normalizeAdminData(next);
}
