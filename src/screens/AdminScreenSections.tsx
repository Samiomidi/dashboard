import type { ReactNode } from "react";
import { ReadOnlyField, SelectField, TextField } from "../components/forms/Fields";
import type { BugReportItem, DashboardData } from "../types/dashboard";

type ConfirmState = {
  cancelLabel?: string;
  confirmLabel: string;
  description: ReactNode;
  isDanger?: boolean;
  onConfirm?: () => void;
  title: string;
};

const CONTRACT_FINANCIAL_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_OPTIONS = ["دلار", "یورو", "پوند", "یوان", "درهم"];
const REQUIRED_ERROR = "این فیلد تکمیل نشده است";

function required(value: unknown) {
  return String(value ?? "").trim() ? undefined : REQUIRED_ERROR;
}

function getProjectsUsingValue(data: DashboardData, section: string, value: string) {
  const normalizedValue = String(value ?? "").trim();
  if (!normalizedValue) return [];
  return data.projects.filter((project) => {
    if (section === "clients") return project.client === normalizedValue;
    if (section === "statuses") return project.status === normalizedValue;
    if (section === "managers") return project.manager === normalizedValue;
    if (section === "costCenters") return project.costCenterCode === normalizedValue;
    if (section === "projects") return project.id === normalizedValue;
    if (section === "clientTypes") return project.clientType === normalizedValue;
    return false;
  });
}

function ConnectedProjectsPanel({ onProjectClick, projects, title = "پروژه‌های متصل" }: any) {
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="text-xs font-black text-slate-500 dark:text-slate-400">{title}</div>
      {projects.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {projects.map((project: any) => (
            <button className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300" key={project.id} onClick={() => onProjectClick?.(project)} type="button">
              {project.name}
            </button>
          ))}
        </div>
      ) : <div className="mt-2 text-xs font-bold text-slate-500 dark:text-slate-400">هنوز پروژه‌ای متصل نشده است.</div>}
    </div>
  );
}

export function BugReportsAdminSection({ reports }: { reports: BugReportItem[] }) {
  if (!reports.length) {
    return <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">هنوز هیچ گزارش باگی ثبت نشده است.</div>;
  }
  return (
    <div className="grid gap-3">
      {reports.map((report) => (
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]" key={report.id}>
          <div className="text-sm font-black text-slate-900 dark:text-white">{report.sectionTitle}</div>
          <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{new Date(report.createdAt).toLocaleString("fa-IR")}</div>
          {report.message ? <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm font-bold leading-7 text-slate-700 dark:bg-[#0b1626] dark:text-slate-200">{report.message}</div> : null}
          {report.screenshotDataUrl ? <img alt={report.sectionTitle} className="mt-3 max-h-80 w-full rounded-lg object-contain" src={report.screenshotDataUrl} /> : null}
        </div>
      ))}
    </div>
  );
}

export function SimpleOptionsAdminSection({ data, label, onChange, onConfirmAction, onProjectClick, searchQuery = "", section, tools, values }: any) {
  function updateValues(nextValues: string[]) {
    const next = tools.clone(data);
    if (section === "clientTypes") tools.setDraftFilterOptions(next, "clientType", nextValues);
    if (section === "statuses") tools.setDraftFilterOptions(next, "status", nextValues);
    if (section === "managers") next.filters.projectManagers = nextValues;
    if (section === "costCenters") next.filters.costCenterCodes = nextValues;
    onChange(next);
  }
  const visibleValues = values.map((value: string, index: number) => ({ index, value })).filter(({ value }: any) => tools.matchesSearch([value, label], searchQuery));
  return (
    <div className="grid gap-3">
      {visibleValues.map(({ index, value }: any) => (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={`${section}-${index}`}>
          <div className="flex gap-2">
            <TextField error={required(value)} label={label} onChange={(nextValue) => updateValues(values.map((item: string, itemIndex: number) => itemIndex === index ? nextValue : item))} value={value} />
            <button className="mt-5 h-10 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700" onClick={() => onConfirmAction({ confirmLabel: `حذف ${label}`, description: `مقدار «${value || "بدون عنوان"}» حذف شود؟`, isDanger: true, onConfirm: () => updateValues(values.filter((_: string, itemIndex: number) => itemIndex !== index)), title: `حذف ${label}` })} type="button">حذف</button>
          </div>
          <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={getProjectsUsingValue(data, section, value).map((project) => ({ id: project.id, name: project.name }))} />
        </div>
      ))}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => updateValues([...values, ""])} type="button">افزودن {label}</button>
    </div>
  );
}

export function ClientsAdminSection({ data, onChange, onConfirmAction, onProjectClick, searchQuery = "", tools }: any) {
  const clientTypeMap = tools.getClientTypeMap(data);
  const clientTypes = tools.getFilterOptions(data, "clientType");
  const clients = tools.getFilterOptions(data, "client");
  const rows = clients.map((client: string) => ({ name: client, type: clientTypeMap[client] ?? "" }));
  const visibleRows = rows.map((row: any, index: number) => ({ index, row })).filter(({ row }: any) => tools.matchesSearch([row.name, row.type], searchQuery));
  function updateRows(nextRows: Array<{ name: string; type: string }>) {
    const next = tools.clone(data);
    const nextMap: Record<string, string> = {};
    nextRows.forEach((row) => { if (row.name.trim()) nextMap[row.name.trim()] = row.type; });
    next.filters.clientTypesByClient = nextMap;
    tools.setDraftFilterOptions(next, "client", nextRows.map((row) => row.name));
    tools.setDraftFilterOptions(next, "clientType", clientTypes);
    next.projects = next.projects.map((project: any) => ({ ...project, clientType: nextMap[project.client] ?? project.clientType }));
    onChange(next);
  }
  return (
    <div className="grid gap-3">
      <div className="text-sm font-bold text-slate-500 dark:text-slate-400">برای هر کارفرما، نوع کارفرما اجباری است.</div>
      {visibleRows.map(({ index, row }: any) => (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={`client-${index}`}>
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)_auto]">
            <TextField error={required(row.name)} label="نام کارفرما" onChange={(value) => updateRows(rows.map((item: any, itemIndex: number) => itemIndex === index ? { ...item, name: value } : item))} value={row.name} />
            <SelectField error={required(row.type)} label="نوع کارفرما" onChange={(value) => updateRows(rows.map((item: any, itemIndex: number) => itemIndex === index ? { ...item, type: value } : item))} options={clientTypes} value={row.type} />
            <button className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700" onClick={() => onConfirmAction({ confirmLabel: "حذف کارفرما", description: `کارفرمای «${row.name || "بدون نام"}» حذف شود؟`, isDanger: true, onConfirm: () => updateRows(rows.filter((_: any, itemIndex: number) => itemIndex !== index)), title: "حذف کارفرما" })} type="button">حذف</button>
          </div>
          <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={getProjectsUsingValue(data, "clients", row.name).map((project) => ({ id: project.id, name: project.name }))} />
        </div>
      ))}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700" onClick={() => updateRows([...rows, { name: "", type: "" }])} type="button">افزودن کارفرما</button>
    </div>
  );
}

export function ProjectsAdminSection({ activeProjectHighlight, data, onChange, onConfirmAction, onProjectClick, searchQuery = "", tools }: any) {
  const statuses = tools.getFilterOptions(data, "status");
  const clients = tools.getFilterOptions(data, "client");
  const clientTypeMap = tools.getClientTypeMap(data);
  const managers = data.filters.projectManagers;
  const costCenters = data.filters.costCenterCodes;
  const visibleProjects = data.projects.filter((project: any) => tools.matchesSearch([project.id, project.name, project.status, project.client, clientTypeMap[project.client] ?? project.clientType, project.manager, project.costCenterCode, project.contractFinancialType, project.currencyType], searchQuery));
  function projectError(project: any, field: string) {
    if (field === "clientType") return project.client && !clientTypeMap[project.client] ? REQUIRED_ERROR : undefined;
    if (field === "currencyType") return (project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && !project.currencyType ? REQUIRED_ERROR : undefined;
    return required(project[field]);
  }
  function updateProject(projectId: string, patch: Record<string, any>) {
    const next = tools.clone(data);
    next.projects = next.projects.map((project: any) => {
      if (project.id !== projectId) return project;
      const updated = { ...project, ...patch };
      if (patch.client !== undefined) updated.clientType = clientTypeMap[patch.client] ?? "";
      if (patch.contractFinancialType === "ریالی") updated.currencyType = "";
      updated.dashboard.projectInfo[0][1] = updated.client;
      updated.dashboard.projectInfo[1][1] = updated.id;
      updated.dashboard.projectInfo[2][1] = updated.manager;
      updated.dashboard.projectStatus = updated.status;
      return updated;
    });
    onChange(next);
  }
  function addProject() {
    const template = data.projects[0] ?? tools.initialDashboardData.projects[0];
    const next = tools.clone(data);
    const project = tools.buildAdminProject({ id: "", name: "", status: "", client: "", clientType: "", manager: "", costCenterCode: "", contractFinancialType: "ریالی", currencyType: "" }, template);
    next.projects = [...next.projects, project];
    onChange(next);
  }
  function removeProject(projectKey: string) {
    const next = tools.clone(data);
    next.projects = next.projects.filter((project: any) => project.id !== projectKey);
    onChange(next);
  }
  return (
    <div className="grid gap-3">
      {visibleProjects.map((project: any, index: number) => (
        <div className={`rounded-lg border p-3 transition-all duration-700 ${activeProjectHighlight === project.id ? "border-emerald-400 bg-emerald-50/70" : "border-slate-200 dark:border-slate-700"}`} data-project-focus-id={project.id} key={`project-row-${index}`}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <TextField error={projectError(project, "name")} label="نام پروژه" onChange={(value) => updateProject(project.id, { name: value })} value={project.name} />
            <TextField error={projectError(project, "id")} label="کد پروژه" onChange={(value) => updateProject(project.id, { id: value })} value={project.id} />
            <SelectField error={projectError(project, "status")} label="وضعیت کلان" onChange={(value) => updateProject(project.id, { status: value })} options={statuses} value={project.status} />
            <SelectField error={projectError(project, "client")} label="کارفرما" onChange={(value) => updateProject(project.id, { client: value })} options={clients} value={project.client} />
            <div className="grid gap-1"><ReadOnlyField label="نوع کارفرما" value={clientTypeMap[project.client] ?? project.clientType ?? ""} />{projectError(project, "clientType") ? <span className="text-xs font-bold text-rose-500">{REQUIRED_ERROR}</span> : null}</div>
            <SelectField error={projectError(project, "manager")} label="مدیر پروژه" onChange={(value) => updateProject(project.id, { manager: value })} options={managers} value={project.manager} />
            <SelectField error={projectError(project, "costCenterCode")} label="کد مرکز هزینه" onChange={(value) => updateProject(project.id, { costCenterCode: value })} options={costCenters} value={project.costCenterCode} />
            <SelectField error={projectError(project, "contractFinancialType")} label="نوع مالی قرارداد" onChange={(value) => updateProject(project.id, { contractFinancialType: value })} options={CONTRACT_FINANCIAL_TYPES} value={project.contractFinancialType ?? "ریالی"} />
            {(project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && <SelectField error={projectError(project, "currencyType")} label="نوع ارز" onChange={(value) => updateProject(project.id, { currencyType: value })} options={CURRENCY_OPTIONS} value={project.currencyType ?? ""} />}
            <button className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700" onClick={() => onConfirmAction({ confirmLabel: "حذف پروژه", description: `پروژه «${project.name || "بدون نام"}» حذف شود؟`, isDanger: true, onConfirm: () => removeProject(project.id), title: "حذف پروژه" })} type="button">حذف پروژه</button>
          </div>
          <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={[{ id: project.id, name: project.name }]} title="پروژه متصل" />
        </div>
      ))}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700" onClick={addProject} type="button">افزودن پروژه</button>
    </div>
  );
}
