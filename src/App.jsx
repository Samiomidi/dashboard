import { useEffect, useMemo, useRef, useState } from "react";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";
import * as XLSX from "xlsx";
import { DonutChart } from "./components/charts/DonutChart";
import { SCurveChart } from "./components/charts/SCurveChart";
import { BudgetCard } from "./components/dashboard/BudgetCard";
import { KpiCard } from "./components/dashboard/KpiCard";
import { MetricCard } from "./components/dashboard/MetricCard";
import { ProgressCard } from "./components/dashboard/ProgressCard";
import { ProjectInfoCard } from "./components/dashboard/ProjectInfoCard";
import {
  DatabaseIcon,
  DocumentIcon,
  FolderIcon,
  SettingsIcon,
} from "./components/icons";
import { FilterBar } from "./components/layout/FilterBar";
import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { ChartCard } from "./components/ui/ChartCard";
import { initialDashboardData, sidebarItems } from "./data/dashboardData";

const routes = {
  "/admin": "admin",
  "/": "home",
  "/dashboard": "dashboard",
  "/reporting": "reporting",
};

const paths = {
  admin: "/admin",
  dashboard: "/dashboard",
  home: "/",
  reporting: "/reporting",
};

const tabNames = {
  financial: "اطلاعات مالی پروژه",
  general: "اطلاعات کلی پروژه",
  progress: "اطلاعات پیشرفتی پروژه",
};

const DASHBOARD_STORAGE_KEY = "dashboard-admin-data";
const DASHBOARD_DATA_API = "/api/dashboard-data";
let currentAdminSearchQuery = "";

function loadDashboardData() {
  try {
    const stored = window.localStorage.getItem(DASHBOARD_STORAGE_KEY);
    return stored ? JSON.parse(stored) : initialDashboardData;
  } catch {
    return initialDashboardData;
  }
}

async function writeDashboardData(data) {
  window.localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(data));

  const response = await fetch(DASHBOARD_DATA_API, {
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  if (!response.ok) {
    throw new Error("Unable to write dashboard data");
  }
}

function clone(value) {
  return typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function matchesSearch(values, query) {
  const normalizedQuery = String(query ?? "")
    .trim()
    .toLowerCase();
  if (!normalizedQuery) return true;
  return values.some((value) =>
    String(value ?? "")
      .toLowerCase()
      .includes(normalizedQuery),
  );
}

function toLatinDigits(value) {
  const map = {
    "۰": "0",
    "۱": "1",
    "۲": "2",
    "۳": "3",
    "۴": "4",
    "۵": "5",
    "۶": "6",
    "۷": "7",
    "۸": "8",
    "۹": "9",
    "٠": "0",
    "١": "1",
    "٢": "2",
    "٣": "3",
    "٤": "4",
    "٥": "5",
    "٦": "6",
    "٧": "7",
    "٨": "8",
    "٩": "9",
  };

  return String(value ?? "").replace(/[۰-۹٠-٩]/g, (digit) => map[digit]);
}

function parseNumber(value) {
  const normalized = toLatinDigits(value)
    .replace(/,/g, "")
    .replace(/[^\d.-]/g, "");
  return Number(normalized) || 0;
}

function lastNumber(values) {
  const numeric = values
    .filter(
      (value) =>
        value !== null && value !== "" && Number.isFinite(Number(value)),
    )
    .map(Number);
  return numeric.length ? numeric[numeric.length - 1] : 0;
}

function ratioPercent(ratio) {
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

function ratioValue(ratio) {
  return Number.isFinite(ratio) ? ratio.toFixed(2) : "0.00";
}

function findDataset(chart, keyword) {
  return (
    chart.datasets.find((dataset) => dataset.label.includes(keyword)) ??
    chart.datasets[0]
  );
}

function deriveProject(project) {
  const next = clone(project);
  const chart = next.dashboard.sCurveChart;
  const planned = lastNumber(findDataset(chart, "برنامه").data);
  const actual = lastNumber(findDataset(chart, "واقعی").data);
  const spentProgress = lastNumber(findDataset(chart, "صرف").data);
  const totalCost = parseNumber(next.dashboard.costRows[0]?.[1]);
  const income = parseNumber(next.dashboard.costRows[2]?.[1]);

  const cpi = planned ? spentProgress / planned : 0;
  const spi = planned ? actual / planned : 0;
  const financial = totalCost ? income / totalCost : 0;

  next.dashboard.progress.percent = Math.round(actual);
  next.dashboard.progress.stats = [
    {
      label: "مدارک",
      value: `${Math.round(lastNumber(findDataset(chart, "مدارک").data))}٪`,
      highlight: true,
    },
    { label: "صرف شده", value: `${Math.round(spentProgress)}٪` },
    { label: "برنامه", value: `${Math.round(planned)}٪` },
  ];
  next.dashboard.kpis = [
    {
      ...next.dashboard.kpis[0],
      title: "CPI",
      value: ratioValue(cpi),
      percent: ratioPercent(cpi),
    },
    {
      ...next.dashboard.kpis[1],
      title: "SPI",
      value: ratioValue(spi),
      percent: ratioPercent(spi),
    },
    {
      ...next.dashboard.kpis[2],
      title: "مالی",
      value: ratioValue(financial),
      percent: ratioPercent(financial),
    },
  ];

  return next;
}

function appendSheet(workbook, rows, name) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), name);
}

function readSheet(workbook, name) {
  const sheet = workbook.Sheets[name];
  return sheet ? XLSX.utils.sheet_to_json(sheet, { defval: "" }) : [];
}

function downloadTabExcel(project, tab) {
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

async function importTabExcel(file, tab, project) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const next = clone(project);

  if (tab === "general") {
    applyGeneralRows(next, readSheet(workbook, "General"));
  }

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
    if (byKey.budgetEquivalent !== undefined)
      next.dashboard.budgetEquivalent[1] = byKey.budgetEquivalent;
    if (byKey.budgetRemaining !== undefined)
      next.dashboard.budgetRemaining[1] = byKey.budgetRemaining;
    if (byKey.costToBudgetSpent !== undefined)
      next.dashboard.costToBudgetChart.data[0] =
        Number(byKey.costToBudgetSpent) || 0;
    if (byKey.costToBudgetRemaining !== undefined)
      next.dashboard.costToBudgetChart.data[1] =
        Number(byKey.costToBudgetRemaining) || 0;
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

function pairRows(rows) {
  return rows.map(([label, value], index) => ({
    order: index + 1,
    label,
    value,
  }));
}

function applyPairRows(targetRows, importedRows) {
  importedRows.forEach((row) => {
    const index = Number(row.order) - 1;
    if (targetRows[index])
      targetRows[index] = [row.label || targetRows[index][0], row.value];
  });
}

function generalRows(project) {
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

function applyGeneralRows(project, rows) {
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
  if (values.startDate !== undefined)
    project.dashboard.projectInfo[4][1] = values.startDate;
  if (values.finishDate !== undefined)
    project.dashboard.projectInfo[3][1] = values.finishDate;
}

function optionRows(options = []) {
  return options.map((value, index) => ({ order: index + 1, value }));
}

function readOptions(workbook, sheetName) {
  return readSheet(workbook, sheetName)
    .map((row) => row.value)
    .filter(Boolean);
}

function clientRows(data) {
  const clientTypeMap = getClientTypeMap(data);
  return getFilterOptions(data, "client").map((client, index) => ({
    order: index + 1,
    name: client,
    type: clientTypeMap[client] ?? "",
  }));
}

function projectMasterRows(data) {
  return data.projects.map((project, index) => ({
    order: index + 1,
    id: project.id,
    name: project.name,
    status: project.status,
    clientType: project.clientType,
    client: project.client,
    manager: project.manager,
    costCenterCode: project.costCenterCode,
    startDate: project.dashboard.projectInfo[4]?.[1] ?? "",
    finishDate: project.dashboard.projectInfo[3]?.[1] ?? "",
  }));
}

function scopedPairRows(projects, sectionKey) {
  return projects.flatMap((project) =>
    (project.dashboard[sectionKey] ?? []).map(([label, value], index) => ({
      projectId: project.id,
      order: index + 1,
      label,
      value,
    })),
  );
}

function summaryRows(projects) {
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

function downloadAdminExcel(data) {
  const workbook = XLSX.utils.book_new();
  appendSheet(workbook, projectMasterRows(data), "Projects");
  appendSheet(
    workbook,
    optionRows(
      data.filters.filterGroups.find((item) => item.id === "status")?.options,
    ),
    "StatusOptions",
  );
  appendSheet(
    workbook,
    optionRows(
      data.filters.filterGroups.find((item) => item.id === "clientType")
        ?.options,
    ),
    "ClientTypes",
  );
  appendSheet(workbook, clientRows(data), "Clients");
  appendSheet(
    workbook,
    optionRows(data.filters.projectManagers),
    "ProjectManagers",
  );
  appendSheet(
    workbook,
    optionRows(data.filters.costCenterCodes),
    "CostCenters",
  );
  appendSheet(
    workbook,
    scopedPairRows(data.projects, "budgetRows"),
    "BudgetRows",
  );
  appendSheet(
    workbook,
    scopedPairRows(data.projects, "definedCosts"),
    "DefinedCosts",
  );
  appendSheet(
    workbook,
    scopedPairRows(data.projects, "actualCosts"),
    "ActualCosts",
  );
  appendSheet(workbook, scopedPairRows(data.projects, "costRows"), "CostRows");
  appendSheet(
    workbook,
    scopedPairRows(data.projects, "contractRows"),
    "ContractRows",
  );
  appendSheet(workbook, summaryRows(data.projects), "Summary");
  XLSX.writeFile(workbook, "admin-master-data.xlsx");
}

function downloadSectionExcel(data, section) {
  const workbook = XLSX.utils.book_new();
  const sectionRows = {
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

async function importSectionExcel(file, section, data) {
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
  if (section === "clientTypes")
    setFilterOptions(
      next,
      "clientType",
      rows.map((row) => row.value),
    );
  if (section === "managers")
    next.filters.projectManagers = uniqueValues(rows.map((row) => row.value));
  if (section === "costCenters")
    next.filters.costCenterCodes = uniqueValues(rows.map((row) => row.value));
  if (section === "projects") {
    const template = next.projects[0] ?? initialDashboardData.projects[0];
    const byId = new Map(next.projects.map((project) => [project.id, project]));
    next.projects = rows.map((row) =>
      buildAdminProject(row, byId.get(row.id) ?? template),
    );
  }

  return normalizeAdminData(next);
}

function setFilterGroupOptions(filters, id, options) {
  if (!options.length) return;
  filters.filterGroups = filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options } : group,
  );
}

function uniqueValues(values) {
  return [
    ...new Set(
      values.map((value) => String(value ?? "").trim()).filter(Boolean),
    ),
  ];
}

function getFilterOptions(data, id) {
  return (
    data.filters.filterGroups.find((group) => group.id === id)?.options ?? []
  );
}

function setFilterOptions(data, id, options) {
  data.filters.filterGroups = data.filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options: uniqueValues(options) } : group,
  );
}

function setDraftFilterOptions(data, id, options) {
  data.filters.filterGroups = data.filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options } : group,
  );
}

function getClientTypeMap(data) {
  return {
    ...(data.filters.clientTypesByClient ?? {}),
    ...Object.fromEntries(
      data.projects
        .map((project) => [project.client, project.clientType])
        .filter(([client]) => client),
    ),
  };
}

function normalizeAdminData(data) {
  const next = clone(data);
  if (!next.projects?.length) {
    next.projects = clone(initialDashboardData.projects);
  }
  const clientTypeMap = getClientTypeMap(next);
  next.filters.clientTypesByClient = clientTypeMap;
  setFilterOptions(
    next,
    "projects",
    next.projects.map((project) => project.name),
  );
  setFilterOptions(
    next,
    "status",
    uniqueValues([
      ...getFilterOptions(next, "status"),
      ...next.projects.map((project) => project.status),
    ]),
  );
  setFilterOptions(
    next,
    "clientType",
    uniqueValues([
      ...getFilterOptions(next, "clientType"),
      ...Object.values(clientTypeMap),
    ]),
  );
  setFilterOptions(
    next,
    "client",
    uniqueValues([
      ...getFilterOptions(next, "client"),
      ...Object.keys(clientTypeMap),
      ...next.projects.map((project) => project.client),
    ]),
  );
  next.filters.projectManagers = uniqueValues([
    ...(next.filters.projectManagers ?? []),
    ...next.projects.map((project) => project.manager),
  ]);
  next.filters.costCenterCodes = uniqueValues([
    ...(next.filters.costCenterCodes ?? []),
    ...next.projects.map((project) => project.costCenterCode),
  ]);
  return next;
}

function applyScopedPairRows(project, rows, sectionKey) {
  const projectRows = rows.filter((row) => row.projectId === project.id);
  if (!projectRows.length) return;
  project.dashboard[sectionKey] = projectRows
    .sort((a, b) => Number(a.order) - Number(b.order))
    .map((row) => [row.label, row.value]);
}

function buildAdminProject(row, template) {
  const baseTemplate = template ?? initialDashboardData.projects[0];
  const project = clone(baseTemplate);
  project.id = row.id || baseTemplate.id;
  project.name = row.name || baseTemplate.name;
  project.status = row.status || baseTemplate.status;
  project.clientType = row.clientType || baseTemplate.clientType;
  project.client = row.client || baseTemplate.client;
  project.manager = row.manager || baseTemplate.manager;
  project.costCenterCode = row.costCenterCode || baseTemplate.costCenterCode;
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

async function importAdminExcel(file, data) {
  const workbook = XLSX.read(await file.arrayBuffer());
  const next = clone(data);
  const projectRows = readSheet(workbook, "Projects");
  const template = next.projects[0] ?? initialDashboardData.projects[0];

  setFilterGroupOptions(
    next.filters,
    "status",
    readOptions(workbook, "StatusOptions"),
  );
  setFilterGroupOptions(
    next.filters,
    "clientType",
    readOptions(workbook, "ClientTypes"),
  );
  const clientSheetRows = readSheet(workbook, "Clients");
  const clientTypeMap = { ...(next.filters.clientTypesByClient ?? {}) };
  clientSheetRows.forEach((row) => {
    const clientName = row.name ?? row.value;
    if (clientName)
      clientTypeMap[clientName] = row.type ?? clientTypeMap[clientName] ?? "";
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
    next.projects = projectRows.map((row) =>
      buildAdminProject(row, byId.get(row.id) ?? template),
    );
  }

  const sectionSheets = [
    ["BudgetRows", "budgetRows"],
    ["DefinedCosts", "definedCosts"],
    ["ActualCosts", "actualCosts"],
    ["CostRows", "costRows"],
    ["ContractRows", "contractRows"],
  ];
  const importedSections = sectionSheets.map(([sheetName, sectionKey]) => [
    readSheet(workbook, sheetName),
    sectionKey,
  ]);
  const summary = readSheet(workbook, "Summary");

  next.projects = next.projects.map((project) => {
    const updated = clone(project);
    importedSections.forEach(([rows, sectionKey]) =>
      applyScopedPairRows(updated, rows, sectionKey),
    );

    summary
      .filter((row) => row.projectId === updated.id)
      .forEach((row) => {
        if (row.key === "budgetEquivalent")
          updated.dashboard.budgetEquivalent[1] = row.value;
        if (row.key === "budgetRemaining")
          updated.dashboard.budgetRemaining[1] = row.value;
        if (row.key === "projectStatus")
          updated.dashboard.projectStatus = row.value;
      });

    return deriveProject(updated);
  });

  return normalizeAdminData(next);
}

function optionChanges(label, before = [], after = []) {
  const added = after.filter((item) => !before.includes(item));
  const removed = before.filter((item) => !after.includes(item));
  const rows = [];
  if (added.length)
    rows.push(
      `${added.length} مورد اضافه شد: ${added.slice(0, 5).join("، ")}${added.length > 5 ? " و ..." : ""}`,
    );
  if (removed.length)
    rows.push(
      `${removed.length} مورد حذف شد: ${removed.slice(0, 5).join("، ")}${removed.length > 5 ? " و ..." : ""}`,
    );
  return rows.length ? { title: label, rows } : null;
}

function rowValue(row, key) {
  return row?.[key] ?? "";
}

function projectChanges(beforeData, afterData) {
  const beforeRows = projectMasterRows(beforeData);
  const afterRows = projectMasterRows(afterData);
  const beforeById = new Map(beforeRows.map((row) => [row.id, row]));
  const afterById = new Map(afterRows.map((row) => [row.id, row]));
  const added = afterRows
    .filter((row) => !beforeById.has(row.id))
    .map((row) => row.name || row.id);
  const removed = beforeRows
    .filter((row) => !afterById.has(row.id))
    .map((row) => row.name || row.id);
  const changedFields = [
    "name",
    "status",
    "clientType",
    "client",
    "manager",
    "costCenterCode",
    "startDate",
    "finishDate",
  ];
  const updated = afterRows
    .filter((row) => beforeById.has(row.id))
    .filter((row) =>
      changedFields.some(
        (key) => rowValue(row, key) !== rowValue(beforeById.get(row.id), key),
      ),
    )
    .map((row) => row.name || row.id);
  const rows = [];
  if (added.length)
    rows.push(
      `${added.length} پروژه اضافه شد: ${added.slice(0, 5).join("، ")}${added.length > 5 ? " و ..." : ""}`,
    );
  if (removed.length)
    rows.push(
      `${removed.length} پروژه حذف شد: ${removed.slice(0, 5).join("، ")}${removed.length > 5 ? " و ..." : ""}`,
    );
  if (updated.length)
    rows.push(
      `${updated.length} پروژه ویرایش شد: ${updated.slice(0, 5).join("، ")}${updated.length > 5 ? " و ..." : ""}`,
    );
  return rows.length ? { title: "پروژه‌ها", rows } : null;
}

function sectionChanges(beforeData, afterData, label, sectionKey) {
  const beforeRows = scopedPairRows(beforeData.projects, sectionKey);
  const afterRows = scopedPairRows(afterData.projects, sectionKey);
  const beforeMap = new Map(
    beforeRows.map((row) => [`${row.projectId}-${row.order}`, row]),
  );
  const changed = afterRows.filter((row) => {
    const previous = beforeMap.get(`${row.projectId}-${row.order}`);
    return (
      !previous || previous.label !== row.label || previous.value !== row.value
    );
  });
  return changed.length
    ? { title: label, rows: [`${changed.length} ردیف تغییر کرده است.`] }
    : null;
}

function adminChangeSummary(beforeData, afterData) {
  const getGroup = (data, id) =>
    data.filters.filterGroups.find((group) => group.id === id)?.options ?? [];
  return [
    projectChanges(beforeData, afterData),
    optionChanges(
      "وضعیت‌ها",
      getGroup(beforeData, "status"),
      getGroup(afterData, "status"),
    ),
    optionChanges(
      "نوع کارفرما",
      getGroup(beforeData, "clientType"),
      getGroup(afterData, "clientType"),
    ),
    optionChanges(
      "کارفرماها",
      getGroup(beforeData, "client"),
      getGroup(afterData, "client"),
    ),
    optionChanges(
      "مدیران پروژه",
      beforeData.filters.projectManagers,
      afterData.filters.projectManagers,
    ),
    optionChanges(
      "کدهای مرکز هزینه",
      beforeData.filters.costCenterCodes,
      afterData.filters.costCenterCodes,
    ),
    sectionChanges(beforeData, afterData, "اطلاعات بودجه", "budgetRows"),
    sectionChanges(beforeData, afterData, "بودجه تعریف شده", "definedCosts"),
    sectionChanges(beforeData, afterData, "هزینه انجام شده", "actualCosts"),
    sectionChanges(
      beforeData,
      afterData,
      "هزینه‌ها و صورت وضعیت‌ها",
      "costRows",
    ),
    sectionChanges(beforeData, afterData, "اطلاعات قرارداد", "contractRows"),
  ].filter(Boolean);
}

function modeFromPath() {
  return routes[window.location.pathname] ?? "home";
}

export default function App() {
  const [mode, setMode] = useState(modeFromPath);
  const [isDark, setIsDark] = useState(
    () => loadDashboardData().preferences?.theme === "dark",
  );
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [dashboardData, setDashboardData] = useState(loadDashboardData);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => loadDashboardData().projects[0]?.id,
  );
  const [pendingDraft, setPendingDraft] = useState(null);

  useEffect(() => {
    function handlePopState() {
      setMode(modeFromPath());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      DASHBOARD_STORAGE_KEY,
      JSON.stringify(dashboardData),
    );
  }, [dashboardData]);

  useEffect(() => {
    fetch(DASHBOARD_DATA_API)
      .then((response) => (response.ok ? response.json() : null))
      .then((remoteData) => {
        if (!remoteData) return;
        const normalized = normalizeAdminData(remoteData);
        setDashboardData(normalized);
        setSelectedProjectId(normalized.projects[0]?.id);
        setIsDark(normalized.preferences?.theme === "dark");
      })
      .catch(() => {});
  }, []);

  const selectedProject =
    dashboardData.projects.find(
      (project) => project.id === selectedProjectId,
    ) ?? dashboardData.projects[0];

  function navigate(nextMode) {
    window.history.pushState({}, "", paths[nextMode]);
    setMode(nextMode);
  }

  function persistData(nextData) {
    const normalized = normalizeAdminData(nextData);
    setDashboardData(normalized);
    setSelectedProjectId(normalized.projects[0]?.id);
    writeDashboardData(normalized).catch(() => {});
    return normalized;
  }

  function handleToggleTheme() {
    const nextIsDark = !isDark;
    const nextData = {
      ...dashboardData,
      preferences: {
        ...(dashboardData.preferences ?? {}),
        theme: nextIsDark ? "dark" : "light",
      },
    };
    setIsDark(nextIsDark);
    persistData(nextData);
  }

  function saveProject(nextProject) {
    const calculated = deriveProject(nextProject);
    setDashboardData((current) => {
      const nextData = {
        ...current,
        projects: current.projects.map((project) =>
          project.id === calculated.id ? calculated : project,
        ),
      };
      persistData(nextData);
      return nextData;
    });
    setSelectedProjectId(calculated.id);
    return calculated;
  }

  function handleTemporaryPreview(nextProject) {
    const calculated = saveProject(nextProject);
    setPendingDraft(calculated);
    navigate("dashboard");
  }

  function handleFinalSubmit(nextProject) {
    saveProject(nextProject);
    setPendingDraft(null);
    navigate("dashboard");
  }

  function handleSaveProject(nextProject) {
    const calculated = saveProject(nextProject);
    setPendingDraft(null);
    return calculated;
  }

  return (
    <div
      dir="rtl"
      className={[
        "min-h-screen font-sans text-slate-800 transition-colors duration-300",
        isDark ? "dark bg-[#07111f] text-slate-100" : "bg-slate-100",
      ].join(" ")}
    >
      {mode === "home" && (
        <HomeScreen
          isDark={isDark}
          onOpenAdmin={() => navigate("admin")}
          onOpenDashboard={() => navigate("dashboard")}
          onOpenReporting={() => navigate("reporting")}
          onToggleTheme={handleToggleTheme}
        />
      )}
      {mode === "home" && (
        <button
          className="fixed left-4 top-20 z-20 rounded-lg border border-emerald-200 bg-white px-4 py-3 text-sm font-black text-emerald-700 shadow-xl shadow-slate-200/70 transition hover:-translate-y-0.5 hover:bg-emerald-50 dark:border-emerald-400/30 dark:bg-[#0b1626] dark:text-emerald-300 dark:shadow-black/30 dark:hover:bg-emerald-500/10"
          onClick={() => navigate("admin")}
          type="button"
        >
          پنل ادمین اطلاعات پایه
        </button>
      )}

      {mode === "dashboard" && (
        <DashboardView
          isDark={isDark}
          isSidebarCollapsed={isSidebarCollapsed}
          onBackHome={() => navigate("home")}
          onConfirmDraft={() => setPendingDraft(null)}
          onReturnToReporting={() => navigate("reporting")}
          onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
          onToggleTheme={handleToggleTheme}
          pendingDraft={pendingDraft}
          filters={dashboardData.filters}
          selectedProject={selectedProject}
        />
      )}

      {mode === "reporting" && (
        <ReportingPanel
          data={dashboardData}
          isDark={isDark}
          isSidebarCollapsed={isSidebarCollapsed}
          onBackHome={() => navigate("home")}
          onFinalSubmit={handleFinalSubmit}
          onSaveProject={handleSaveProject}
          onSidebarToggle={() => setIsSidebarCollapsed((value) => !value)}
          onTemporaryPreview={handleTemporaryPreview}
          onToggleTheme={handleToggleTheme}
          selectedProjectId={selectedProjectId}
        />
      )}

      {mode === "admin" && (
        <AdminPanel
          data={dashboardData}
          isDark={isDark}
          onBackHome={() => navigate("home")}
          onDataChange={(nextData) => {
            persistData({
              ...nextData,
              preferences: {
                ...(nextData.preferences ?? {}),
                theme: isDark ? "dark" : "light",
              },
            });
          }}
          onToggleTheme={handleToggleTheme}
        />
      )}
    </div>
  );
}

function HomeScreen({
  isDark,
  onOpenAdmin,
  onOpenDashboard,
  onOpenReporting,
  onToggleTheme,
}) {
  return (
    <main className="flex min-h-screen flex-col bg-slate-100 transition-colors dark:bg-[#07111f]">
      <Header isDark={isDark} onToggleTheme={onToggleTheme} />
      <section className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-3xl rounded-lg border border-slate-200 bg-white p-5 text-center shadow-xl shadow-slate-200/70 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/30">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <FolderIcon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            سامانه مدیریت و گزارش‌دهی پروژه
          </h1>
          <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
            مسیر موردنظر را انتخاب کن.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <HomeButton
              onClick={onOpenReporting}
              title="ورود به پنل گزارش‌دهی"
              subtitle="ورود اطلاعات و ثبت گزارش"
            />
            <HomeButton
              onClick={onOpenDashboard}
              title="ورود به داشبورد مدیریتی"
              subtitle="مشاهده داشبوردهای مدیریتی"
            />
          </div>
        </div>
      </section>
    </main>
  );
}

function HomeButton({ onClick, subtitle, title }) {
  return (
    <button
      className="min-h-36 rounded-lg border border-slate-200 bg-slate-50 p-5 text-right transition hover:border-emerald-300 hover:bg-emerald-50 hover:shadow-lg hover:shadow-emerald-900/10 dark:border-slate-700 dark:bg-[#132136] dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10"
      onClick={onClick}
      type="button"
    >
      <div className="text-lg font-black text-slate-900 dark:text-white">
        {title}
      </div>
      <div className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
        {subtitle}
      </div>
    </button>
  );
}

function AdminPanel({ data, isDark, onBackHome, onDataChange, onToggleTheme }) {
  const fileInputRef = useRef(null);
  const sectionFileInputRef = useRef(null);
  const [message, setMessage] = useState("");
  const [pendingImport, setPendingImport] = useState(null);
  const [activeAdminTab, setActiveAdminTab] = useState("clients");
  const [adminSearch, setAdminSearch] = useState("");
  const workingData = pendingImport?.data ?? data;
  const [editingData, setEditingData] = useState(() => clone(workingData));
  const hasUnsavedTabChanges =
    JSON.stringify(editingData) !== JSON.stringify(workingData);
  currentAdminSearchQuery = adminSearch;
  const statusOptions =
    workingData.filters.filterGroups.find((item) => item.id === "status")
      ?.options ?? [];
  const clientOptions =
    workingData.filters.filterGroups.find((item) => item.id === "client")
      ?.options ?? [];
  const clientTypeOptions =
    workingData.filters.filterGroups.find((item) => item.id === "clientType")
      ?.options ?? [];
  const summaryCards = [
    { label: "پروژه‌ها", value: workingData.projects.length },
    { label: "وضعیت‌ها", value: statusOptions.length },
    { label: "کارفرماها", value: clientOptions.length },
    { label: "نوع کارفرما", value: clientTypeOptions.length },
    {
      label: "مدیران پروژه",
      value: workingData.filters.projectManagers.length,
    },
    {
      label: "کدهای مرکز هزینه",
      value: workingData.filters.costCenterCodes.length,
    },
  ];
  const adminTabs = [
    { id: "clientTypes", label: "نوع کارفرما" },
    { id: "clients", label: "کارفرماها" },
    { id: "statuses", label: "وضعیت‌های کلان" },
    { id: "managers", label: "مدیران پروژه" },
    { id: "costCenters", label: "مراکز هزینه" },
    { id: "projects", label: "پروژه‌ها و تخصیص‌ها" },
  ];

  useEffect(() => {
    setEditingData(clone(workingData));
    setAdminSearch("");
  }, [workingData, activeAdminTab]);

  function previewData(nextData, successMessage, shouldNormalize = true) {
    const nextWorkingData = shouldNormalize
      ? normalizeAdminData(nextData)
      : nextData;
    const changes = adminChangeSummary(
      data,
      normalizeAdminData(nextWorkingData),
    );
    setPendingImport({ changes, data: nextWorkingData });
    setMessage(
      changes.length ? successMessage : "تغییری نسبت به اطلاعات فعلی پیدا نشد.",
    );
  }

  function resetDraftToSavedProject() {
    const savedProject =
      data.projects.find((project) => project.id === draft.id) ??
      data.projects[0];
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("");
  }

  function resetDraftToSavedProject() {
    const savedProject =
      data.projects.find((project) => project.id === draft.id) ??
      data.projects[0];
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("");
  }

  function resetDraftToSavedProject() {
    const savedProject =
      data.projects.find((project) => project.id === draft.id) ??
      data.projects[0];
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("");
  }

  function resetDraftToSavedProject() {
    const savedProject =
      data.projects.find((project) => project.id === draft.id) ??
      data.projects[0];
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("");
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const nextData = await importAdminExcel(file, data);
      previewData(
        nextData,
        "فایل اکسل خوانده شد. تغییرات را بررسی کن و در صورت تایید ثبت نهایی بزن.",
      );
    } catch {
      setMessage(
        "فایل اکسل با قالب اطلاعات پایه سازگار نیست. اول قالب خروجی را بگیر و همان ساختار شیت‌ها را پر کن.",
      );
    } finally {
      event.target.value = "";
    }
  }

  async function handleSectionImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const nextData = await importSectionExcel(
        file,
        activeAdminTab,
        workingData,
      );
      previewData(
        nextData,
        "فایل این بخش خوانده شد. تغییرات را بررسی کن و در صورت تایید ثبت نهایی بزن.",
      );
    } catch {
      setMessage("فایل اکسل این بخش با قالب مورد انتظار سازگار نیست.");
    } finally {
      event.target.value = "";
    }
  }

  function confirmPendingImport() {
    if (!pendingImport) return;
    onDataChange(normalizeAdminData(pendingImport.data));
    setPendingImport(null);
    setMessage("تغییرات تایید و در داده‌های سیستم ذخیره شد.");
  }

  function saveCurrentTab() {
    onDataChange(normalizeAdminData(editingData));
    setPendingImport(null);
    setMessage("اطلاعات این تب ثبت شد.");
  }

  function cancelCurrentTabChanges() {
    setEditingData(clone(workingData));
    setMessage("");
  }

  return (
    <main className="min-h-screen bg-slate-100 transition-colors dark:bg-[#07111f]">
      <Header isDark={isDark} onToggleTheme={onToggleTheme} />
      <section className="mx-auto grid w-full max-w-[1200px] gap-4 p-3 sm:p-4 lg:p-6">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/25">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <SettingsIcon className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white">
                  پنل ادمین اطلاعات پایه
                </h1>
                <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
                  اینجا اطلاعات ثابت سیستم مثل پروژه‌ها، وضعیت‌ها، کارفرماها،
                  مدیران پروژه، کدهای مرکز هزینه و ردیف‌های پایه مالی را یکجا از
                  اکسل وارد می‌کنی.
                </p>
              </div>
            </div>
            <button
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={onBackHome}
              type="button"
            >
              بازگشت به خانه
            </button>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              className="h-11 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
              onClick={() => downloadAdminExcel(data)}
              type="button"
            >
              خروجی قالب اطلاعات پایه
            </button>
            <button
              className="h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              ورود اطلاعات پایه از اکسل
            </button>
            <input
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleImport}
              ref={fileInputRef}
              type="file"
            />
          </div>

          {message && (
            <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {message}
            </div>
          )}
          {pendingImport && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-400/30 dark:bg-amber-500/10">
              <div className="text-sm font-black text-amber-900 dark:text-amber-100">
                تغییرات فایل اکسل نسبت به داده‌های فعلی
              </div>
              <div className="mt-3 grid gap-2">
                {pendingImport.changes.length ? (
                  pendingImport.changes.map((group) => (
                    <div
                      className="rounded-lg bg-white/70 p-3 dark:bg-[#0b1626]/70"
                      key={group.title}
                    >
                      <div className="text-xs font-black text-slate-900 dark:text-white">
                        {group.title}
                      </div>
                      <ul className="mt-2 grid gap-1 text-xs font-bold leading-6 text-slate-600 dark:text-slate-300">
                        {group.rows.map((row) => (
                          <li key={row}>{row}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                ) : (
                  <div className="rounded-lg bg-white/70 p-3 text-xs font-bold text-slate-600 dark:bg-[#0b1626]/70 dark:text-slate-300">
                    هیچ تغییری برای ثبت وجود ندارد.
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300"
                  onClick={() => setPendingImport(null)}
                  type="button"
                >
                  لغو
                </button>
                <button
                  className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950"
                  disabled={!pendingImport.changes.length}
                  onClick={confirmPendingImport}
                  type="button"
                >
                  تایید و ثبت نهایی
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summaryCards.map((card) => (
            <div
              className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]"
              key={card.label}
            >
              <div className="text-sm font-bold text-slate-500 dark:text-slate-400">
                {card.label}
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {card.value}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-2">
              {adminTabs.map((tab) => (
                <button
                  className={`h-10 rounded-lg px-3 text-xs font-black transition ${activeAdminTab === tab.id ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950" : "border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                  key={tab.id}
                  onClick={() => setActiveAdminTab(tab.id)}
                  type="button"
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-black text-slate-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
                disabled={!hasUnsavedTabChanges}
                onClick={cancelCurrentTabChanges}
                type="button"
              >
                لغو
              </button>
              <button
                className="h-10 rounded-lg bg-emerald-600 px-4 text-xs font-black text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
                disabled={!hasUnsavedTabChanges}
                onClick={saveCurrentTab}
                type="button"
              >
                ذخیره این تب
              </button>
              <button
                className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                onClick={() =>
                  downloadSectionExcel(workingData, activeAdminTab)
                }
                type="button"
              >
                خروجی اکسل همین بخش
              </button>
              <button
                className="h-10 rounded-lg border border-slate-200 px-3 text-xs font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
                onClick={() => sectionFileInputRef.current?.click()}
                type="button"
              >
                ورود اکسل همین بخش
              </button>
              <input
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleSectionImport}
                ref={sectionFileInputRef}
                type="file"
              />
            </div>
          </div>

          <label className="mt-4 grid gap-1 text-right">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              جستجو در همین تب
            </span>
            <input
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-500"
              onChange={(event) => setAdminSearch(event.target.value)}
              placeholder="نام پروژه، کارفرما، مدیر پروژه، کد یا هر متن دیگر..."
              value={adminSearch}
            />
          </label>

          <div className="mt-4">
            {activeAdminTab === "clientTypes" && (
              <SimpleOptionsAdminSection
                data={editingData}
                label="نوع کارفرما"
                onChange={setEditingData}
                section="clientTypes"
                values={
                  editingData.filters.filterGroups.find(
                    (item) => item.id === "clientType",
                  )?.options ?? []
                }
              />
            )}
            {activeAdminTab === "clients" && (
              <ClientsAdminSection
                data={editingData}
                onChange={setEditingData}
                searchQuery={adminSearch}
              />
            )}
            {activeAdminTab === "statuses" && (
              <SimpleOptionsAdminSection
                data={editingData}
                label="وضعیت کلان"
                onChange={setEditingData}
                section="statuses"
                values={
                  editingData.filters.filterGroups.find(
                    (item) => item.id === "status",
                  )?.options ?? []
                }
              />
            )}
            {activeAdminTab === "managers" && (
              <SimpleOptionsAdminSection
                data={editingData}
                label="مدیر پروژه"
                onChange={setEditingData}
                section="managers"
                values={editingData.filters.projectManagers}
              />
            )}
            {activeAdminTab === "costCenters" && (
              <SimpleOptionsAdminSection
                data={editingData}
                label="کد مرکز هزینه"
                onChange={setEditingData}
                section="costCenters"
                values={editingData.filters.costCenterCodes}
              />
            )}
            {activeAdminTab === "projects" && (
              <ProjectsAdminSection
                data={editingData}
                onChange={setEditingData}
                searchQuery={adminSearch}
              />
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]">
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            شیت‌های قابل ورود
          </h2>
          <div className="mt-3 grid gap-2 text-sm font-bold text-slate-600 dark:text-slate-300 sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Projects",
              "StatusOptions",
              "ClientTypes",
              "Clients",
              "ProjectManagers",
              "CostCenters",
              "BudgetRows",
              "DefinedCosts",
              "ActualCosts",
              "CostRows",
              "ContractRows",
              "Summary",
            ].map((sheet) => (
              <div
                className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-[#132136]"
                key={sheet}
              >
                {sheet}
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function SimpleOptionsAdminSection({
  data,
  label,
  onChange,
  searchQuery = "",
  section,
  values,
}) {
  function updateValues(nextValues) {
    const next = clone(data);
    if (section === "clientTypes")
      setDraftFilterOptions(next, "clientType", nextValues);
    if (section === "statuses")
      setDraftFilterOptions(next, "status", nextValues);
    if (section === "managers") next.filters.projectManagers = nextValues;
    if (section === "costCenters") next.filters.costCenterCodes = nextValues;
    onChange(next);
  }

  return (
    <OptionListEditor
      label={label}
      onChange={updateValues}
      searchQuery={searchQuery}
      values={values}
    />
  );
}

function ClientsAdminSection({ data, onChange }) {
  const clientTypeMap = getClientTypeMap(data);
  const clientTypes = getFilterOptions(data, "clientType");
  const clients = getFilterOptions(data, "client");

  function updateRows(rows) {
    const next = clone(data);
    const nextMap = {};
    rows.forEach((row) => {
      if (row.name.trim()) nextMap[row.name.trim()] = row.type;
    });
    next.filters.clientTypesByClient = nextMap;
    setDraftFilterOptions(
      next,
      "client",
      rows.map((row) => row.name),
    );
    setDraftFilterOptions(next, "clientType", clientTypes);
    next.projects = next.projects.map((project) => ({
      ...project,
      clientType: nextMap[project.client] ?? project.clientType,
    }));
    onChange(next);
  }

  const rows = clients.map((client) => ({
    name: client,
    type: clientTypeMap[client] ?? clientTypes[0] ?? "",
  }));
  const visibleRows = rows
    .map((row, index) => ({ index, row }))
    .filter(({ row }) =>
      matchesSearch([row.name, row.type], currentAdminSearchQuery),
    );

  return (
    <div className="grid gap-3">
      <div className="text-sm font-bold text-slate-500 dark:text-slate-400">
        اینجا برای هر کارفرما نوعش را تعریف کن. بعد در فرم پروژه، نوع کارفرما
        فقط خواندنی نمایش داده می‌شود.
      </div>
      <div className="grid gap-3">
        {visibleRows.map(({ index, row }) => (
          <div
            className="grid gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)_auto]"
            key={`client-row-${index}`}
          >
            <TextField
              label="نام کارفرما"
              value={row.name}
              onChange={(value) =>
                updateRows(
                  rows.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, name: value } : item,
                  ),
                )
              }
            />
            <SelectField
              label="نوع کارفرما"
              options={clientTypes}
              value={row.type}
              onChange={(value) =>
                updateRows(
                  rows.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, type: value } : item,
                  ),
                )
              }
            />
            <button
              className="h-10 self-end rounded-lg border border-rose-200 px-3 text-xs font-black text-rose-600 dark:border-rose-400/30 dark:text-rose-300"
              onClick={() =>
                updateRows(rows.filter((_, itemIndex) => itemIndex !== index))
              }
              type="button"
            >
              حذف
            </button>
          </div>
        ))}
      </div>
      <button
        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        onClick={() =>
          updateRows([
            ...rows,
            {
              name: `کارفرمای جدید ${rows.length + 1}`,
              type: clientTypes[0] ?? "",
            },
          ])
        }
        type="button"
      >
        افزودن کارفرما
      </button>
    </div>
  );
}

function ProjectsAdminSection({ data, onChange }) {
  const statuses = getFilterOptions(data, "status");
  const clients = getFilterOptions(data, "client");
  const clientTypeMap = getClientTypeMap(data);
  const managers = data.filters.projectManagers;
  const costCenters = data.filters.costCenterCodes;
  const visibleProjects = data.projects.filter((project) =>
    matchesSearch(
      [
        project.id,
        project.name,
        project.status,
        project.client,
        clientTypeMap[project.client] ?? project.clientType,
        project.manager,
        project.costCenterCode,
      ],
      currentAdminSearchQuery,
    ),
  );

  function updateProject(projectId, patch) {
    const next = clone(data);
    next.projects = next.projects.map((project) => {
      if (project.id !== projectId) return project;
      const updated = { ...project, ...patch };
      if (patch.client !== undefined)
        updated.clientType = clientTypeMap[patch.client] ?? "";
      updated.dashboard.projectInfo[0][1] = updated.client;
      updated.dashboard.projectInfo[1][1] = updated.id;
      updated.dashboard.projectInfo[2][1] = updated.manager;
      updated.dashboard.projectStatus = updated.status;
      return updated;
    });
    onChange(next);
  }

  function addProject() {
    const template = data.projects[0];
    const next = clone(data);
    const newId = `PRJ-${Date.now()}`;
    const project = buildAdminProject(
      {
        id: newId,
        name: "پروژه جدید",
        status: statuses[0] ?? "",
        client: clients[0] ?? "",
        clientType: clientTypeMap[clients[0]] ?? "",
        manager: managers[0] ?? "",
        costCenterCode: costCenters[0] ?? "",
      },
      template,
    );
    next.projects = [...next.projects, project];
    onChange(next);
  }

  function removeProject(projectId) {
    const next = clone(data);
    next.projects = next.projects.filter((project) => project.id !== projectId);
    onChange(next);
  }

  return (
    <div className="grid gap-3">
      {visibleProjects.map((project, index) => (
        <div
          className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700 md:grid-cols-2 xl:grid-cols-6"
          key={`project-row-${index}`}
        >
          <TextField
            label="نام پروژه"
            value={project.name}
            onChange={(value) => updateProject(project.id, { name: value })}
          />
          <TextField
            label="کد پروژه"
            value={project.id}
            onChange={(value) => updateProject(project.id, { id: value })}
          />
          <SelectField
            label="وضعیت کلان"
            options={statuses}
            value={project.status}
            onChange={(value) => updateProject(project.id, { status: value })}
          />
          <SelectField
            label="کارفرما"
            options={clients}
            value={project.client}
            onChange={(value) => updateProject(project.id, { client: value })}
          />
          <ReadOnlyField
            label="نوع کارفرما"
            value={clientTypeMap[project.client] ?? project.clientType ?? ""}
          />
          <SelectField
            label="مدیر پروژه"
            options={managers}
            value={project.manager}
            onChange={(value) => updateProject(project.id, { manager: value })}
          />
          <SelectField
            label="کد مرکز هزینه"
            options={costCenters}
            value={project.costCenterCode}
            onChange={(value) =>
              updateProject(project.id, { costCenterCode: value })
            }
          />
          <button
            className="h-10 self-end rounded-lg border border-rose-200 px-3 text-xs font-black text-rose-600 dark:border-rose-400/30 dark:text-rose-300"
            onClick={() => removeProject(project.id)}
            type="button"
          >
            حذف پروژه
          </button>
        </div>
      ))}
      <button
        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        onClick={addProject}
        type="button"
      >
        افزودن پروژه
      </button>
    </div>
  );
}

function OptionListEditor({ label, onChange, values }) {
  const visibleValues = values
    .map((value, index) => ({ index, value }))
    .filter(({ value }) =>
      matchesSearch([value, label], currentAdminSearchQuery),
    );

  return (
    <div className="grid gap-3">
      {visibleValues.map(({ index, value }) => (
        <div className="flex gap-2" key={`option-row-${index}`}>
          <TextField
            label={label}
            value={value}
            onChange={(nextValue) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index ? nextValue : item,
                ),
              )
            }
          />
          <button
            className="mt-5 h-10 rounded-lg border border-rose-200 px-3 text-xs font-black text-rose-600 dark:border-rose-400/30 dark:text-rose-300"
            onClick={() =>
              onChange(values.filter((_, itemIndex) => itemIndex !== index))
            }
            type="button"
          >
            حذف
          </button>
        </div>
      ))}
      <button
        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        onClick={() =>
          onChange([...values, `${label} جدید ${values.length + 1}`])
        }
        type="button"
      >
        افزودن {label}
      </button>
    </div>
  );
}

function DashboardView({
  filters,
  isDark,
  isSidebarCollapsed,
  onBackHome,
  onConfirmDraft,
  onReturnToReporting,
  onSidebarToggle,
  onToggleTheme,
  pendingDraft,
  selectedProject,
}) {
  const dashboard = selectedProject.dashboard;

  return (
    <>
      <Sidebar isCollapsed={isSidebarCollapsed} onToggle={onSidebarToggle} />
      <main
        className={`min-h-screen pb-28 transition-[margin] duration-300 md:pb-0 ${isSidebarCollapsed ? "md:mr-16" : "md:mr-56"}`}
      >
        <Header isDark={isDark} onToggleTheme={onToggleTheme} />
        <FilterBar filters={filters} />

        <section className="flex w-full flex-col gap-4 p-3 sm:p-4 lg:p-6">
          <div className="flex justify-end">
            <button
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={onBackHome}
              type="button"
            >
              بازگشت به خانه
            </button>
          </div>

          {pendingDraft && (
            <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/30 dark:bg-amber-500/10">
              <span className="text-sm font-bold text-amber-800 dark:text-amber-200">
                این داشبورد با ثبت موقت نمایش داده شده است. اگر نتیجه درست است
                تایید نهایی کن.
              </span>
              <div className="flex gap-2">
                <button
                  className="h-9 rounded-lg border border-amber-300 px-3 text-xs font-black text-amber-800 dark:border-amber-400/40 dark:text-amber-200"
                  onClick={onReturnToReporting}
                  type="button"
                >
                  بازگشت برای اصلاح
                </button>
                <button
                  className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-black text-white"
                  onClick={onConfirmDraft}
                  type="button"
                >
                  تایید نهایی
                </button>
              </div>
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1.5fr)]">
            <BudgetCard data={dashboard} />
            <MetricCard
              accent="blue"
              icon={<DatabaseIcon className="h-5 w-5" />}
              rows={dashboard.costRows}
              title="اطلاعات هزینه‌ها و صورت وضعیت‌ها"
            />
            <MetricCard
              accent="green"
              icon={<DocumentIcon className="h-5 w-5" />}
              rows={dashboard.contractRows}
              title="اطلاعات قرارداد"
            />
          </section>

          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <ChartCard title="نسبت هزینه به بودجه کل">
              <DonutChart {...dashboard.costToBudgetChart} isDark={isDark} />
            </ChartCard>
            <KpiCard kpis={dashboard.kpis} />
            <ChartCard
              className="md:col-span-2 xl:col-span-1"
              title="نسبت بودجه مصرف شده"
            >
              <DonutChart {...dashboard.budgetUsageChart} isDark={isDark} />
            </ChartCard>
          </section>

          <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <ProgressCard progress={dashboard.progress} />
            <ChartCard
              className="min-h-[340px] xl:col-span-2"
              title="نمودار S-Curve پروژه"
              titleAlign="left"
            >
              <SCurveChart chart={dashboard.sCurveChart} isDark={isDark} />
            </ChartCard>
          </section>

          <ProjectInfoCard
            info={dashboard.projectInfo}
            status={dashboard.projectStatus}
          />
        </section>
      </main>
    </>
  );
}

function ReportingPanel({
  data,
  isDark,
  isSidebarCollapsed,
  onBackHome,
  onFinalSubmit,
  onSaveProject,
  onSidebarToggle,
  onTemporaryPreview,
  onToggleTheme,
  selectedProjectId,
}) {
  const initialProject =
    data.projects.find((project) => project.id === selectedProjectId) ??
    data.projects[0];
  const projectMenuKey =
    sidebarItems[0]?.id ?? sidebarItems[0]?.label ?? "projects";
  const [activeMenu, setActiveMenu] = useState(projectMenuKey);
  const [projectTab, setProjectTab] = useState("general");
  const [draft, setDraft] = useState(() => clone(initialProject));
  const [message, setMessage] = useState("");
  const [isGeneralEditing, setIsGeneralEditing] = useState(false);
  const fileInputRef = useRef(null);
  const calculatedDraft = useMemo(() => deriveProject(draft), [draft]);
  const projectMenus = [
    { id: "general", title: tabNames.general },
    { id: "progress", title: tabNames.progress },
    { id: "financial", title: tabNames.financial },
  ];

  function patchDraft(updater) {
    setDraft((current) => {
      const next = clone(current);
      updater(next);
      return next;
    });
  }

  function selectProject(projectId) {
    const nextProject = clone(
      data.projects.find((project) => project.id === projectId) ??
        data.projects[0],
    );
    setDraft(nextProject);
    setMessage("");
    setIsGeneralEditing(false);
  }

  function saveGeneralInfo() {
    const savedProject = onSaveProject(deriveProject(draft));
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("اطلاعات کلی پروژه ذخیره شد.");
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const imported = await importTabExcel(file, projectTab, draft);
      setDraft(imported);
      setMessage(`اطلاعات تب ${tabNames[projectTab]} از اکسل وارد شد.`);
    } catch {
      setMessage("فایل اکسل با قالب این تب سازگار نیست.");
    } finally {
      event.target.value = "";
    }
  }

  return (
    <>
      <Sidebar
        activeKey={activeMenu}
        isCollapsed={isSidebarCollapsed}
        onSelect={(key) => setActiveMenu(key)}
        onToggle={onSidebarToggle}
        title="پنل گزارش‌دهی"
      />
      <main
        className={`min-h-screen pb-28 transition-[margin] duration-300 md:pb-0 ${isSidebarCollapsed ? "md:mr-16" : "md:mr-56"}`}
      >
        <Header isDark={isDark} onToggleTheme={onToggleTheme} />
        <section className="grid w-full gap-4 p-3 sm:p-4 lg:p-6">
          <aside className="hidden">
            <button
              className="mb-2 h-10 w-full rounded-lg border border-slate-200 text-xs font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
              onClick={onBackHome}
              type="button"
            >
              بازگشت به خانه
            </button>
            <nav className="grid gap-1">
              {sidebarItems.map((item) => {
                const isProjects = item.label.includes("پروژه");
                const isActive =
                  activeMenu === (isProjects ? "projects" : item.label);
                const Icon = item.icon;

                return (
                  <button
                    className={`flex items-center gap-2 rounded-lg px-3 py-3 text-sm font-bold transition ${isActive ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"}`}
                    key={item.label}
                    onClick={() =>
                      setActiveMenu(isProjects ? "projects" : item.label)
                    }
                    type="button"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 shadow-lg shadow-slate-200/50 sm:p-4 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/25">
            {activeMenu !== projectMenuKey ? (
              <EmptyReportSection title={activeMenu} />
            ) : (
              <>
                <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <h1 className="text-lg font-black text-slate-900 dark:text-white">
                      پنل گزارش‌دهی پروژه
                    </h1>
                  </div>
                  <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row xl:w-auto">
                    <select
                      className="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none sm:min-w-80 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100"
                      onChange={(event) => selectProject(event.target.value)}
                      value={draft.id}
                    >
                      {data.projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name} - {project.id}
                        </option>
                      ))}
                    </select>
                    <button
                      className="h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-4 text-[0px] font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800"
                      onClick={onBackHome}
                      type="button"
                    >
                      <span className="text-xs">بازگشت به خانه</span>
                      بازگشت به خانه
                    </button>
                  </div>
                </div>

                <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-wrap gap-2">
                    {projectMenus.map((item) => (
                      <button
                        className={`h-10 rounded-lg px-4 text-xs font-black transition ${projectTab === item.id ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950" : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"}`}
                        key={item.id}
                        onClick={() => setProjectTab(item.id)}
                        type="button"
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                  {projectTab !== "general" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                        onClick={() =>
                          downloadTabExcel(calculatedDraft, projectTab)
                        }
                        type="button"
                      >
                        خروجی اکسل همین تب
                      </button>
                      <button
                        className="h-10 rounded-lg border border-slate-200 px-3 text-xs font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        onClick={() => fileInputRef.current?.click()}
                        type="button"
                      >
                        ورودی اکسل همین تب
                      </button>
                      <input
                        accept=".xlsx,.xls"
                        className="hidden"
                        onChange={handleImport}
                        ref={fileInputRef}
                        type="file"
                      />
                    </div>
                  )}
                </div>
                {message && (
                  <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    {message}
                  </div>
                )}

                {projectTab === "general" && (
                  <ProjectGeneralForm
                    data={data}
                    draft={draft}
                    isEditing={isGeneralEditing}
                    onEdit={() => setIsGeneralEditing(true)}
                    onCancel={resetDraftToSavedProject}
                    onSave={saveGeneralInfo}
                    patchDraft={patchDraft}
                  />
                )}
                {projectTab === "progress" && (
                  <ProgressProjectForm
                    calculatedDraft={calculatedDraft}
                    draft={draft}
                    patchDraft={patchDraft}
                  />
                )}
                {projectTab === "financial" && (
                  <FinancialProjectForm draft={draft} patchDraft={patchDraft} />
                )}

                {projectTab !== "general" && (
                  <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
                    <button
                      className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      onClick={resetDraftToSavedProject}
                      type="button"
                    >
                      لغو
                    </button>
                    <button
                      className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      onClick={() => onTemporaryPreview(calculatedDraft)}
                      type="button"
                    >
                      ثبت موقت و نمایش داشبورد
                    </button>
                    <button
                      className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950"
                      onClick={() => onFinalSubmit(calculatedDraft)}
                      type="button"
                    >
                      ثبت نهایی
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </section>
      </main>
    </>
  );
}

function EmptyReportSection({ title }) {
  return (
    <div className="flex min-h-80 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-center dark:border-slate-700 dark:bg-[#132136]/50">
      <div>
        <h2 className="text-base font-black text-slate-800 dark:text-slate-100">
          {title}
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          برای این بخش هنوز فرم گزارش‌دهی تعریف نشده است.
        </p>
      </div>
    </div>
  );
}

function toEnglishDigits(value) {
  return String(value ?? "").replace(/[۰-۹]/g, (digit) =>
    String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)),
  );
}

function isValidPersianDateInput(value) {
  const normalized = toEnglishDigits(value).trim();
  if (!normalized) {
    return { isValid: false, error: "تاریخ الزامی است." };
  }

  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(normalized)) {
    return { isValid: false, error: "فرمت تاریخ اشتباه است." };
  }

  const [yearText, monthText, dayText] = normalized.split("/");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (year < 1300 || year > 1599 || month < 1 || month > 12) {
    return { isValid: false, error: "تاریخ وارد شده اشتباه است." };
  }

  const maxDay = month <= 6 ? 31 : month <= 11 ? 30 : 30;
  if (day < 1 || day > maxDay) {
    return { isValid: false, error: "تاریخ وارد شده اشتباه است." };
  }

  return { isValid: true, error: "" };
}

function ProjectGeneralForm({
  data,
  draft,
  isEditing,
  onEdit,
  onCancel,
  onSave,
  patchDraft,
}) {
  const statusOptions = getFilterOptions(data, "status");
  const clientOptions = getFilterOptions(data, "client");
  const clientTypeMap = data.filters.clientTypesByClient ?? {};
  const [dateValidity, setDateValidity] = useState(() => ({
    finishDate: isValidPersianDateInput(draft.dashboard.projectInfo[3][1])
      .isValid,
    startDate: isValidPersianDateInput(draft.dashboard.projectInfo[4][1])
      .isValid,
  }));

  useEffect(() => {
    setDateValidity({
      finishDate: isValidPersianDateInput(draft.dashboard.projectInfo[3][1])
        .isValid,
      startDate: isValidPersianDateInput(draft.dashboard.projectInfo[4][1])
        .isValid,
    });
  }, [draft.dashboard.projectInfo]);

  function updateClient(value) {
    patchDraft((next) => {
      next.client = value;
      next.dashboard.projectInfo[0][1] = value;
      next.clientType = clientTypeMap[value] ?? "";
    });
  }

  function EditableField({ children, label, value }) {
    return isEditing ? children : <ReadOnlyField label={label} value={value} />;
  }

  return (
    <div className="grid gap-4">
      <FormGrid>
        <EditableField label="نام پروژه" value={draft.name}>
          <TextField
            label="نام پروژه"
            value={draft.name}
            onChange={(value) =>
              patchDraft((next) => {
                next.name = value;
              })
            }
          />
        </EditableField>
        <ReadOnlyField label="کد پروژه" value={draft.id} />
        <EditableField label="وضعیت پروژه" value={draft.status}>
          <SelectField
            label="وضعیت پروژه"
            options={statusOptions}
            value={draft.status}
            onChange={(value) =>
              patchDraft((next) => {
                next.status = value;
                next.dashboard.projectStatus = value;
              })
            }
          />
        </EditableField>
        <EditableField label="کارفرما" value={draft.client}>
          <SelectField
            label="کارفرما"
            options={clientOptions}
            value={draft.client}
            onChange={updateClient}
          />
        </EditableField>
        <ReadOnlyField label="نوع کارفرما" value={draft.clientType} />
        <ReadOnlyField label="مدیر پروژه" value={draft.manager} />
        <ReadOnlyField label="کد مرکز هزینه" value={draft.costCenterCode} />
        <EditableField
          label="تاریخ شروع"
          value={draft.dashboard.projectInfo[4][1]}
        >
          <ValidatedPersianDateField
            error={
              isEditing
                ? isValidPersianDateInput(draft.dashboard.projectInfo[4][1])
                    .error
                : ""
            }
            label="تاریخ شروع"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[4][1] = value;
              })
            }
            onValidityChange={(isValid) =>
              setDateValidity((current) => ({ ...current, startDate: isValid }))
            }
            value={draft.dashboard.projectInfo[4][1]}
          />
        </EditableField>
        <EditableField
          label="تاریخ پایان برنامه‌ای"
          value={draft.dashboard.projectInfo[3][1]}
        >
          <ValidatedPersianDateField
            error={
              isEditing
                ? isValidPersianDateInput(draft.dashboard.projectInfo[3][1])
                    .error
                : ""
            }
            label="تاریخ پایان برنامه‌ای"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[3][1] = value;
              })
            }
            onValidityChange={(isValid) =>
              setDateValidity((current) => ({
                ...current,
                finishDate: isValid,
              }))
            }
            value={draft.dashboard.projectInfo[3][1]}
          />
        </EditableField>
      </FormGrid>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
        {isEditing ? (
          <>
            <button
              className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
              onClick={onCancel}
              type="button"
            >
              لغو
            </button>
            <button
              className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950"
              disabled={!dateValidity.startDate || !dateValidity.finishDate}
              onClick={onSave}
              type="button"
            >
              ذخیره اطلاعات
            </button>
          </>
        ) : (
          <button
            className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
            onClick={onEdit}
            type="button"
          >
            ویرایش اطلاعات
          </button>
        )}
      </div>
    </div>
  );
}

function GeneralProjectForm({
  data,
  draft,
  isEditing,
  onEdit,
  onCancel,
  onSave,
  patchDraft,
}) {
  const statusOptions = getFilterOptions(data, "status");
  const clientOptions = getFilterOptions(data, "client");
  const clientTypeMap = data.filters.clientTypesByClient ?? {};
  const [dateValidity, setDateValidity] = useState({
    finishDate: isValidPersianDateInput(draft.dashboard.projectInfo[3][1])
      .isValid,
    startDate: isValidPersianDateInput(draft.dashboard.projectInfo[4][1])
      .isValid,
  });

  function updateClient(value) {
    patchDraft((next) => {
      next.client = value;
      next.dashboard.projectInfo[0][1] = value;
      next.clientType = clientTypeMap[value] ?? "";
    });
  }

  function EditableField({ children, label, value }) {
    return isEditing ? children : <ReadOnlyField label={label} value={value} />;
  }

  return (
    <div className="grid gap-4">
      <FormGrid>
        <EditableField label="نام پروژه" value={draft.name}>
          <TextField
            label="نام پروژه"
            value={draft.name}
            onChange={(value) =>
              patchDraft((next) => {
                next.name = value;
              })
            }
          />
        </EditableField>

        <ReadOnlyField label="کد پروژه" value={draft.id} />

        <EditableField label="وضعیت پروژه" value={draft.status}>
          <SelectField
            label="وضعیت پروژه"
            options={statusOptions}
            value={draft.status}
            onChange={(value) =>
              patchDraft((next) => {
                next.status = value;
                next.dashboard.projectStatus = value;
              })
            }
          />
        </EditableField>

        <EditableField label="کارفرما" value={draft.client}>
          <SelectField
            label="کارفرما"
            options={clientOptions}
            value={draft.client}
            onChange={updateClient}
          />
        </EditableField>

        <ReadOnlyField label="نوع کارفرما" value={draft.clientType} />
        <ReadOnlyField label="مدیر پروژه" value={draft.manager} />
        <ReadOnlyField label="کد مرکز هزینه" value={draft.costCenterCode} />

        <EditableField
          label="تاریخ شروع"
          value={draft.dashboard.projectInfo[4][1]}
        >
          <PersianDateField
            label="تاریخ شروع"
            value={draft.dashboard.projectInfo[4][1]}
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[4][1] = value;
              })
            }
          />
        </EditableField>

        <EditableField
          label="تاریخ پایان برنامه‌ای"
          value={draft.dashboard.projectInfo[3][1]}
        >
          <PersianDateField
            label="تاریخ پایان برنامه‌ای"
            value={draft.dashboard.projectInfo[3][1]}
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[3][1] = value;
              })
            }
          />
        </EditableField>
      </FormGrid>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
        {isEditing ? (
          <button
            className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950"
            onClick={onSave}
            type="button"
          >
            ذخیره اطلاعات
          </button>
        ) : (
          <button
            className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
            onClick={onEdit}
            type="button"
          >
            ویرایش اطلاعات
          </button>
        )}
      </div>
    </div>
  );
}

function ProgressProjectForm({ calculatedDraft, draft, patchDraft }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-3">
        {calculatedDraft.dashboard.kpis.map((kpi) => (
          <div
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]"
            key={kpi.title}
          >
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {kpi.title}
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 dark:text-white">
              {kpi.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              خودکار از داده‌های واردشده محاسبه می‌شود.
            </div>
          </div>
        ))}
      </div>
      <NumberField
        label="درصد پیشرفت فیزیکی"
        value={draft.dashboard.progress.percent}
        onChange={(value) =>
          patchDraft((next) => {
            next.dashboard.progress.percent = Number(value);
          })
        }
      />
      <PairEditor
        title="شاخص‌های پایین کارت پیشرفت"
        rows={draft.dashboard.progress.stats.map((item) => [
          item.label,
          item.value,
        ])}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.progress.stats = rows.map(
              ([label, value], index) => ({
                label,
                value,
                highlight: index === 0,
              }),
            );
          })
        }
      />
      <SCurveEditor draft={draft} patchDraft={patchDraft} />
    </div>
  );
}

function FinancialProjectForm({ draft, patchDraft }) {
  return (
    <div className="grid gap-5">
      <PairEditor
        title="اطلاعات بودجه"
        rows={draft.dashboard.budgetRows}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.budgetRows = rows;
          })
        }
      />
      <PairEditor
        title="بودجه تعریف شده"
        rows={draft.dashboard.definedCosts}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.definedCosts = rows;
          })
        }
      />
      <PairEditor
        title="هزینه انجام شده"
        rows={draft.dashboard.actualCosts}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.actualCosts = rows;
          })
        }
      />
      <PairEditor
        title="هزینه‌ها و صورت وضعیت‌ها"
        rows={draft.dashboard.costRows}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.costRows = rows;
          })
        }
      />
      <PairEditor
        title="اطلاعات قرارداد"
        rows={draft.dashboard.contractRows}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.contractRows = rows;
          })
        }
      />
      <FormGrid>
        <TextField
          label={draft.dashboard.budgetEquivalent[0]}
          value={draft.dashboard.budgetEquivalent[1]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.budgetEquivalent[1] = value;
            })
          }
        />
        <TextField
          label={draft.dashboard.budgetRemaining[0]}
          value={draft.dashboard.budgetRemaining[1]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.budgetRemaining[1] = value;
            })
          }
        />
        <NumberField
          label="مقدار هزینه شده در نمودار هزینه/بودجه"
          value={draft.dashboard.costToBudgetChart.data[0]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.costToBudgetChart.data[0] = Number(value);
            })
          }
        />
        <NumberField
          label="مقدار باقی‌مانده در نمودار هزینه/بودجه"
          value={draft.dashboard.costToBudgetChart.data[1]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.costToBudgetChart.data[1] = Number(value);
            })
          }
        />
        <NumberField
          label="درصد بودجه مصرف شده"
          value={draft.dashboard.budgetUsageChart.data[0]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.budgetUsageChart.data[0] = Number(value);
              next.dashboard.budgetUsageChart.data[1] = Math.max(
                0,
                100 - Number(value),
              );
            })
          }
        />
      </FormGrid>
    </div>
  );
}

function SCurveEditor({ draft, patchDraft }) {
  const labels = draft.dashboard.sCurveChart.labels;
  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        نمودار S-Curve
      </h3>
      <div className="grid gap-3">
        {draft.dashboard.sCurveChart.datasets.map((dataset, datasetIndex) => (
          <div
            className="rounded-lg bg-slate-50 p-3 dark:bg-[#132136]"
            key={dataset.label}
          >
            <div className="mb-2 text-xs font-black text-slate-600 dark:text-slate-300">
              {dataset.label}
            </div>
            <div className="grid min-w-0 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {labels.map((month, monthIndex) => (
                <NumberField
                  key={month}
                  label={month}
                  value={dataset.data[monthIndex] ?? ""}
                  onChange={(value) =>
                    patchDraft((next) => {
                      next.dashboard.sCurveChart.datasets[datasetIndex].data[
                        monthIndex
                      ] = value === "" ? null : Number(value);
                    })
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PairEditor({ onChange, rows, title }) {
  function updateValue(index, value) {
    onChange(
      rows.map((row, rowIndex) => (rowIndex === index ? [row[0], value] : row)),
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(([label, value], index) => (
          <TextField
            key={`${label}-${index}`}
            label={label}
            value={value}
            onChange={(nextValue) => updateValue(index, nextValue)}
          />
        ))}
      </div>
    </div>
  );
}

function FormGrid({ children }) {
  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {children}
    </div>
  );
}

function TextField({ label, onChange, value }) {
  const isProjectNameField =
    label === "نام پروژه" || label === "ظ†ط§ظ… ظ¾ط±ظˆعکظ‡";
  return (
    <label
      className={`grid min-w-0 flex-1 gap-1 text-right ${isProjectNameField ? "md:col-span-2 xl:col-span-6" : ""}`}
    >
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <input
        className="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100"
        onChange={(event) => onChange(event.target.value)}
        value={value ?? ""}
      />
    </label>
  );
}

function SelectField({ label, onChange, options, value }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const safeOptions = uniqueValues(value ? [...options, value] : options);
  const visibleOptions = safeOptions.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <label
      className="relative grid min-w-0 flex-1 gap-1 text-right"
      ref={rootRef}
    >
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <button
        className="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-right text-sm font-bold text-slate-800 outline-none transition hover:border-slate-300 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <span className="truncate">{value || "انتخاب کنید"}</span>
        <span
          className={`text-xs text-slate-400 transition ${isOpen ? "rotate-180" : ""}`}
        >
          ⌄
        </span>
      </button>
      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/40">
          <div className="border-b border-slate-100 p-2 dark:border-slate-800">
            <input
              autoFocus
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#07111f] dark:text-slate-100"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجو..."
              value={query}
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {visibleOptions.length ? (
              visibleOptions.map((option) => (
                <button
                  className={`w-full px-3 py-2 text-right text-sm font-bold transition hover:bg-emerald-50 dark:hover:bg-emerald-500/10 ${option === value ? "text-emerald-600 dark:text-emerald-300" : "text-slate-700 dark:text-slate-200"}`}
                  key={option}
                  onClick={() => {
                    onChange(option);
                    setIsOpen(false);
                    setQuery("");
                  }}
                  type="button"
                >
                  {option}
                </button>
              ))
            ) : (
              <div className="px-3 py-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                نتیجه‌ای پیدا نشد
              </div>
            )}
          </div>
        </div>
      )}
    </label>
  );
}

function ReadOnlyField({ label, value }) {
  return (
    <label className="grid min-w-0 flex-1 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <div className="flex h-10 min-w-0 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-black text-slate-600 dark:border-slate-700 dark:bg-[#07111f] dark:text-slate-300">
        {value || "-"}
      </div>
    </label>
  );
}

function NumberField({ label, onChange, value }) {
  return <TextField label={label} onChange={onChange} value={value} />;
}

function PersianDateField({ label, onChange, value }) {
  return (
    <label className="grid min-w-0 flex-1 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <DatePicker
        calendar={persian}
        calendarPosition="bottom-right"
        containerClassName="w-full"
        format="YYYY/MM/DD"
        inputClass="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100"
        locale={persianFa}
        onChange={(date) => onChange(date ? date.format("YYYY/MM/DD") : "")}
        placeholder="انتخاب تاریخ"
        value={value || ""}
      />
    </label>
  );
}

function ValidatedPersianDateField({
  error,
  label,
  onChange,
  onValidityChange,
  value,
}) {
  const [inputValue, setInputValue] = useState(value ?? "");

  useEffect(() => {
    setInputValue(value ?? "");
  }, [value]);

  useEffect(() => {
    onValidityChange?.(isValidPersianDateInput(inputValue).isValid);
  }, [inputValue, onValidityChange]);

  return (
    <label className="grid min-w-0 flex-1 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      {error ? (
        <span className="text-xs font-bold text-rose-500">{error}</span>
      ) : null}
      <DatePicker
        calendar={persian}
        calendarPosition="bottom-right"
        containerClassName="w-full"
        editable={false}
        format="YYYY/MM/DD"
        locale={persianFa}
        onChange={(date) => {
          const nextValue = date ? date.format("YYYY/MM/DD") : "";
          setInputValue(nextValue);
          onChange(nextValue);
        }}
        render={(pickerValue, openCalendar) => (
          <input
            className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:bg-[#132136] dark:text-slate-100 ${error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500" : "border-slate-200 dark:border-slate-700"}`}
            onChange={(event) => {
              const nextValue = toEnglishDigits(event.target.value);
              setInputValue(nextValue);
              onChange(nextValue);
            }}
            onFocus={openCalendar}
            placeholder="1404/03/26"
            value={inputValue}
          />
        )}
        value={isValidPersianDateInput(inputValue).isValid ? inputValue : null}
      />
    </label>
  );
}
