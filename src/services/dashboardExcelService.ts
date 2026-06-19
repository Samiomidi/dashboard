import type ExcelJS from "exceljs";
import { initialDashboardData } from "../data/dashboardData";
import type { DashboardData, PairRow, ProjectRecord } from "../types/dashboard";
import { clone, uniqueValues } from "../utils/common";
import { deriveProject, getClientTypeMap, getFilterOptions, normalizeAdminData, setFilterOptions } from "./dashboardDataService";

type Row = Record<string, any>;
type Col = { key: string; header: string; width: number };

const fa = (v: string) => new TextDecoder().decode(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)));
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
  costCenter: fa("2qnYryDZhdix2qnYsiDZh9iy24zZhtmH"),
  contractType: fa("2YbZiNi5INmF2KfZhNuMINmC2LHYp9ix2K/Yp9iv"),
  currency: fa("2YbZiNi5INin2LHYsg=="),
  start: fa("2KrYp9ix24zYriDYtNix2YjYuQ=="),
  finish: fa("2KrYp9ix24zYriDZvtin24zYp9mGINio2LHZhtin2YXZh+KAjNin24w="),
  key: fa("2qnZhNuM2K8="),
  label: fa("2LnZhtmI2KfZhg=="),
  value: fa("2YXZgtiv2KfYsQ=="),
  progressPercent: fa("2b7bjNi02LHZgdiqINqp2YQ="),
  invalidTitle: fa("2YXZgtiv2KfYsSDZhtin2YXYudiq2KjYsQ=="),
  invalidText: fa("2YTYt9mB2KfZiyDZhdmC2K/Yp9ixINix2Kcg2KfYsiDZhNuM2LPYqiDZhdis2KfYsiDYp9mG2KrYrtin2Kgg2qnZhtuM2K8u"),
  fullFile: fa("ZGFzaGJvYXJkLWNvbXBsZXRlLWRhdGEueGxzeA=="),
  contractList: fa("2LHbjNin2YTbjCzYp9ix2LLbjCzYsduM2KfZhNuM2Iwg2KfYsdiy24w="),
};

const baseCols: Col[] = [
  { key: "order", header: T.order, width: 10 },
  { key: "id", header: T.id, width: 18 },
  { key: "name", header: T.name, width: 34 },
  { key: "status", header: T.status, width: 22 },
  { key: "clientType", header: T.clientType, width: 22 },
  { key: "client", header: T.client, width: 30 },
  { key: "manager", header: T.manager, width: 24 },
  { key: "costCenterCode", header: T.costCenter, width: 22 },
  { key: "contractFinancialType", header: T.contractType, width: 22 },
  { key: "currencyType", header: T.currency, width: 16 },
  { key: "startDate", header: T.start, width: 18 },
  { key: "finishDate", header: T.finish, width: 22 },
];

const val = (v: ExcelJS.CellValue) => {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("text" in v) return String(v.text ?? "");
    if ("result" in v) return String(v.result ?? "");
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((x) => x.text).join("");
  }
  return String(v);
};

async function createWorkbook() {
  const mod = await import("exceljs");
  const runtime = (mod.default ?? mod) as typeof import("exceljs");
  return new runtime.Workbook();
}

function columnsMap(cols: Col[]) {
  return Object.fromEntries(cols.map((c) => [c.header, c.key]));
}

function rowsFrom(wb: ExcelJS.Workbook, names: string[], map: Record<string, string> = {}) {
  const ws = names.map((n) => wb.getWorksheet(n)).find(Boolean);
  if (!ws) return [] as Row[];
  const keys = (ws.getRow(1).values as ExcelJS.CellValue[]).map((h) => map[val(h)] ?? val(h));
  const out: Row[] = [];
  ws.eachRow((r, n) => {
    if (n === 1) return;
    const item: Row = {};
    let any = false;
    r.eachCell({ includeEmpty: true }, (c, i) => {
      const k = keys[i];
      if (!k) return;
      item[k] = val(c.value);
      if (item[k] !== "") any = true;
    });
    if (any) out.push(item);
  });
  return out;
}

async function readFile(file: File) {
  const wb = await createWorkbook();
  await wb.xlsx.load((await file.arrayBuffer()) as any);
  return wb;
}

async function save(wb: ExcelJS.Workbook, name: string) {
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function sheet(wb: ExcelJS.Workbook, name: string, cols: Col[], rows: Row[]) {
  const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
  ws.columns = cols;
  ws.addRows(rows);
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).alignment = { horizontal: "center", vertical: "middle" };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  return ws;
}

function addName(wb: ExcelJS.Workbook, name: string, range: string) {
  wb.definedNames.add(range, name);
}

function dv(formula: string) {
  return { type: "list", allowBlank: true, formulae: [formula], showErrorMessage: true, errorTitle: T.invalidTitle, error: T.invalidText };
}

function dropdown(ws: ExcelJS.Worksheet, key: string, formula: string) {
  const col = ws.getColumn(key);
  for (let r = 2; r <= 1000; r += 1) ws.getCell(r, Number(col.number)).dataValidation = dv(formula) as any;
}

const options = (x: string[] = []) => uniqueValues(x).map((value, i) => ({ order: i + 1, value }));
const readOptions = (rows: Row[]) => uniqueValues(rows.map((r) => r.value ?? r.name).filter(Boolean));

function clientRows(data: DashboardData) {
  const map = getClientTypeMap(data);
  return getFilterOptions(data, "client").map((name, i) => ({ order: i + 1, name, type: map[name] ?? "" }));
}

function refs(wb: ExcelJS.Workbook, data: DashboardData) {
  sheet(wb, T.clientTypes, [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.clientType, width: 28 }], options(getFilterOptions(data, "clientType")));
  const c = sheet(wb, T.clients, [{ key: "order", header: T.order, width: 10 }, { key: "name", header: T.client, width: 36 }, { key: "type", header: T.clientType, width: 28 }], clientRows(data));
  sheet(wb, T.statuses, [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.status, width: 28 }], options(getFilterOptions(data, "status")));
  sheet(wb, T.managers, [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.manager, width: 30 }], options(data.filters.projectManagers));
  sheet(wb, T.costCenters, [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.costCenter, width: 30 }], options(data.filters.costCenterCodes));
  addName(wb, "ClientTypesList", `'${T.clientTypes}'!$B$2:$B$1048576`);
  addName(wb, "ClientsList", `'${T.clients}'!$B$2:$B$1048576`);
  addName(wb, "StatusesList", `'${T.statuses}'!$B$2:$B$1048576`);
  addName(wb, "ManagersList", `'${T.managers}'!$B$2:$B$1048576`);
  addName(wb, "CostCentersList", `'${T.costCenters}'!$B$2:$B$1048576`);
  dropdown(c, "type", "=ClientTypesList");
}

function pairRows(rows: PairRow[]) {
  return rows.map(([label, value], i) => ({ order: i + 1, label, value }));
}

function pairCols(): Col[] {
  return [{ key: "order", header: T.order, width: 10 }, { key: "label", header: T.label, width: 38 }, { key: "value", header: T.value, width: 28 }];
}

function pairMap() {
  return { [T.order]: "order", [T.label]: "label", [T.value]: "value" };
}

function applyPairs(target: PairRow[], rows: Row[]) {
  rows.forEach((r) => {
    const i = Number(r.order) - 1;
    if (target[i]) target[i] = [r.label || target[i][0], r.value];
  });
}

function pkey(section: string, i: number) {
  return `${section}_${i + 1}`;
}

function projectCols(template: ProjectRecord) {
  const out: Col[] = [...baseCols];
  (["budgetRows", "definedCosts", "actualCosts", "costRows", "contractRows"] as const).forEach((section) => {
    (template.dashboard[section] as PairRow[]).forEach(([label], i) => out.push({ key: pkey(section, i), header: `${section} - ${label}`, width: 28 }));
  });
  out.push({ key: "progressPercent", header: T.progressPercent, width: 18 });
  template.dashboard.sCurveChart.datasets.forEach((d, di) => template.dashboard.sCurveChart.labels.forEach((m, mi) => out.push({ key: `sCurve_${di + 1}_${mi + 1}`, header: `S-Curve - ${d.label} - ${m}`, width: 22 })));
  return out;
}

function projectRow(p: ProjectRecord, i: number) {
  const r: Row = { order: i + 1, id: p.id, name: p.name, status: p.status, clientType: p.clientType, client: p.client, manager: p.manager, costCenterCode: p.costCenterCode, contractFinancialType: p.contractFinancialType ?? "", currencyType: p.currencyType ?? "", startDate: p.dashboard.projectInfo[4]?.[1] ?? "", finishDate: p.dashboard.projectInfo[3]?.[1] ?? "", progressPercent: p.dashboard.progress.percent };
  (["budgetRows", "definedCosts", "actualCosts", "costRows", "contractRows"] as const).forEach((section) => (p.dashboard[section] as PairRow[]).forEach(([, v], x) => r[pkey(section, x)] = v));
  p.dashboard.sCurveChart.datasets.forEach((d, di) => p.dashboard.sCurveChart.labels.forEach((_, mi) => r[`sCurve_${di + 1}_${mi + 1}`] = d.data[mi] ?? ""));
  return r;
}

function addProjects(wb: ExcelJS.Workbook, data: DashboardData, projects = data.projects) {
  const template = projects[0] ?? data.projects[0] ?? initialDashboardData.projects[0];
  const ws = sheet(wb, T.projects, projectCols(template), projects.map(projectRow));
  dropdown(ws, "status", "=StatusesList");
  dropdown(ws, "clientType", "=ClientTypesList");
  dropdown(ws, "client", "=ClientsList");
  dropdown(ws, "manager", "=ManagersList");
  dropdown(ws, "costCenterCode", "=CostCentersList");
  dropdown(ws, "contractFinancialType", `"${T.contractList}"`);
  return ws;
}

function applyProject(row: Row, template: ProjectRecord, existing?: ProjectRecord) {
  const p = buildAdminProject(row, existing ?? template);
  (["budgetRows", "definedCosts", "actualCosts", "costRows", "contractRows"] as const).forEach((section) => {
    p.dashboard[section] = p.dashboard[section].map(([label, current], i) => [label, row[pkey(section, i)] ?? current]);
  });
  if (row.progressPercent !== undefined) p.dashboard.progress.percent = Number(row.progressPercent) || 0;
  p.dashboard.sCurveChart.datasets = p.dashboard.sCurveChart.datasets.map((d, di) => ({ ...d, data: p.dashboard.sCurveChart.labels.map((_, mi) => row[`sCurve_${di + 1}_${mi + 1}`] === "" ? null : Number(row[`sCurve_${di + 1}_${mi + 1}`])) }));
  return deriveProject(p);
}

function refData(project: ProjectRecord) {
  const data = normalizeAdminData(clone(initialDashboardData));
  data.projects = [project, ...data.projects.filter((p) => p.id !== project.id)];
  return normalizeAdminData(data);
}

function generalRows(p: ProjectRecord) {
  return [{ key: "name", label: T.name, value: p.name }, { key: "id", label: T.id, value: p.id }, { key: "status", label: T.status, value: p.status }, { key: "clientType", label: T.clientType, value: p.clientType }, { key: "client", label: T.client, value: p.client }, { key: "manager", label: T.manager, value: p.manager }, { key: "costCenterCode", label: T.costCenter, value: p.costCenterCode }, { key: "contractFinancialType", label: T.contractType, value: p.contractFinancialType ?? "" }, { key: "currencyType", label: T.currency, value: p.currencyType ?? "" }, { key: "startDate", label: T.start, value: p.dashboard.projectInfo[4]?.[1] ?? "" }, { key: "finishDate", label: T.finish, value: p.dashboard.projectInfo[3]?.[1] ?? "" }];
}

function applyGeneral(p: ProjectRecord, rows: Row[]) {
  const x = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  if (x.name !== undefined) p.name = x.name;
  if (x.id !== undefined) { p.id = x.id; p.dashboard.projectInfo[1][1] = x.id; }
  if (x.status !== undefined) { p.status = x.status; p.dashboard.projectStatus = x.status; }
  if (x.clientType !== undefined) p.clientType = x.clientType;
  if (x.client !== undefined) { p.client = x.client; p.dashboard.projectInfo[0][1] = x.client; }
  if (x.manager !== undefined) { p.manager = x.manager; p.dashboard.projectInfo[2][1] = x.manager; }
  if (x.costCenterCode !== undefined) p.costCenterCode = x.costCenterCode;
  if (x.contractFinancialType !== undefined) p.contractFinancialType = x.contractFinancialType;
  if (x.currencyType !== undefined) p.currencyType = x.currencyType;
  if (x.startDate !== undefined) p.dashboard.projectInfo[4][1] = x.startDate;
  if (x.finishDate !== undefined) p.dashboard.projectInfo[3][1] = x.finishDate;
}

function addGeneralDropdowns(ws: ExcelJS.Worksheet) {
  const keyCol = ws.getColumn("key");
  const valCol = ws.getColumn("value");
  for (let r = 2; r <= 80; r += 1) {
    const k = String(ws.getCell(r, Number(keyCol.number)).value ?? "");
    const c = ws.getCell(r, Number(valCol.number));
    if (k === "status") c.dataValidation = dv("=StatusesList") as any;
    if (k === "clientType") c.dataValidation = dv("=ClientTypesList") as any;
    if (k === "client") c.dataValidation = dv("=ClientsList") as any;
    if (k === "manager") c.dataValidation = dv("=ManagersList") as any;
    if (k === "costCenterCode") c.dataValidation = dv("=CostCentersList") as any;
    if (k === "contractFinancialType") c.dataValidation = dv(`"${T.contractList}"`) as any;
  }
}

export function buildAdminProject(row: Record<string, any>, template?: ProjectRecord) {
  const base = template ?? initialDashboardData.projects[0];
  const p = clone(base);
  p.id = row.id || base.id;
  p.name = row.name || base.name;
  p.status = row.status || base.status;
  p.clientType = row.clientType || base.clientType;
  p.client = row.client || base.client;
  p.manager = row.manager || base.manager;
  p.costCenterCode = row.costCenterCode || base.costCenterCode;
  p.contractFinancialType = row.contractFinancialType || base.contractFinancialType || "";
  p.currencyType = row.currencyType || base.currencyType || "";
  p.dashboard.projectInfo[0][1] = p.client;
  p.dashboard.projectInfo[1][1] = p.id;
  p.dashboard.projectInfo[2][1] = p.manager;
  p.dashboard.projectInfo[3][1] = row.finishDate || p.dashboard.projectInfo[3][1];
  p.dashboard.projectInfo[4][1] = row.startDate || p.dashboard.projectInfo[4][1];
  p.dashboard.projectStatus = p.status;
  return p;
}

export async function downloadTabExcel(project: ProjectRecord, tab: "general" | "progress" | "financial") {
  const wb = await createWorkbook();
  if (tab === "general") {
    refs(wb, refData(project));
    const ws = sheet(wb, "General", [{ key: "key", header: T.key, width: 24 }, { key: "label", header: T.label, width: 32 }, { key: "value", header: T.value, width: 36 }], generalRows(project));
    addGeneralDropdowns(ws);
  }
  if (tab === "progress") {
    sheet(wb, "Progress", [{ key: "key", header: T.key, width: 24 }, { key: "label", header: T.label, width: 32 }, { key: "value", header: T.value, width: 20 }], [{ key: "progressPercent", label: T.progressPercent, value: project.dashboard.progress.percent }]);
    sheet(wb, "SCurve", [{ key: "label", header: T.label, width: 28 }, ...project.dashboard.sCurveChart.labels.map((m) => ({ key: m, header: m, width: 18 }))], project.dashboard.sCurveChart.datasets.map((d) => ({ label: d.label, ...Object.fromEntries(project.dashboard.sCurveChart.labels.map((m, i) => [m, d.data[i] ?? ""])) })));
  }
  if (tab === "financial") {
    sheet(wb, "BudgetRows", pairCols(), pairRows(project.dashboard.budgetRows));
    sheet(wb, "DefinedCosts", pairCols(), pairRows(project.dashboard.definedCosts));
    sheet(wb, "ActualCosts", pairCols(), pairRows(project.dashboard.actualCosts));
    sheet(wb, "CostRows", pairCols(), pairRows(project.dashboard.costRows));
    sheet(wb, "ContractRows", pairCols(), pairRows(project.dashboard.contractRows));
  }
  await save(wb, `${project.id}-${tab}.xlsx`);
}

export async function importTabExcel(file: File, tab: "general" | "progress" | "financial", project: ProjectRecord) {
  const wb = await readFile(file);
  const p = clone(project);
  if (tab === "general") applyGeneral(p, rowsFrom(wb, ["General"], { [T.key]: "key", [T.label]: "label", [T.value]: "value" }));
  if (tab === "progress") {
    const rows = rowsFrom(wb, ["Progress"], { [T.key]: "key", [T.label]: "label", [T.value]: "value" });
    const percent = rows.find((r) => r.key === "progressPercent")?.value;
    if (percent !== undefined) p.dashboard.progress.percent = Number(percent) || 0;
    const sRows = rowsFrom(wb, ["SCurve"]);
    if (sRows.length) p.dashboard.sCurveChart.datasets = p.dashboard.sCurveChart.datasets.map((d) => {
      const row = sRows.find((r) => r.label === d.label || r[T.label] === d.label);
      return row ? { ...d, data: p.dashboard.sCurveChart.labels.map((m) => row[m] === "" ? null : Number(row[m])) } : d;
    });
  }
  if (tab === "financial") {
    applyPairs(p.dashboard.budgetRows, rowsFrom(wb, ["BudgetRows"], pairMap()));
    applyPairs(p.dashboard.definedCosts, rowsFrom(wb, ["DefinedCosts"], pairMap()));
    applyPairs(p.dashboard.actualCosts, rowsFrom(wb, ["ActualCosts"], pairMap()));
    applyPairs(p.dashboard.costRows, rowsFrom(wb, ["CostRows"], pairMap()));
    applyPairs(p.dashboard.contractRows, rowsFrom(wb, ["ContractRows"], pairMap()));
  }
  return deriveProject(p);
}

function sectionName(section: string) {
  return ({ clients: T.clients, clientTypes: T.clientTypes, statuses: T.statuses, managers: T.managers, costCenters: T.costCenters, projects: T.projects } as Record<string, string>)[section] ?? section;
}

function sectionCols(section: string, template: ProjectRecord): Col[] {
  if (section === "clients") return [{ key: "order", header: T.order, width: 10 }, { key: "name", header: T.client, width: 36 }, { key: "type", header: T.clientType, width: 28 }];
  if (section === "clientTypes") return [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.clientType, width: 28 }];
  if (section === "statuses") return [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.status, width: 28 }];
  if (section === "managers") return [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.manager, width: 30 }];
  if (section === "costCenters") return [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.costCenter, width: 30 }];
  return projectCols(template);
}

function sectionRows(data: DashboardData, section: string) {
  return ({ clients: clientRows(data), clientTypes: options(getFilterOptions(data, "clientType")), statuses: options(getFilterOptions(data, "status")), managers: options(data.filters.projectManagers), costCenters: options(data.filters.costCenterCodes), projects: data.projects.map(projectRow) } as Record<string, Row[]>)[section] ?? [];
}

export async function downloadAdminExcel(data: DashboardData) {
  const wb = await createWorkbook();
  refs(wb, data);
  addProjects(wb, data);
  await save(wb, T.fullFile);
}

export async function downloadSectionExcel(data: DashboardData, section: string) {
  const wb = await createWorkbook();
  const template = data.projects[0] ?? initialDashboardData.projects[0];
  if (section === "projects") refs(wb, data);
  if (section === "clients") {
    sheet(wb, T.clientTypes, [{ key: "order", header: T.order, width: 10 }, { key: "value", header: T.clientType, width: 28 }], options(getFilterOptions(data, "clientType")));
    addName(wb, "ClientTypesList", `'${T.clientTypes}'!$B$2:$B$1048576`);
  }
  const ws = sheet(wb, sectionName(section), sectionCols(section, template), sectionRows(data, section));
  if (section === "clients") dropdown(ws, "type", "=ClientTypesList");
  if (section === "projects") {
    dropdown(ws, "status", "=StatusesList"); dropdown(ws, "clientType", "=ClientTypesList"); dropdown(ws, "client", "=ClientsList"); dropdown(ws, "manager", "=ManagersList"); dropdown(ws, "costCenterCode", "=CostCentersList"); dropdown(ws, "contractFinancialType", `"${T.contractList}"`);
  }
  await save(wb, `${section}-admin-data.xlsx`);
}

export async function importSectionExcel(file: File, section: string, data: DashboardData) {
  const wb = await readFile(file);
  const next = clone(data);
  const template = next.projects[0] ?? initialDashboardData.projects[0];
  const rows = rowsFrom(wb, [sectionName(section), section], columnsMap(sectionCols(section, template)));
  if (!rows.length) return next;
  if (section === "clients") {
    const map = { ...(next.filters.clientTypesByClient ?? {}) };
    rows.forEach((r) => { if (r.name) map[r.name] = r.type ?? map[r.name] ?? ""; });
    next.filters.clientTypesByClient = map;
    setFilterOptions(next, "client", Object.keys(map));
    setFilterOptions(next, "clientType", uniqueValues([...getFilterOptions(next, "clientType"), ...Object.values(map)]));
  }
  if (section === "clientTypes") setFilterOptions(next, "clientType", rows.map((r) => r.value));
  if (section === "statuses") setFilterOptions(next, "status", rows.map((r) => r.value));
  if (section === "managers") next.filters.projectManagers = uniqueValues(rows.map((r) => r.value));
  if (section === "costCenters") next.filters.costCenterCodes = uniqueValues(rows.map((r) => r.value));
  if (section === "projects") {
    const byId = new Map(next.projects.map((p) => [p.id, p]));
    next.projects = rows.map((r) => applyProject(r, template, byId.get(r.id)));
  }
  return normalizeAdminData(next);
}

export async function importAdminExcel(file: File, data: DashboardData) {
  const wb = await readFile(file);
  const next = clone(data);
  const template = next.projects[0] ?? initialDashboardData.projects[0];
  const ct = rowsFrom(wb, [T.clientTypes, "ClientTypes"], { [T.clientType]: "value", value: "value" });
  const st = rowsFrom(wb, [T.statuses, "StatusOptions"], { [T.status]: "value", value: "value" });
  const cl = rowsFrom(wb, [T.clients, "Clients"], { [T.client]: "name", [T.clientType]: "type", name: "name", type: "type", value: "name" });
  const managers = rowsFrom(wb, [T.managers, "ProjectManagers"], { [T.manager]: "value", value: "value" });
  const costCenters = rowsFrom(wb, [T.costCenters, "CostCenters"], { [T.costCenter]: "value", value: "value" });
  if (ct.length) setFilterOptions(next, "clientType", readOptions(ct));
  if (st.length) setFilterOptions(next, "status", readOptions(st));
  if (managers.length) next.filters.projectManagers = readOptions(managers);
  if (costCenters.length) next.filters.costCenterCodes = readOptions(costCenters);
  if (cl.length) {
    const map = { ...(next.filters.clientTypesByClient ?? {}) };
    cl.forEach((r) => { const name = r.name ?? r.value; if (name) map[name] = r.type ?? map[name] ?? ""; });
    next.filters.clientTypesByClient = map;
    setFilterOptions(next, "client", Object.keys(map));
    setFilterOptions(next, "clientType", uniqueValues([...getFilterOptions(next, "clientType"), ...Object.values(map)]));
  }
  const rows = rowsFrom(wb, [T.projects, "Projects"], columnsMap(projectCols(template)));
  if (rows.length) {
    const byId = new Map(next.projects.map((p) => [p.id, p]));
    next.projects = rows.map((r) => applyProject(r, template, byId.get(r.id)));
  }
  return normalizeAdminData(next);
}
