import type { ReactNode } from "react";
import { ReadOnlyField, SelectField, TextField } from "../components/forms/Fields";
import type { BugReportItem, DashboardData } from "../types/dashboard";

interface ConfirmState {
  cancelLabel?: string;
  confirmLabel: string;
  description: ReactNode;
  isDanger?: boolean;
  onConfirm?: () => void;
  title: string;
}

const CONTRACT_FINANCIAL_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_OPTIONS = ["دلار", "یورو", "پوند", "یوان", "درهم"];

export function BugReportsAdminSection({ reports }: { reports: BugReportItem[] }) {
  if (!reports.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">
        هنوز هیچ گزارش باگی ثبت نشده است.
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {reports.map((report) => (
        <div
          className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]"
          key={report.id}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                {report.sectionTitle}
              </div>
              <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                {new Date(report.createdAt).toLocaleString("fa-IR")}
              </div>
            </div>
            <span className="w-fit rounded-full bg-rose-50 px-3 py-1 text-xs font-black text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              جدید
            </span>
          </div>

          {report.message ? (
            <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm font-bold leading-7 text-slate-700 dark:bg-[#0b1626] dark:text-slate-200">
              {report.message}
            </div>
          ) : null}

          {report.projectName ? (
            <div className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">
              پروژه انتخاب‌شده: {report.projectName}
            </div>
          ) : null}

          {report.projectNames?.length ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300">
              <div className="font-black text-slate-800 dark:text-slate-100">
                پروژه‌های مبنای محاسبه داشبورد
              </div>
              <div className="mt-1 leading-6">{report.projectNames.join("، ")}</div>
            </div>
          ) : null}

          {report.dateRangeLabel ? (
            <div className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">
              فیلتر زمانی: {report.dateRangeLabel}
            </div>
          ) : null}

          {report.filtersSummary?.length ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300">
              <div className="font-black text-slate-800 dark:text-slate-100">
                فیلترهای فعال
              </div>
              <div className="mt-2 grid gap-1 leading-6">
                {report.filtersSummary.map((filter) => (
                  <div key={filter.label}>
                    <span className="font-black">{filter.label}: </span>
                    {filter.values.join("، ")}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {report.screenshotDataUrl ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-[#0b1626]">
              <img
                alt={report.sectionTitle}
                className="max-h-80 w-full rounded-lg object-contain"
                src={report.screenshotDataUrl}
              />
            </div>
          ) : null}

          {report.attachments?.length ? (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#0b1626]">
              <div className="text-xs font-black text-slate-500 dark:text-slate-400">
                فایل‌های ضمیمه
              </div>
              <div className="mt-2 grid gap-2">
                {report.attachments.map((attachment) => (
                  <a
                    className="text-xs font-bold text-emerald-700 underline dark:text-emerald-300"
                    download={attachment.name}
                    href={attachment.dataUrl}
                    key={attachment.id}
                  >
                    {attachment.name}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function RelatedProjectsList({ projectNames }: { projectNames: string[] }) {
  return (
    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-400/20 dark:bg-rose-500/10">
      <div className="text-xs font-black text-rose-700 dark:text-rose-200">
        پروژه‌های مرتبط
      </div>
      <ul className="mt-2 grid gap-1 text-sm font-bold text-slate-700 dark:text-slate-200">
        {projectNames.map((name) => <li key={name}>{name}</li>)}
      </ul>
    </div>
  );
}

function ConnectedProjectsPanel({
  emptyText = "هنوز پروژه‌ای به این مورد متصل نشده است.",
  onProjectClick,
  projects,
  title = "پروژه‌های متصل",
}: {
  emptyText?: string;
  onProjectClick?: (project: { id: string; name: string }) => void;
  projects: Array<{ id: string; name: string }>;
  title?: string;
}) {
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="text-xs font-black text-slate-500 dark:text-slate-400">{title}</div>
      {projects.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {projects.map((project) => (
            <button
              className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
              key={project.id}
              onClick={() => onProjectClick?.(project)}
              type="button"
            >
              {project.name}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-2 text-xs font-bold text-slate-500 dark:text-slate-400">
          {emptyText}
        </div>
      )}
    </div>
  );
}

function getProjectsUsingValue(
  data: DashboardData,
  section: "clientTypes" | "clients" | "statuses" | "managers" | "costCenters" | "projects",
  value: string,
) {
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

export function SimpleOptionsAdminSection({
  data,
  label,
  onChange,
  onConfirmAction,
  onProjectClick,
  searchQuery = "",
  section,
  tools,
  values,
}: any) {
  function updateValues(nextValues: string[]) {
    const next = tools.clone(data);
    if (section === "clientTypes") tools.setDraftFilterOptions(next, "clientType", nextValues);
    if (section === "statuses") tools.setDraftFilterOptions(next, "status", nextValues);
    if (section === "managers") next.filters.projectManagers = nextValues;
    if (section === "costCenters") next.filters.costCenterCodes = nextValues;
    onChange(next);
  }

  return (
    <OptionListEditor
      data={data}
      label={label}
      onChange={updateValues}
      onConfirmAction={onConfirmAction}
      onProjectClick={onProjectClick}
      searchQuery={searchQuery}
      section={section}
      tools={tools}
      values={values}
    />
  );
}

export function ClientsAdminSection({
  data,
  onChange,
  onConfirmAction,
  onProjectClick,
  searchQuery = "",
  tools,
}: any) {
  const clientTypeMap = tools.getClientTypeMap(data);
  const clientTypes = tools.getFilterOptions(data, "clientType");
  const clients = tools.getFilterOptions(data, "client");

  function updateRows(rows: Array<{ name: string; type: string }>) {
    const next = tools.clone(data);
    const nextMap: Record<string, string> = {};
    rows.forEach((row) => {
      if (row.name.trim()) nextMap[row.name.trim()] = row.type;
    });
    next.filters.clientTypesByClient = nextMap;
    tools.setDraftFilterOptions(next, "client", rows.map((row) => row.name));
    tools.setDraftFilterOptions(next, "clientType", clientTypes);
    next.projects = next.projects.map((project: any) => ({
      ...project,
      clientType: nextMap[project.client] ?? project.clientType,
    }));
    onChange(next);
  }

  const rows = clients.map((client: string) => ({
    name: client,
    type: clientTypeMap[client] ?? clientTypes[0] ?? "",
  }));
  const visibleRows = rows
    .map((row, index) => ({ index, row }))
    .filter(({ row }) => tools.matchesSearch([row.name, row.type], searchQuery));

  return (
    <div className="grid gap-3">
      <div className="text-sm font-bold text-slate-500 dark:text-slate-400">
        اینجا برای هر کارفرما نوعش را تعریف کن. بعد در فرم پروژه، نوع کارفرما فقط خواندنی نمایش داده می‌شود.
      </div>
      <div className="grid gap-3">
        {visibleRows.map(({ index, row }) => (
          <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={`client-row-${index}`}>
            <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)_auto]">
              <TextField
                label="نام کارفرما"
                onChange={(value) => updateRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, name: value } : item))}
                value={row.name}
              />
              <SelectField
                label="نوع کارفرما"
                onChange={(value) => updateRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, type: value } : item))}
                options={clientTypes}
                value={row.type}
              />
              <button
                className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
                onClick={() => {
                  const projectNames = getProjectsUsingValue(data, "clients", row.name).map((project) => project.name);
                  if (projectNames.length) {
                    onConfirmAction({
                      cancelLabel: "بستن",
                      confirmLabel: "",
                      description: <div>این کارفرما قابل حذف نیست، چون هنوز به پروژه‌هایی متصل است. ابتدا کارفرمای پروژه‌های زیر را تغییر بده.<RelatedProjectsList projectNames={projectNames} /></div>,
                      isDanger: true,
                      title: "حذف کارفرما ممکن نیست",
                    } as ConfirmState);
                    return;
                  }
                  onConfirmAction({
                    confirmLabel: "حذف کارفرما",
                    description: `کارفرمای «${row.name || "بدون نام"}» از اطلاعات پایه حذف خواهد شد.`,
                    isDanger: true,
                    onConfirm: () => updateRows(rows.filter((_, itemIndex) => itemIndex !== index)),
                    title: "از حذف این کارفرما مطمئنی؟",
                  });
                }}
                type="button"
              >
                حذف
              </button>
            </div>
            <ConnectedProjectsPanel
              onProjectClick={onProjectClick}
              projects={getProjectsUsingValue(data, "clients", row.name).map((project) => ({ id: project.id, name: project.name }))}
            />
          </div>
        ))}
      </div>
      <button
        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        onClick={() => updateRows([...rows, { name: `کارفرمای جدید ${rows.length + 1}`, type: clientTypes[0] ?? "" }])}
        type="button"
      >
        افزودن کارفرما
      </button>
    </div>
  );
}

export function ProjectsAdminSection({
  activeProjectHighlight,
  data,
  onChange,
  onConfirmAction,
  onProjectClick,
  searchQuery = "",
  tools,
}: any) {
  const statuses = tools.getFilterOptions(data, "status");
  const clients = tools.getFilterOptions(data, "client");
  const clientTypeMap = tools.getClientTypeMap(data);
  const managers = data.filters.projectManagers;
  const costCenters = data.filters.costCenterCodes;
  const visibleProjects = data.projects.filter((project: any) =>
    tools.matchesSearch([
      project.id,
      project.name,
      project.status,
      project.client,
      clientTypeMap[project.client] ?? project.clientType,
      project.manager,
      project.costCenterCode,
      project.contractFinancialType,
      project.currencyType,
    ], searchQuery),
  );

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
    const newId = `PRJ-${Date.now()}`;
    const project = tools.buildAdminProject({
      id: newId,
      name: "پروژه جدید",
      status: statuses[0] ?? "",
      client: clients[0] ?? "",
      clientType: clientTypeMap[clients[0]] ?? "",
      manager: managers[0] ?? "",
      costCenterCode: costCenters[0] ?? "",
      contractFinancialType: "ریالی",
      currencyType: "",
    }, template);
    next.projects = [...next.projects, project];
    onChange(next);
  }

  function removeProject(projectId: string) {
    const next = tools.clone(data);
    next.projects = next.projects.filter((project: any) => project.id !== projectId);
    onChange(next);
  }

  return (
    <div className="grid gap-3">
      {visibleProjects.map((project: any, index: number) => (
        <div
          className={`rounded-lg border p-3 transition-all duration-700 ${activeProjectHighlight === project.id ? "border-emerald-400 bg-emerald-50/70 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_18px_50px_rgba(16,185,129,0.18)] dark:border-emerald-300 dark:bg-emerald-500/10" : "border-slate-200 dark:border-slate-700"}`}
          data-project-focus-id={project.id}
          key={`project-row-${index}`}
        >
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <TextField label="نام پروژه" onChange={(value) => updateProject(project.id, { name: value })} value={project.name} />
            <TextField label="کد پروژه" onChange={(value) => updateProject(project.id, { id: value })} value={project.id} />
            <SelectField label="وضعیت کلان" onChange={(value) => updateProject(project.id, { status: value })} options={statuses} value={project.status} />
            <SelectField label="کارفرما" onChange={(value) => updateProject(project.id, { client: value })} options={clients} value={project.client} />
            <ReadOnlyField label="نوع کارفرما" value={clientTypeMap[project.client] ?? project.clientType ?? ""} />
            <SelectField label="مدیر پروژه" onChange={(value) => updateProject(project.id, { manager: value })} options={managers} value={project.manager} />
            <SelectField label="کد مرکز هزینه" onChange={(value) => updateProject(project.id, { costCenterCode: value })} options={costCenters} value={project.costCenterCode} />
            <SelectField label="نوع مالی قرارداد" onChange={(value) => updateProject(project.id, { contractFinancialType: value })} options={CONTRACT_FINANCIAL_TYPES} value={project.contractFinancialType ?? "ریالی"} />
            {(project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && (
              <SelectField label="نوع ارز" onChange={(value) => updateProject(project.id, { currencyType: value })} options={CURRENCY_OPTIONS} value={project.currencyType ?? ""} />
            )}
            <button
              className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
              onClick={() => onConfirmAction({
                confirmLabel: "حذف پروژه",
                description: `پروژه «${project.name}» با کد «${project.id}» از اطلاعات پایه حذف خواهد شد.`,
                isDanger: true,
                onConfirm: () => removeProject(project.id),
                title: "از حذف این پروژه مطمئنی؟",
              })}
              type="button"
            >
              حذف پروژه
            </button>
          </div>
          <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={[{ id: project.id, name: project.name }]} title="پروژه متصل" />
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

function OptionListEditor({
  data,
  label,
  onChange,
  onConfirmAction,
  onProjectClick,
  section,
  values,
  searchQuery = "",
  tools,
}: any) {
  const visibleValues = values
    .map((value: string, index: number) => ({ index, value }))
    .filter(({ value }: { value: string }) => tools.matchesSearch([value, label], searchQuery));

  return (
    <div className="grid gap-3">
      {visibleValues.map(({ index, value }: { index: number; value: string }) => (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={`option-row-${index}`}>
          <div className="flex gap-2" key={`option-row-inner-${index}`}>
            <TextField
              label={label}
              onChange={(nextValue) => onChange(values.map((item: string, itemIndex: number) => itemIndex === index ? nextValue : item))}
              value={value}
            />
            <button
              className="mt-5 h-10 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
              onClick={() => {
                const projectNames = getProjectsUsingValue(data, section, value).map((project) => project.name);
                if (projectNames.length) {
                  onConfirmAction({
                    cancelLabel: "بستن",
                    confirmLabel: "",
                    description: <div>این مورد قابل حذف نیست، چون هنوز به پروژه‌هایی متصل است. ابتدا مقدار این پروژه‌ها را تغییر بده.<RelatedProjectsList projectNames={projectNames} /></div>,
                    isDanger: true,
                    title: `حذف ${label} ممکن نیست`,
                  } as ConfirmState);
                  return;
                }
                onConfirmAction({
                  confirmLabel: `حذف ${label}`,
                  description: `مقدار «${value || "بدون عنوان"}» از این بخش حذف خواهد شد.`,
                  isDanger: true,
                  onConfirm: () => onChange(values.filter((_: string, itemIndex: number) => itemIndex !== index)),
                  title: `از حذف این ${label} مطمئنی؟`,
                });
              }}
              type="button"
            >
              حذف
            </button>
          </div>
          <ConnectedProjectsPanel
            onProjectClick={onProjectClick}
            projects={getProjectsUsingValue(data, section, value).map((project) => ({ id: project.id, name: project.name }))}
          />
        </div>
      ))}
      <button
        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        onClick={() => onChange([...values, `${label} جدید ${values.length + 1}`])}
        type="button"
      >
        افزودن {label}
      </button>
    </div>
  );
}
