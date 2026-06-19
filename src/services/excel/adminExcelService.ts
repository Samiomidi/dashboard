import { initialDashboardData } from "../../data/dashboardData";
import type { DashboardData, ProjectRecord } from "../../types/dashboard";
import { clone, uniqueValues } from "../../utils/common";
import { getFilterOptions, getClientTypeMap, normalizeAdminData, setFilterOptions } from "../dashboardDataService";
import {
  addDefinedName,
  addDropdown,
  addSheet,
  columnsMap,
  createWorkbook,
  optionRows,
  readOptions,
  readWorkbookFile,
  rowsFrom,
  saveWorkbook,
} from "./excelWorkbook";
import { addReferenceSheets, clientRows } from "./excelReferences";
import { EXCEL_TEXT } from "./excelText";
import {
  addProjectSheet,
  applyProjectRow,
  projectColumns,
  projectRow,
} from "./excelProjectRows";

function sectionSheetName(section: string) {
  return (
    {
      clients: EXCEL_TEXT.clients,
      clientTypes: EXCEL_TEXT.clientTypes,
      statuses: EXCEL_TEXT.statuses,
      managers: EXCEL_TEXT.managers,
      costCenters: EXCEL_TEXT.costCenters,
      projects: EXCEL_TEXT.projects,
    } as Record<string, string>
  )[section] ?? section;
}

function sectionColumns(section: string, template = initialDashboardData.projects[0]) {
  if (section === "clients") {
    return [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "name", header: EXCEL_TEXT.client, width: 36 },
      { key: "type", header: EXCEL_TEXT.clientType, width: 28 },
    ];
  }

  if (section === "clientTypes") {
    return [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.clientType, width: 28 },
    ];
  }

  if (section === "statuses") {
    return [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.status, width: 28 },
    ];
  }

  if (section === "managers") {
    return [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.manager, width: 30 },
    ];
  }

  if (section === "costCenters") {
    return [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.costCenter, width: 30 },
    ];
  }

  return projectColumns(template);
}

function sectionRows(data: DashboardData, section: string) {
  return (
    {
      clients: clientRows(data),
      clientTypes: optionRows(getFilterOptions(data, "clientType")),
      statuses: optionRows(getFilterOptions(data, "status")),
      managers: optionRows(data.filters.projectManagers),
      costCenters: optionRows(data.filters.costCenterCodes),
      projects: data.projects.map(projectRow),
    } as Record<string, Record<string, any>[]>
  )[section] ?? [];
}

function sameProject(left: ProjectRecord, right: ProjectRecord) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function applyProjectRowsWithoutTouchingUnchanged(data: DashboardData, rows: Record<string, any>[]) {
  const template = data.projects[0] ?? initialDashboardData.projects[0];
  const byId = new Map(data.projects.map((project) => [project.id, project]));

  return rows.map((row) => {
    const existing = byId.get(String(row.id ?? "").trim());
    const imported = applyProjectRow(row, existing ?? template, existing);

    if (existing && sameProject(existing, imported)) {
      return existing;
    }

    return imported;
  });
}

function applyClientRows(next: DashboardData, rows: Record<string, any>[]) {
  const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };

  rows.forEach((row) => {
    if (row.name) clientTypeMap[row.name] = row.type ?? clientTypeMap[row.name] ?? "";
  });

  next.filters.clientTypesByClient = clientTypeMap;
  setFilterOptions(next, "client", Object.keys(clientTypeMap));
  setFilterOptions(
    next,
    "clientType",
    uniqueValues([...getFilterOptions(next, "clientType"), ...Object.values(clientTypeMap)]),
  );
}

function explicitReferencesFromData(data: DashboardData) {
  return {
    clients: getFilterOptions(data, "client"),
    clientTypeMap: getClientTypeMap(data),
    clientTypes: getFilterOptions(data, "clientType"),
    costCenters: data.filters.costCenterCodes ?? [],
    managers: data.filters.projectManagers ?? [],
    statuses: getFilterOptions(data, "status"),
  };
}

function attachExplicitReferences(
  data: DashboardData,
  references: ReturnType<typeof explicitReferencesFromData>,
  importMeta: { mode: "full" | "section"; section?: string },
) {
  return Object.assign(data, {
    __importMode: importMeta,
    __importReferenceOptions: references,
  });
}

export async function downloadAdminExcel(data: DashboardData) {
  const workbook = await createWorkbook();

  addReferenceSheets(workbook, data);
  addProjectSheet(workbook, data);

  await saveWorkbook(workbook, EXCEL_TEXT.fullFile);
}

export async function downloadSectionExcel(data: DashboardData, section: string) {
  const workbook = await createWorkbook();
  const template = data.projects[0] ?? initialDashboardData.projects[0];

  if (section === "projects") addReferenceSheets(workbook, data);

  if (section === "clients") {
    addSheet(
      workbook,
      EXCEL_TEXT.clientTypes,
      [
        { key: "order", header: EXCEL_TEXT.order, width: 10 },
        { key: "value", header: EXCEL_TEXT.clientType, width: 28 },
      ],
      optionRows(getFilterOptions(data, "clientType")),
    );
    addDefinedName(workbook, "ClientTypesList", `'${EXCEL_TEXT.clientTypes}'!$B$2:$B$1048576`);
  }

  const worksheet = addSheet(
    workbook,
    sectionSheetName(section),
    sectionColumns(section, template),
    sectionRows(data, section),
  );

  if (section === "clients") addDropdown(worksheet, "type", "=ClientTypesList");

  if (section === "projects") {
    addDropdown(worksheet, "status", "=StatusesList");
    addDropdown(worksheet, "clientType", "=ClientTypesList");
    addDropdown(worksheet, "client", "=ClientsList");
    addDropdown(worksheet, "manager", "=ManagersList");
    addDropdown(worksheet, "costCenterCode", "=CostCentersList");
    addDropdown(worksheet, "contractFinancialType", `"${EXCEL_TEXT.contractList}"`);
  }

  await saveWorkbook(workbook, `${section}-admin-data.xlsx`);
}

export async function importSectionExcel(file: File, section: string, data: DashboardData) {
  const workbook = await readWorkbookFile(file);
  const next = clone(data);
  const template = next.projects[0] ?? initialDashboardData.projects[0];
  const rows = rowsFrom(
    workbook,
    [sectionSheetName(section), section],
    columnsMap(sectionColumns(section, template)),
  );

  if (!rows.length) return next;

  if (section === "clients") applyClientRows(next, rows);
  if (section === "clientTypes") setFilterOptions(next, "clientType", rows.map((row) => row.value));
  if (section === "statuses") setFilterOptions(next, "status", rows.map((row) => row.value));
  if (section === "managers") next.filters.projectManagers = uniqueValues(rows.map((row) => row.value));
  if (section === "costCenters") next.filters.costCenterCodes = uniqueValues(rows.map((row) => row.value));

  if (section === "projects") {
    next.projects = applyProjectRowsWithoutTouchingUnchanged(next, rows);
  }

  const explicitReferences = explicitReferencesFromData(next);
  const normalized = normalizeAdminData(next);
  return attachExplicitReferences(normalized, explicitReferences, { mode: "section", section });
}

export async function importAdminExcel(file: File, data: DashboardData) {
  const workbook = await readWorkbookFile(file);
  const next = clone(data);
  const template = next.projects[0] ?? initialDashboardData.projects[0];

  const clientTypeRows = rowsFrom(workbook, [EXCEL_TEXT.clientTypes, "ClientTypes"], {
    [EXCEL_TEXT.clientType]: "value",
    value: "value",
  });
  const statusRows = rowsFrom(workbook, [EXCEL_TEXT.statuses, "StatusOptions"], {
    [EXCEL_TEXT.status]: "value",
    value: "value",
  });
  const clients = rowsFrom(workbook, [EXCEL_TEXT.clients, "Clients"], {
    [EXCEL_TEXT.client]: "name",
    [EXCEL_TEXT.clientType]: "type",
    name: "name",
    type: "type",
    value: "name",
  });
  const managerRows = rowsFrom(workbook, [EXCEL_TEXT.managers, "ProjectManagers"], {
    [EXCEL_TEXT.manager]: "value",
    value: "value",
  });
  const costCenterRows = rowsFrom(workbook, [EXCEL_TEXT.costCenters, "CostCenters"], {
    [EXCEL_TEXT.costCenter]: "value",
    value: "value",
  });

  if (clientTypeRows.length) setFilterOptions(next, "clientType", readOptions(clientTypeRows));
  if (statusRows.length) setFilterOptions(next, "status", readOptions(statusRows));
  if (managerRows.length) next.filters.projectManagers = readOptions(managerRows);
  if (costCenterRows.length) next.filters.costCenterCodes = readOptions(costCenterRows);
  if (clients.length) applyClientRows(next, clients);

  const explicitReferences = explicitReferencesFromData(next);
  const projects = rowsFrom(
    workbook,
    [EXCEL_TEXT.projects, "Projects"],
    columnsMap(projectColumns(template)),
  );

  if (projects.length) {
    next.projects = applyProjectRowsWithoutTouchingUnchanged(next, projects);
  }

  const normalized = normalizeAdminData(next);
  return attachExplicitReferences(normalized, explicitReferences, { mode: "full" });
}
