import { useEffect, useRef, useState } from "react";
import { SettingsIcon } from "../components/icons";
import { Header } from "../components/layout/Header";
import {
  ReadOnlyField,
  SelectField,
  TextField,
} from "../components/forms/Fields";
import type { DashboardData } from "../types/dashboard";

interface AdminTools {
  adminChangeSummary: (beforeData: DashboardData, afterData: DashboardData) => any[];
  buildAdminProject: (row: Record<string, any>, template: any) => any;
  clone: <T>(value: T) => T;
  downloadAdminExcel: (data: DashboardData) => void;
  downloadSectionExcel: (data: DashboardData, section: string) => void;
  getClientTypeMap: (data: DashboardData) => Record<string, string>;
  getFilterOptions: (data: DashboardData, id: string) => string[];
  importAdminExcel: (file: File, data: DashboardData) => Promise<DashboardData>;
  importSectionExcel: (
    file: File,
    section: string,
    data: DashboardData,
  ) => Promise<DashboardData>;
  initialDashboardData: DashboardData;
  matchesSearch: (values: unknown[], query: string) => boolean;
  normalizeAdminData: (data: DashboardData) => DashboardData;
  setDraftFilterOptions: (
    data: DashboardData,
    id: string,
    options: string[],
  ) => void;
}

interface AdminScreenProps {
  data: DashboardData;
  isDark: boolean;
  onBackHome: () => void;
  onDataChange: (data: DashboardData) => void;
  onToggleTheme: () => void;
  tools: AdminTools;
}

export default function AdminScreen({
  data,
  isDark,
  onBackHome,
  onDataChange,
  onToggleTheme,
  tools,
}: AdminScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionFileInputRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState("");
  const [pendingImport, setPendingImport] = useState<any>(null);
  const [activeAdminTab, setActiveAdminTab] = useState("clients");
  const [adminSearch, setAdminSearch] = useState("");
  const workingData = pendingImport?.data ?? data;
  const [editingData, setEditingData] = useState(() => tools.clone(workingData));
  const hasUnsavedTabChanges =
    JSON.stringify(editingData) !== JSON.stringify(workingData);
  const statusOptions =
    workingData.filters.filterGroups.find((item) => item.id === "status")?.options ?? [];
  const clientOptions =
    workingData.filters.filterGroups.find((item) => item.id === "client")?.options ?? [];
  const clientTypeOptions =
    workingData.filters.filterGroups.find((item) => item.id === "clientType")?.options ?? [];

  const summaryCards = [
    { label: "پروژه‌ها", value: workingData.projects.length },
    { label: "وضعیت‌ها", value: statusOptions.length },
    { label: "کارفرماها", value: clientOptions.length },
    { label: "نوع کارفرما", value: clientTypeOptions.length },
    { label: "مدیران پروژه", value: workingData.filters.projectManagers.length },
    { label: "کدهای مرکز هزینه", value: workingData.filters.costCenterCodes.length },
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
    setEditingData(tools.clone(workingData));
    setAdminSearch("");
  }, [workingData, activeAdminTab, tools]);

  function previewData(nextData: DashboardData, successMessage: string, shouldNormalize = true) {
    const nextWorkingData = shouldNormalize
      ? tools.normalizeAdminData(nextData)
      : nextData;
    const changes = tools.adminChangeSummary(
      data,
      tools.normalizeAdminData(nextWorkingData),
    );
    setPendingImport({ changes, data: nextWorkingData });
    setMessage(changes.length ? successMessage : "تغییری نسبت به اطلاعات فعلی پیدا نشد.");
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextData = await tools.importAdminExcel(file, data);
      previewData(nextData, "فایل اکسل خوانده شد. تغییرات را بررسی کن و در صورت تایید ثبت نهایی بزن.");
    } catch {
      setMessage("فایل اکسل با قالب اطلاعات پایه سازگار نیست. اول قالب خروجی را بگیر و همان ساختار شیت‌ها را پر کن.");
    } finally {
      event.target.value = "";
    }
  }

  async function handleSectionImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextData = await tools.importSectionExcel(file, activeAdminTab, workingData);
      previewData(nextData, "فایل این بخش خوانده شد. تغییرات را بررسی کن و در صورت تایید ثبت نهایی بزن.");
    } catch {
      setMessage("فایل اکسل این بخش با قالب مورد انتظار سازگار نیست.");
    } finally {
      event.target.value = "";
    }
  }

  function confirmPendingImport() {
    if (!pendingImport) return;
    onDataChange(tools.normalizeAdminData(pendingImport.data));
    setPendingImport(null);
    setMessage("تغییرات تایید و در داده‌های سیستم ذخیره شد.");
  }

  function saveCurrentTab() {
    onDataChange(tools.normalizeAdminData(editingData));
    setPendingImport(null);
    setMessage("اطلاعات این تب ثبت شد.");
  }

  function cancelCurrentTabChanges() {
    setEditingData(tools.clone(workingData));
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
                <h1 className="text-xl font-black text-slate-900 dark:text-white">پنل ادمین اطلاعات پایه</h1>
                <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
                  اینجا اطلاعات ثابت سیستم مثل پروژه‌ها، وضعیت‌ها، کارفرماها، مدیران پروژه، کدهای مرکز هزینه و ردیف‌های پایه مالی را یکجا از اکسل وارد می‌کنی.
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
              onClick={() => tools.downloadAdminExcel(data)}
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
            <input accept=".xlsx,.xls" className="hidden" onChange={handleImport} ref={fileInputRef} type="file" />
          </div>

          {message && (
            <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {message}
            </div>
          )}
          {pendingImport && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-400/30 dark:bg-amber-500/10">
              <div className="text-sm font-black text-amber-900 dark:text-amber-100">تغییرات فایل اکسل نسبت به داده‌های فعلی</div>
              <div className="mt-3 grid gap-2">
                {pendingImport.changes.length ? (
                  pendingImport.changes.map((group: any) => (
                    <div className="rounded-lg bg-white/70 p-3 dark:bg-[#0b1626]/70" key={group.title}>
                      <div className="text-xs font-black text-slate-900 dark:text-white">{group.title}</div>
                      <ul className="mt-2 grid gap-1 text-xs font-bold leading-6 text-slate-600 dark:text-slate-300">
                        {group.rows.map((row: string) => <li key={row}>{row}</li>)}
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
                <button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300" onClick={() => setPendingImport(null)} type="button">
                  لغو
                </button>
                <button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!pendingImport.changes.length} onClick={confirmPendingImport} type="button">
                  تایید و ثبت نهایی
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summaryCards.map((card) => (
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]" key={card.label}>
              <div className="text-sm font-bold text-slate-500 dark:text-slate-400">{card.label}</div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{card.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]">
          <div className="flex flex-wrap gap-2">
            <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => tools.downloadSectionExcel(workingData, activeAdminTab)} type="button">
              خروجی اکسل همین بخش
            </button>
            <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={() => sectionFileInputRef.current?.click()} type="button">
              ورود اکسل همین بخش
            </button>
            <button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!hasUnsavedTabChanges} onClick={saveCurrentTab} type="button">
              ذخیره این تب
            </button>
            <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300" disabled={!hasUnsavedTabChanges} onClick={cancelCurrentTabChanges} type="button">
              لغو
            </button>
            <input accept=".xlsx,.xls" className="hidden" onChange={handleSectionImport} ref={sectionFileInputRef} type="file" />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {adminTabs.map((tab) => (
              <button
                className={`h-11 rounded-lg px-4 text-sm font-black transition ${activeAdminTab === tab.id ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`}
                key={tab.id}
                onClick={() => setActiveAdminTab(tab.id)}
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="mt-4 grid gap-1 text-right">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">جستجو در همین تب</span>
            <input
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-500"
              onChange={(event) => setAdminSearch(event.target.value)}
              placeholder="نام پروژه، کارفرما، مدیر پروژه، کد یا هر متن دیگر..."
              value={adminSearch}
            />
          </label>

          <div className="mt-4">
            {activeAdminTab === "clientTypes" && (
              <SimpleOptionsAdminSection data={editingData} label="نوع کارفرما" onChange={setEditingData} searchQuery={adminSearch} section="clientTypes" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "clientType")?.options ?? []} />
            )}
            {activeAdminTab === "clients" && (
              <ClientsAdminSection data={editingData} onChange={setEditingData} searchQuery={adminSearch} tools={tools} />
            )}
            {activeAdminTab === "statuses" && (
              <SimpleOptionsAdminSection data={editingData} label="وضعیت کلان" onChange={setEditingData} searchQuery={adminSearch} section="statuses" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "status")?.options ?? []} />
            )}
            {activeAdminTab === "managers" && (
              <SimpleOptionsAdminSection data={editingData} label="مدیر پروژه" onChange={setEditingData} searchQuery={adminSearch} section="managers" tools={tools} values={editingData.filters.projectManagers} />
            )}
            {activeAdminTab === "costCenters" && (
              <SimpleOptionsAdminSection data={editingData} label="کد مرکز هزینه" onChange={setEditingData} searchQuery={adminSearch} section="costCenters" tools={tools} values={editingData.filters.costCenterCodes} />
            )}
            {activeAdminTab === "projects" && (
              <ProjectsAdminSection data={editingData} onChange={setEditingData} searchQuery={adminSearch} tools={tools} />
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

function SimpleOptionsAdminSection({ data, label, onChange, searchQuery = "", section, tools, values }: any) {
  function updateValues(nextValues: string[]) {
    const next = tools.clone(data);
    if (section === "clientTypes") tools.setDraftFilterOptions(next, "clientType", nextValues);
    if (section === "statuses") tools.setDraftFilterOptions(next, "status", nextValues);
    if (section === "managers") next.filters.projectManagers = nextValues;
    if (section === "costCenters") next.filters.costCenterCodes = nextValues;
    onChange(next);
  }

  return <OptionListEditor label={label} onChange={updateValues} searchQuery={searchQuery} tools={tools} values={values} />;
}

function ClientsAdminSection({ data, onChange, searchQuery = "", tools }: any) {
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
  const visibleRows = rows.map((row, index) => ({ index, row })).filter(({ row }) => tools.matchesSearch([row.name, row.type], searchQuery));

  return (
    <div className="grid gap-3">
      <div className="text-sm font-bold text-slate-500 dark:text-slate-400">
        اینجا برای هر کارفرما نوعش را تعریف کن. بعد در فرم پروژه، نوع کارفرما فقط خواندنی نمایش داده می‌شود.
      </div>
      <div className="grid gap-3">
        {visibleRows.map(({ index, row }) => (
          <div className="grid gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)_auto]" key={`client-row-${index}`}>
            <TextField label="نام کارفرما" onChange={(value) => updateRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, name: value } : item))} value={row.name} />
            <SelectField label="نوع کارفرما" onChange={(value) => updateRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, type: value } : item))} options={clientTypes} value={row.type} />
            <button className="h-10 self-end rounded-lg border border-rose-200 px-3 text-xs font-black text-rose-600 dark:border-rose-400/30 dark:text-rose-300" onClick={() => updateRows(rows.filter((_, itemIndex) => itemIndex !== index))} type="button">
              حذف
            </button>
          </div>
        ))}
      </div>
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => updateRows([...rows, { name: `کارفرمای جدید ${rows.length + 1}`, type: clientTypes[0] ?? "" }])} type="button">
        افزودن کارفرما
      </button>
    </div>
  );
}

function ProjectsAdminSection({ data, onChange, searchQuery = "", tools }: any) {
  const statuses = tools.getFilterOptions(data, "status");
  const clients = tools.getFilterOptions(data, "client");
  const clientTypeMap = tools.getClientTypeMap(data);
  const managers = data.filters.projectManagers;
  const costCenters = data.filters.costCenterCodes;
  const visibleProjects = data.projects.filter((project: any) =>
    tools.matchesSearch(
      [project.id, project.name, project.status, project.client, clientTypeMap[project.client] ?? project.clientType, project.manager, project.costCenterCode],
      searchQuery,
    ),
  );

  function updateProject(projectId: string, patch: Record<string, any>) {
    const next = tools.clone(data);
    next.projects = next.projects.map((project: any) => {
      if (project.id !== projectId) return project;
      const updated = { ...project, ...patch };
      if (patch.client !== undefined) updated.clientType = clientTypeMap[patch.client] ?? "";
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
    const project = tools.buildAdminProject(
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

  function removeProject(projectId: string) {
    const next = tools.clone(data);
    next.projects = next.projects.filter((project: any) => project.id !== projectId);
    onChange(next);
  }

  return (
    <div className="grid gap-3">
      {visibleProjects.map((project: any, index: number) => (
        <div className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700 md:grid-cols-2 xl:grid-cols-6" key={`project-row-${index}`}>
          <TextField label="نام پروژه" onChange={(value) => updateProject(project.id, { name: value })} value={project.name} />
          <TextField label="کد پروژه" onChange={(value) => updateProject(project.id, { id: value })} value={project.id} />
          <SelectField label="وضعیت کلان" onChange={(value) => updateProject(project.id, { status: value })} options={statuses} value={project.status} />
          <SelectField label="کارفرما" onChange={(value) => updateProject(project.id, { client: value })} options={clients} value={project.client} />
          <ReadOnlyField label="نوع کارفرما" value={clientTypeMap[project.client] ?? project.clientType ?? ""} />
          <SelectField label="مدیر پروژه" onChange={(value) => updateProject(project.id, { manager: value })} options={managers} value={project.manager} />
          <SelectField label="کد مرکز هزینه" onChange={(value) => updateProject(project.id, { costCenterCode: value })} options={costCenters} value={project.costCenterCode} />
          <button className="h-10 self-end rounded-lg border border-rose-200 px-3 text-xs font-black text-rose-600 dark:border-rose-400/30 dark:text-rose-300" onClick={() => removeProject(project.id)} type="button">
            حذف پروژه
          </button>
        </div>
      ))}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={addProject} type="button">
        افزودن پروژه
      </button>
    </div>
  );
}

function OptionListEditor({ label, onChange, values, searchQuery = "", tools }: any) {
  const visibleValues = values.map((value: string, index: number) => ({ index, value })).filter(({ value }: { value: string }) => tools.matchesSearch([value, label], searchQuery));
  return (
    <div className="grid gap-3">
      {visibleValues.map(({ index, value }: { index: number; value: string }) => (
        <div className="flex gap-2" key={`option-row-${index}`}>
          <TextField label={label} onChange={(nextValue) => onChange(values.map((item: string, itemIndex: number) => itemIndex === index ? nextValue : item))} value={value} />
          <button className="mt-5 h-10 rounded-lg border border-rose-200 px-3 text-xs font-black text-rose-600 dark:border-rose-400/30 dark:text-rose-300" onClick={() => onChange(values.filter((_: string, itemIndex: number) => itemIndex !== index))} type="button">
            حذف
          </button>
        </div>
      ))}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => onChange([...values, `${label} جدید ${values.length + 1}`])} type="button">
        افزودن {label}
      </button>
    </div>
  );
}
