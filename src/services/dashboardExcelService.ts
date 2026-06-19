import ExcelJS from "exceljs";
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

const SHEETS = {
  projects: "پروژه‌ها و تخصیص‌ها",
  clients: "کارفرماها",
  clientTypes: "نوع کارفرما",
  statuses: "وضعیت‌های کلان",
  managers: "مدیران پروژه",
  costCenters: "مراکز هزینه",
};

const LEGACY_SHEETS = {
  projects: "Projects",
  clients: "Clients",
  clientTypes: "ClientTypes",
  statuses: "StatusOptions",
  managers: "ProjectManagers",
  costCenters: "CostCenters",
};

const PROJECT_BASE_COLUMNS = [
  { key: "order", header: "ردیف", width: 10 },
  { key: "id", header: "کد پروژه", width: 18 },
  { key: "name", header: "نام پروژه", width: 36 },
  { key: "status", header: "وضعیت پروژه", width: 22 },
  { key: "clientType", header: "نوع کارفرما", width: 22 },
  { key: "client", header: "کارفرما", width: 30 },
  { key: "manager", header: "مدیر پروژه", width: 24 },
  { key: "costCenterCode", header: "کد مرکز هزینه", width: 22 },
  { key: "contractFinancialType", header: "نوع مالی قرارداد", width: 22 },
  { key: "currencyType", header: "نوع ارز", width: 16 },
  { key: "startDate", header: "تاریخ شروع", width: 18 },
  { key: "finishDate", header: "تاریخ پایان برنامه‌ای", width: 22 },
];

function appendSheet(workbook: XLSX.WorkBook, rows: any[], name: string) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), name);
}

function readSheet(workbook: XLSX.WorkBook, name: string): SheetRow[] {
  const sheet = workbook.Sheets[name];
  return sheet
    ? (XLSX.utils.sheet_to_json(sheet, { defval: "" }) as SheetRow[])
    : [];
}

function readFirstAvailableSheet(
  workbook: XLSX.WorkBook,
  sheetNames: string[],
): SheetRow[] {
  for (const sheetName of sheetNames) {
    const rows = readSheet(workbook, sheetName);
    if (rows.length) return rows;
  }

  return [];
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
    {
      key: "costCenterCode",
      label: "کد مرکز هزینه",
      value: project.costCenterCode,
    },
    {
      key: "contractFinancialType",
      label: "نوع مالی قرارداد",
      value: project.contractFinancialType ?? "",
    },
    {
      key: "currencyType",
      label: "نوع ارز",
      value: project.currencyType ?? "",
    },
    {
      key: "startDate",
      label: "تاریخ شروع",
      value: project.dashboard.projectInfo[4][1],
    },
    {
      key: "finishDate",
      label: "تاریخ پایان برنامه‌ای",
      value: project.dashboard.projectInfo[3][1],
    },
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
  if (values.costCenterCode !== undefined)
    project.costCenterCode = values.costCenterCode;
  if (values.contractFinancialType !== undefined) {
    project.contractFinancialType = values.contractFinancialType;
  }
  if (values.currencyType !== undefined) {
    project.currencyType = values.currencyType;
  }
  if (values.startDate !== undefined) {
    project.dashboard.projectInfo[4][1] = values.startDate;
  }
  if (values.finishDate !== undefined) {
    project.dashboard.projectInfo[3][1] = values.finishDate;
  }
}

function optionRows(options: string[] = []) {
  return options.map((value, index) => ({ order: index + 1, value }));
}

function readOptionsFromRows(rows: SheetRow[]): string[] {
  return rows.map((row) => row.value ?? row.name).filter(Boolean);
}

function readOptions(workbook: XLSX.WorkBook, sheetName: string): string[] {
  return readSheet(workbook, sheetName)
    .map((row) => row.value)
    .filter(Boolean);
}

function clientRows(data: DashboardData) {
  const clientTypeMap = getClientTypeMap(data);
  return getFilterOptions(data, "client").map((client, index) => ({
    order: index + 1,
    name: client,
    type: clientTypeMap[client] ?? "",
  }));
}

function safeValue(value: unknown) {
  return value ?? "";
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
  const columns = [...PROJECT_BASE_COLUMNS];

  template.dashboard.budgetRows.forEach(([label], index) => {
    columns.push({
      key: makePairColumnKey("budgetRows", index),
      header: makePairColumnHeader("بودجه", label),
      width: 28,
    });
  });

  template.dashboard.definedCosts.forEach(([label], index) => {
    columns.push({
      key: makePairColumnKey("definedCosts", index),
      header: makePairColumnHeader("بودجه تعریف‌شده", label),
      width: 28,
    });
  });

  template.dashboard.actualCosts.forEach(([label], index) => {
    columns.push({
      key: makePairColumnKey("actualCosts", index),
      header: makePairColumnHeader("هزینه انجام‌شده", label),
      width: 28,
    });
  });

  template.dashboard.costRows.forEach(([label], index) => {
    columns.push({
      key: makePairColumnKey("costRows", index),
      header: makePairColumnHeader("هزینه‌ها و صورت‌وضعیت‌ها", label),
      width: 32,
    });
  });

  template.dashboard.contractRows.forEach(([label], index) => {
    columns.push({
      key: makePairColumnKey("contractRows", index),
      header: makePairColumnHeader("اطلاعات قرارداد", label),
      width: 32,
    });
  });

  columns.push(
    { key: "budgetEquivalent", header: "معادل ریالی کل بودجه", width: 26 },
    { key: "budgetRemaining", header: "باقی‌مانده بودجه", width: 26 },
    {
      key: "costToBudgetSpent",
      header: "مقدار هزینه‌شده در نمودار هزینه/بودجه",
      width: 34,
    },
    {
      key: "costToBudgetRemaining",
      header: "مقدار باقی‌مانده در نمودار هزینه/بودجه",
      width: 34,
    },
    { key: "budgetUsage", header: "درصد بودجه مصرف‌شده", width: 24 },
    { key: "progressPercent", header: "پیشرفت کل", width: 18 },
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

function projectToFullExcelRow(project: ProjectRecord, index: number) {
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

  project.dashboard.budgetRows.forEach(([, value], itemIndex) => {
    row[makePairColumnKey("budgetRows", itemIndex)] = value;
  });

  project.dashboard.definedCosts.forEach(([, value], itemIndex) => {
    row[makePairColumnKey("definedCosts", itemIndex)] = value;
  });

  project.dashboard.actualCosts.forEach(([, value], itemIndex) => {
    row[makePairColumnKey("actualCosts", itemIndex)] = value;
  });

  project.dashboard.costRows.forEach(([, value], itemIndex) => {
    row[makePairColumnKey("costRows", itemIndex)] = value;
  });

  project.dashboard.contractRows.forEach(([, value], itemIndex) => {
    row[makePairColumnKey("contractRows", itemIndex)] = value;
  });

  project.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    project.dashboard.sCurveChart.labels.forEach((_, monthIndex) => {
      row[makeSCurveColumnKey(datasetIndex, monthIndex)] =
        dataset.data[monthIndex] ?? "";
    });
  });

  return row;
}

function applyFullExcelRowToProject(
  row: SheetRow,
  template: ProjectRecord,
  existingProject?: ProjectRecord,
) {
  const project = buildAdminProject(row, existingProject ?? template);

  function applyPairSection(
    sectionKey:
      | "budgetRows"
      | "definedCosts"
      | "actualCosts"
      | "costRows"
      | "contractRows",
    prefix: string,
  ) {
    project.dashboard[sectionKey] = project.dashboard[sectionKey].map(
      ([label, currentValue], index) => {
        const nextValue = row[makePairColumnKey(prefix, index)];
        return [
          label,
          nextValue !== undefined ? String(nextValue ?? "") : currentValue,
        ];
      },
    );
  }

  applyPairSection("budgetRows", "budgetRows");
  applyPairSection("definedCosts", "definedCosts");
  applyPairSection("actualCosts", "actualCosts");
  applyPairSection("costRows", "costRows");
  applyPairSection("contractRows", "contractRows");

  if (row.budgetEquivalent !== undefined) {
    project.dashboard.budgetEquivalent[1] = String(row.budgetEquivalent ?? "");
  }

  if (row.budgetRemaining !== undefined) {
    project.dashboard.budgetRemaining[1] = String(row.budgetRemaining ?? "");
  }

  if (row.costToBudgetSpent !== undefined) {
    project.dashboard.costToBudgetChart.data[0] =
      Number(row.costToBudgetSpent) || 0;
  }

  if (row.costToBudgetRemaining !== undefined) {
    project.dashboard.costToBudgetChart.data[1] =
      Number(row.costToBudgetRemaining) || 0;
  }

  if (row.budgetUsage !== undefined) {
    project.dashboard.budgetUsageChart.data[0] = Number(row.budgetUsage) || 0;
    project.dashboard.budgetUsageChart.data[1] = Math.max(
      0,
      100 - project.dashboard.budgetUsageChart.data[0],
    );
  }

  if (row.progressPercent !== undefined) {
    project.dashboard.progress.percent = Number(row.progressPercent) || 0;
  }

  project.dashboard.sCurveChart.datasets =
    project.dashboard.sCurveChart.datasets.map((dataset, datasetIndex) => ({
      ...dataset,
      data: project.dashboard.sCurveChart.labels.map((_, monthIndex) => {
        const value = row[makeSCurveColumnKey(datasetIndex, monthIndex)];
        return value === "" || value === undefined || value === null
          ? null
          : Number(value);
      }),
    }));

  return deriveProject(project);
}

function projectMasterRows(data: DashboardData) {
  return data.projects.map(projectToFullExcelRow);
}

function scopedPairRows(
  projects: ProjectRecord[],
  sectionKey: keyof ProjectRecord["dashboard"],
) {
  return projects.flatMap((project) =>
    ((project.dashboard[sectionKey] as PairRow[]) ?? []).map(
      ([label, value], index) => ({
        projectId: project.id,
        order: index + 1,
        label,
        value,
      }),
    ),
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

function applyScopedPairRows(
  project: ProjectRecord,
  rows: SheetRow[],
  sectionKey: keyof ProjectRecord["dashboard"],
) {
  const projectRows = rows.filter((row) => row.projectId === project.id);
  if (!projectRows.length) return;
  (project.dashboard[sectionKey] as PairRow[]) = projectRows
    .sort((a, b) => Number(a.order) - Number(b.order))
    .map((row) => [row.label, row.value]);
}

export function buildAdminProject(
  row: Record<string, any>,
  template?: ProjectRecord,
) {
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
  project.dashboard.projectInfo[3][1] =
    row.finishDate || project.dashboard.projectInfo[3][1];
  project.dashboard.projectInfo[4][1] =
    row.startDate || project.dashboard.projectInfo[4][1];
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
    appendSheet(
      workbook,
      [
        {
          key: "progressPercent",
          label: "درصد پیشرفت واقعی",
          value: project.dashboard.progress.percent,
        },
      ],
      "Progress",
    );
    appendSheet(
      workbook,
      project.dashboard.sCurveChart.datasets.map((dataset) => ({
        label: dataset.label,
        ...Object.fromEntries(
          project.dashboard.sCurveChart.labels.map((month, index) => [
            month,
            dataset.data[index] ?? "",
          ]),
        ),
      })),
      "SCurve",
    );
  }

  if (tab === "financial") {
    appendSheet(workbook, pairRows(project.dashboard.budgetRows), "BudgetRows");
    appendSheet(
      workbook,
      pairRows(project.dashboard.definedCosts),
      "DefinedCosts",
    );
    appendSheet(
      workbook,
      pairRows(project.dashboard.actualCosts),
      "ActualCosts",
    );
    appendSheet(workbook, pairRows(project.dashboard.costRows), "CostRows");
    appendSheet(
      workbook,
      pairRows(project.dashboard.contractRows),
      "ContractRows",
    );
    appendSheet(
      workbook,
      [
        {
          key: "budgetEquivalent",
          label: project.dashboard.budgetEquivalent[0],
          value: project.dashboard.budgetEquivalent[1],
        },
        {
          key: "budgetRemaining",
          label: project.dashboard.budgetRemaining[0],
          value: project.dashboard.budgetRemaining[1],
        },
        {
          key: "costToBudgetSpent",
          label: "مقدار هزینه شده در نمودار هزینه/بودجه",
          value: project.dashboard.costToBudgetChart.data[0],
        },
        {
          key: "costToBudgetRemaining",
          label: "مقدار باقی‌مانده در نمودار هزینه/بودجه",
          value: project.dashboard.costToBudgetChart.data[1],
        },
        {
          key: "budgetUsage",
          label: "درصد بودجه مصرف شده",
          value: project.dashboard.budgetUsageChart.data[0],
        },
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
    const progressPercent = progressRows.find(
      (row) => row.key === "progressPercent",
    )?.value;
    if (progressPercent !== undefined) {
      next.dashboard.progress.percent = Number(progressPercent) || 0;
    }

    const sCurveRows = readSheet(workbook, "SCurve");
    if (sCurveRows.length) {
      next.dashboard.sCurveChart.datasets =
        next.dashboard.sCurveChart.datasets.map((dataset) => {
          const row = sCurveRows.find((item) => item.label === dataset.label);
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
    applyPairRows(next.dashboard.budgetRows, readSheet(workbook, "BudgetRows"));
    applyPairRows(
      next.dashboard.definedCosts,
      readSheet(workbook, "DefinedCosts"),
    );
    applyPairRows(
      next.dashboard.actualCosts,
      readSheet(workbook, "ActualCosts"),
    );
    applyPairRows(next.dashboard.costRows, readSheet(workbook, "CostRows"));
    applyPairRows(
      next.dashboard.contractRows,
      readSheet(workbook, "ContractRows"),
    );

    const summary = readSheet(workbook, "Summary");
    const byKey = Object.fromEntries(
      summary.map((row) => [row.key, row.value]),
    );
    if (byKey.budgetEquivalent !== undefined) {
      next.dashboard.budgetEquivalent[1] = byKey.budgetEquivalent;
    }
    if (byKey.budgetRemaining !== undefined) {
      next.dashboard.budgetRemaining[1] = byKey.budgetRemaining;
    }
    if (byKey.costToBudgetSpent !== undefined) {
      next.dashboard.costToBudgetChart.data[0] =
        Number(byKey.costToBudgetSpent) || 0;
    }
    if (byKey.costToBudgetRemaining !== undefined) {
      next.dashboard.costToBudgetChart.data[1] =
        Number(byKey.costToBudgetRemaining) || 0;
    }
    if (byKey.budgetUsage !== undefined) {
      next.dashboard.budgetUsageChart.data[0] = Number(byKey.budgetUsage) || 0;
      next.dashboard.budgetUsageChart.data[1] = Math.max(
        0,
        100 - next.dashboard.budgetUsageChart.data[0],
      );
    }
  }

  return deriveProject(next);
}

function addOptionSheet(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  rows: Array<Record<string, any>>,
  columns: Array<{ header: string; key: string; width: number }>,
) {
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });

  sheet.columns = columns;
  sheet.addRows(rows);

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.alignment = { horizontal: "center", vertical: "middle" };

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  return sheet;
}

function addDropdownValidation(
  sheet: ExcelJS.Worksheet,
  columnKey: string,
  formulaName: string,
  fromRow = 2,
  toRow = 1000,
) {
  const column = sheet.getColumn(columnKey);
  for (let rowNumber = fromRow; rowNumber <= toRow; rowNumber += 1) {
    const cell = sheet.getCell(rowNumber, Number(column.number));
    cell.dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`=${formulaName}`],
      showErrorMessage: true,
      errorTitle: "مقدار نامعتبر",
      error: "لطفاً مقدار را از لیست مجاز انتخاب کنید.",
    };
  }
}

async function writeExcelJsFile(workbook: ExcelJS.Workbook, fileName: string) {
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

export async function downloadAdminExcel(data: DashboardData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Turbotec Dashboard";
  workbook.created = new Date();
  workbook.modified = new Date();

  const clientTypeRows = optionRows(getFilterOptions(data, "clientType"));
  const statusRows = optionRows(getFilterOptions(data, "status"));
  const clients = clientRows(data);
  const managerRows = optionRows(data.filters.projectManagers);
  const costCenterRows = optionRows(data.filters.costCenterCodes);

  addOptionSheet(workbook, SHEETS.clientTypes, clientTypeRows, [
    { header: "ردیف", key: "order", width: 10 },
    { header: "نوع کارفرما", key: "value", width: 28 },
  ]);

  const clientsSheet = addOptionSheet(workbook, SHEETS.clients, clients, [
    { header: "ردیف", key: "order", width: 10 },
    { header: "کارفرما", key: "name", width: 36 },
    { header: "نوع کارفرما", key: "type", width: 28 },
  ]);

  addOptionSheet(workbook, SHEETS.statuses, statusRows, [
    { header: "ردیف", key: "order", width: 10 },
    { header: "وضعیت کلان", key: "value", width: 28 },
  ]);

  addOptionSheet(workbook, SHEETS.managers, managerRows, [
    { header: "ردیف", key: "order", width: 10 },
    { header: "مدیر پروژه", key: "value", width: 30 },
  ]);

  addOptionSheet(workbook, SHEETS.costCenters, costCenterRows, [
    { header: "ردیف", key: "order", width: 10 },
    { header: "مرکز هزینه", key: "value", width: 30 },
  ]);

  const template = data.projects[0] ?? initialDashboardData.projects[0];
  const projectsSheet = workbook.addWorksheet(SHEETS.projects, {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });

  projectsSheet.columns = getProjectSheetColumns(template);
  projectsSheet.addRows(projectMasterRows(data));

  const projectHeader = projectsSheet.getRow(1);
  projectHeader.font = { bold: true };
  projectHeader.alignment = { horizontal: "center", vertical: "middle" };

  projectsSheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: projectsSheet.columns.length },
  };

  workbook.definedNames.add(
    "ClientTypesList",
    `'${SHEETS.clientTypes}'!$B$2:$B$1048576`,
  );
  workbook.definedNames.add(
    "ClientsList",
    `'${SHEETS.clients}'!$B$2:$B$1048576`,
  );
  workbook.definedNames.add(
    "StatusesList",
    `'${SHEETS.statuses}'!$B$2:$B$1048576`,
  );
  workbook.definedNames.add(
    "ManagersList",
    `'${SHEETS.managers}'!$B$2:$B$1048576`,
  );
  workbook.definedNames.add(
    "CostCentersList",
    `'${SHEETS.costCenters}'!$B$2:$B$1048576`,
  );
  workbook.definedNames.add(
    "ContractFinancialTypesList",
    `"ریالی,ارزی,ریالی، ارزی"`,
  );

  addDropdownValidation(clientsSheet, "type", "ClientTypesList");
  addDropdownValidation(projectsSheet, "status", "StatusesList");
  addDropdownValidation(projectsSheet, "clientType", "ClientTypesList");
  addDropdownValidation(projectsSheet, "client", "ClientsList");
  addDropdownValidation(projectsSheet, "manager", "ManagersList");
  addDropdownValidation(projectsSheet, "costCenterCode", "CostCentersList");
  addDropdownValidation(
    projectsSheet,
    "contractFinancialType",
    "ContractFinancialTypesList",
  );

  await writeExcelJsFile(workbook, "dashboard-complete-data.xlsx");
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

export async function importSectionExcel(
  file: File,
  section: string,
  data: DashboardData,
) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const rows = readSheet(workbook, section);
  const next = clone(data);
  if (!rows.length) return next;

  if (section === "clients") {
    const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };
    rows.forEach((row) => {
      if (row.name)
        clientTypeMap[row.name] = row.type ?? clientTypeMap[row.name] ?? "";
    });
    next.filters.clientTypesByClient = clientTypeMap;
    setFilterOptions(next, "client", Object.keys(clientTypeMap));
    setFilterOptions(
      next,
      "clientType",
      uniqueValues([
        ...getFilterOptions(next, "clientType"),
        ...Object.values(clientTypeMap),
      ]),
    );
  }
  if (section === "statuses")
    setFilterOptions(
      next,
      "status",
      rows.map((row) => row.value),
    );
  if (section === "clientTypes") {
    setFilterOptions(
      next,
      "clientType",
      rows.map((row) => row.value),
    );
  }
  if (section === "managers") {
    next.filters.projectManagers = uniqueValues(rows.map((row) => row.value));
  }
  if (section === "costCenters") {
    next.filters.costCenterCodes = uniqueValues(rows.map((row) => row.value));
  }
  if (section === "projects") {
    const template = next.projects[0] ?? initialDashboardData.projects[0];
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = rows.map((row) =>
      applyFullExcelRowToProject(row, template, byId.get(row.id)),
    );
  }

  return normalizeAdminData(next);
}

export async function importAdminExcel(file: File, data: DashboardData) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const next = clone(data);

  const projectRows = readFirstAvailableSheet(workbook, [
    SHEETS.projects,
    LEGACY_SHEETS.projects,
  ]);
  const template = next.projects[0] ?? initialDashboardData.projects[0];

  const statusRows = readFirstAvailableSheet(workbook, [
    SHEETS.statuses,
    LEGACY_SHEETS.statuses,
  ]);
  const clientTypeRows = readFirstAvailableSheet(workbook, [
    SHEETS.clientTypes,
    LEGACY_SHEETS.clientTypes,
  ]);
  const clientSheetRows = readFirstAvailableSheet(workbook, [
    SHEETS.clients,
    LEGACY_SHEETS.clients,
  ]);
  const managerRows = readFirstAvailableSheet(workbook, [
    SHEETS.managers,
    LEGACY_SHEETS.managers,
  ]);
  const costCenterRows = readFirstAvailableSheet(workbook, [
    SHEETS.costCenters,
    LEGACY_SHEETS.costCenters,
  ]);

  if (statusRows.length) {
    setFilterGroupOptions(
      next.filters,
      "status",
      readOptionsFromRows(statusRows),
    );
  }

  if (clientTypeRows.length) {
    setFilterGroupOptions(
      next.filters,
      "clientType",
      readOptionsFromRows(clientTypeRows),
    );
  }

  if (clientSheetRows.length) {
    const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };
    clientSheetRows.forEach((row) => {
      const clientName = row.name ?? row.value;
      if (clientName) {
        clientTypeMap[clientName] = row.type ?? clientTypeMap[clientName] ?? "";
      }
    });
    next.filters.clientTypesByClient = clientTypeMap;
    setFilterOptions(next, "client", Object.keys(clientTypeMap));
    setFilterOptions(
      next,
      "clientType",
      uniqueValues([
        ...getFilterOptions(next, "clientType"),
        ...Object.values(clientTypeMap),
      ]),
    );
  }

  if (managerRows.length) {
    next.filters.projectManagers = uniqueValues(
      readOptionsFromRows(managerRows),
    );
  }

  if (costCenterRows.length) {
    next.filters.costCenterCodes = uniqueValues(
      readOptionsFromRows(costCenterRows),
    );
  }

  if (projectRows.length) {
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = projectRows.map((row) =>
      applyFullExcelRowToProject(row, template, byId.get(row.id)),
    );
  }

  const legacySectionSheets: Array<[string, keyof ProjectRecord["dashboard"]]> =
    [
      ["BudgetRows", "budgetRows"],
      ["DefinedCosts", "definedCosts"],
      ["ActualCosts", "actualCosts"],
      ["CostRows", "costRows"],
      ["ContractRows", "contractRows"],
    ];
  const importedSections = legacySectionSheets.map(
    ([sheetName, sectionKey]) =>
      [readSheet(workbook, sheetName), sectionKey] as const,
  );
  const summary = readSheet(workbook, "Summary");

  if (importedSections.some(([rows]) => rows.length) || summary.length) {
    next.projects = next.projects.map((project) => {
      const updated = clone(project);
      importedSections.forEach(([rows, sectionKey]) =>
        applyScopedPairRows(updated, rows, sectionKey),
      );

      summary
        .filter((row) => row.projectId === updated.id)
        .forEach((row) => {
          if (row.key === "budgetEquivalent") {
            updated.dashboard.budgetEquivalent[1] = row.value;
          }
          if (row.key === "budgetRemaining") {
            updated.dashboard.budgetRemaining[1] = row.value;
          }
          if (row.key === "projectStatus") {
            updated.dashboard.projectStatus = row.value;
          }
        });

      return deriveProject(updated);
    });
  }

  return normalizeAdminData(next);
}
