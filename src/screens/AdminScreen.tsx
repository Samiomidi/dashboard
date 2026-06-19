import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AdminImportReviewPanel } from "../components/admin/AdminImportReviewPanel";
import { ReportableSection } from "../components/feedback/ReportableSection";
import { ReadOnlyField, SelectField, TextField } from "../components/forms/Fields";
import { SettingsIcon } from "../components/icons";
import { Header } from "../components/layout/Header";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import type { AdminImportReview } from "../services/adminImportReviewService";
import type { PendingBugReportDraft } from "../services/bugReportService";
import type { DashboardData } from "../types/dashboard";
import {
  BugReportsAdminSection,
  ClientsAdminSection,
  ProjectsAdminSection,
  SimpleOptionsAdminSection,
} from "./AdminScreenSections";

type BaseSection = "clientTypes" | "clients" | "statuses" | "managers" | "costCenters" | "projects";
type DraftMap = Record<string, Record<string, string>>;

type ConfirmState = {
  cancelLabel?: string;
  confirmLabel: string;
  description: ReactNode;
  isDanger?: boolean;
  onConfirm?: () => void;
  title: string;
};

type PendingImportState = { data: DashboardData; review: AdminImportReview };

type BaseApprovalItem = {
  key: string;
  label: string;
  section: BaseSection;
  tab: string;
  tabLabel: string;
  value: string;
};

type AdminTools = {
  adminChangeSummary: (beforeData: DashboardData, afterData: DashboardData) => any[];
  buildAdminProject: (row: Record<string, any>, template: any) => any;
  clone: <T>(value: T) => T;
  downloadAdminExcel: (data: DashboardData) => void;
  downloadSectionExcel: (data: DashboardData, section: string) => void;
  getClientTypeMap: (data: DashboardData) => Record<string, string>;
  getFilterOptions: (data: DashboardData, id: string) => string[];
  importAdminExcel: (file: File, data: DashboardData) => Promise<DashboardData>;
  importSectionExcel: (file: File, section: string, data: DashboardData) => Promise<DashboardData>;
  initialDashboardData: DashboardData;
  matchesSearch: (values: unknown[], query: string) => boolean;
  normalizeAdminData: (data: DashboardData) => DashboardData;
  reviewAdminImport: (beforeData: DashboardData, afterData: DashboardData) => AdminImportReview;
  setDraftFilterOptions: (data: DashboardData, id: string, options: string[]) => void;
};

type AdminScreenProps = {
  data: DashboardData;
  isDark: boolean;
  onBackHome: () => void;
  onDataChange: (data: DashboardData) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onToggleTheme: () => void;
  tools: AdminTools;
};

const ORDER: BaseSection[] = ["clientTypes", "clients", "statuses", "managers", "costCenters", "projects"];
const TAB: Record<BaseSection, string> = {
  clientTypes: "clientTypes",
  clients: "clients",
  statuses: "statuses",
  managers: "managers",
  costCenters: "costCenters",
  projects: "projects",
};
const LABEL: Record<BaseSection, string> = {
  clientTypes: "نوع کارفرما",
  clients: "کارفرماها",
  statuses: "وضعیت‌های کلان",
  managers: "مدیران پروژه",
  costCenters: "مراکز هزینه",
  projects: "پروژه‌ها و تخصیص‌ها",
};
const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"];

function unique(values: string[] = []) {
  return [...new Set(values.map((v) => String(v ?? "").trim()).filter(Boolean))];
}

function setOptions(data: DashboardData, id: string, values: string[]) {
  data.filters.filterGroups = data.filters.filterGroups.map((g) => g.id === id ? { ...g, options: unique(values) } : g);
}

function refs(data: DashboardData) {
  const imported = (data as any).__importReferenceOptions;
  if (imported) return imported;
  const clientTypeMap = data.filters.clientTypesByClient ?? {};
  return {
    clients: data.filters.filterGroups.find((g) => g.id === "client")?.options ?? Object.keys(clientTypeMap),
    clientTypeMap,
    clientTypes: data.filters.filterGroups.find((g) => g.id === "clientType")?.options ?? [],
    costCenters: data.filters.costCenterCodes ?? [],
    managers: data.filters.projectManagers ?? [],
    statuses: data.filters.filterGroups.find((g) => g.id === "status")?.options ?? [],
  };
}

function approveMarker(data: DashboardData, section: BaseSection, value: string) {
  const current = ((data as any).__approvedBaseAdditions as Record<string, string[]> | undefined) ?? {};
  (data as any).__approvedBaseAdditions = { ...current, [section]: unique([...(current[section] ?? []), value]) };
}

function sectionFromIssue(issue: { field?: string; section: string }): BaseSection | null {
  if (issue.field === "projectAddition") return "projects";
  if (!issue.field?.startsWith("base:")) return null;
  const key = issue.field.slice(5);
  if (["client", "clients"].includes(key) || issue.section === "clients") return "clients";
  if (["clientType", "clientTypes"].includes(key) || issue.section === "clientTypes") return "clientTypes";
  if (["status", "statuses"].includes(key) || issue.section === "statuses") return "statuses";
  if (["manager", "managers"].includes(key) || issue.section === "managers") return "managers";
  if (["costCenterCode", "costCenters"].includes(key) || issue.section === "costCenters") return "costCenters";
  return issue.section === "projects" ? "projects" : null;
}

function approvalItems(review?: AdminImportReview | null): BaseApprovalItem[] {
  if (!review) return [];
  const map = new Map<string, BaseApprovalItem>();
  review.errors.forEach((issue) => {
    const section = sectionFromIssue(issue);
    const value = String(issue.value ?? issue.projectId ?? issue.projectName ?? "").trim();
    if (!section || !value) return;
    const key = `${section}:${value}`;
    if (!map.has(key)) {
      map.set(key, { key, label: section === "projects" ? issue.projectName || value : value, section, tab: TAB[section], tabLabel: LABEL[section], value });
    }
  });
  return [...map.values()].sort((a, b) => ORDER.indexOf(a.section) - ORDER.indexOf(b.section));
}

function importedProject(source: DashboardData, item: BaseApprovalItem) {
  return source.projects.find((p) => p.id === item.value || p.name === item.value || p.id === item.label || p.name === item.label);
}

function initialDraft(item: BaseApprovalItem, source: DashboardData, fallback: DashboardData) {
  const sourceRefs = refs(source);
  if (item.section === "clients") return { name: item.value, type: sourceRefs.clientTypeMap[item.value] ?? "" };
  if (item.section === "projects") {
    const project = importedProject(source, item) ?? fallback.projects[0];
    return {
      id: project?.id ?? item.value,
      name: project?.name ?? item.label,
      status: project?.status ?? "",
      client: project?.client ?? "",
      manager: project?.manager ?? "",
      costCenterCode: project?.costCenterCode ?? "",
      contractFinancialType: project?.contractFinancialType ?? "ریالی",
      currencyType: project?.currencyType ?? "",
    };
  }
  return { value: item.value };
}

function complete(item: BaseApprovalItem, draft: Record<string, string>, data: DashboardData) {
  if (item.section === "clients") return Boolean(draft.name?.trim() && draft.type?.trim());
  if (item.section === "projects") {
    const needsCurrency = draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی";
    return Boolean(
      draft.id?.trim() && draft.name?.trim() && draft.status?.trim() && draft.client?.trim() &&
      refs(data).clientTypeMap[draft.client] && draft.manager?.trim() && draft.costCenterCode?.trim() &&
      draft.contractFinancialType?.trim() && (!needsCurrency || draft.currencyType?.trim())
    );
  }
  return Boolean(draft.value?.trim());
}

function addApprovedBase(data: DashboardData, source: DashboardData, item: BaseApprovalItem, draft: Record<string, string>, tools: AdminTools) {
  const r = refs(data);
  (data as any).__importReferenceOptions = r;
  if (item.section === "clientTypes") {
    const value = draft.value || item.value;
    r.clientTypes = unique([...r.clientTypes, value]);
    setOptions(data, "clientType", r.clientTypes);
    approveMarker(data, "clientTypes", item.value);
    approveMarker(data, "clientTypes", value);
  }
  if (item.section === "clients") {
    const name = draft.name || item.value;
    r.clients = unique([...r.clients, name]);
    r.clientTypeMap[name] = draft.type;
    data.filters.clientTypesByClient = r.clientTypeMap;
    setOptions(data, "client", r.clients);
    approveMarker(data, "clients", item.value);
    approveMarker(data, "clients", name);
  }
  if (item.section === "statuses") {
    const value = draft.value || item.value;
    r.statuses = unique([...r.statuses, value]);
    setOptions(data, "status", r.statuses);
    approveMarker(data, "statuses", item.value);
    approveMarker(data, "statuses", value);
  }
  if (item.section === "managers") {
    const value = draft.value || item.value;
    r.managers = unique([...r.managers, value]);
    data.filters.projectManagers = r.managers;
    approveMarker(data, "managers", item.value);
    approveMarker(data, "managers", value);
  }
  if (item.section === "costCenters") {
    const value = draft.value || item.value;
    r.costCenters = unique([...r.costCenters, value]);
    data.filters.costCenterCodes = r.costCenters;
    approveMarker(data, "costCenters", item.value);
    approveMarker(data, "costCenters", value);
  }
  if (item.section === "projects") {
    const sourceProject = importedProject(source, item);
    const template = data.projects[0] ?? tools.initialDashboardData.projects[0];
    const project = tools.buildAdminProject({
      id: draft.id,
      name: draft.name,
      status: draft.status,
      client: draft.client,
      clientType: r.clientTypeMap[draft.client] ?? sourceProject?.clientType ?? "",
      manager: draft.manager,
      costCenterCode: draft.costCenterCode,
      contractFinancialType: draft.contractFinancialType,
      currencyType: draft.contractFinancialType === "ریالی" ? "" : draft.currencyType,
    }, sourceProject ?? template);
    if (!data.projects.some((p) => p.id === project.id && project.id)) data.projects = [...data.projects, project];
    approveMarker(data, "projects", item.value);
    approveMarker(data, "projects", project.id || project.name);
  }
}

function Wizard({ activeTab, data, drafts, items, sourceData, onApprove, onDraftChange }: {
  activeTab: string;
  data: DashboardData;
  drafts: DraftMap;
  items: BaseApprovalItem[];
  sourceData: DashboardData;
  onApprove: (item: BaseApprovalItem, draft: Record<string, string>) => void;
  onDraftChange: (key: string, draft: Record<string, string>) => void;
}) {
  const visible = items.filter((item) => item.tab === activeTab);
  const r = refs(data);
  if (!visible.length) return null;
  return (
    <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm dark:border-amber-400/50 dark:bg-amber-500/10">
      <div className="text-sm font-black text-amber-900 dark:text-amber-100">تکمیل مرحله‌ای اطلاعات پایه فایل کامل</div>
      <p className="mt-2 text-xs font-bold leading-6 text-amber-800 dark:text-amber-100/80">این فرم‌ها مثل ایجاد مورد جدید در همین تب هستند. تا فیلدهای اجباری کامل نشوند، دکمه تأیید فعال نمی‌شود.</p>
      <div className="mt-3 grid gap-3">
        {visible.map((item) => {
          const draft = drafts[item.key] ?? initialDraft(item, sourceData, data);
          const ok = complete(item, draft, data);
          const update = (patch: Record<string, string>) => onDraftChange(item.key, { ...draft, ...patch });
          return (
            <div className="rounded-lg border border-amber-300 bg-white p-3 dark:border-amber-400/40 dark:bg-[#0b1626]" key={item.key}>
              <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div><div className="text-xs font-black text-slate-500 dark:text-slate-400">{item.tabLabel}</div><div className="mt-1 text-sm font-black text-slate-900 dark:text-white">{item.label}</div></div>
                {!ok ? <span className="w-fit rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">تکمیل فیلدهای اجباری</span> : null}
              </div>
              {item.section === "clients" ? (
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,240px)_auto]">
                  <TextField label="نام کارفرما" value={draft.name ?? ""} onChange={(v) => update({ name: v })} />
                  <SelectField label="نوع کارفرما" value={draft.type ?? ""} options={r.clientTypes} onChange={(v) => update({ type: v })} />
                  <button className="h-10 self-end rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!ok} onClick={() => onApprove(item, draft)} type="button">تأیید و ثبت</button>
                </div>
              ) : item.section === "projects" ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
                  <TextField label="نام پروژه" value={draft.name ?? ""} onChange={(v) => update({ name: v })} />
                  <TextField label="کد پروژه" value={draft.id ?? ""} onChange={(v) => update({ id: v })} />
                  <SelectField label="وضعیت کلان" value={draft.status ?? ""} options={r.statuses} onChange={(v) => update({ status: v })} />
                  <SelectField label="کارفرما" value={draft.client ?? ""} options={r.clients} onChange={(v) => update({ client: v })} />
                  <ReadOnlyField label="نوع کارفرما" value={r.clientTypeMap[draft.client] ?? ""} />
                  <SelectField label="مدیر پروژه" value={draft.manager ?? ""} options={r.managers} onChange={(v) => update({ manager: v })} />
                  <SelectField label="کد مرکز هزینه" value={draft.costCenterCode ?? ""} options={r.costCenters} onChange={(v) => update({ costCenterCode: v })} />
                  <SelectField label="نوع مالی قرارداد" value={draft.contractFinancialType ?? "ریالی"} options={CONTRACT_TYPES} onChange={(v) => update({ contractFinancialType: v, currencyType: v === "ریالی" ? "" : draft.currencyType ?? "" })} />
                  {(draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی") ? <SelectField label="نوع ارز" value={draft.currencyType ?? ""} options={CURRENCY_TYPES} onChange={(v) => update({ currencyType: v })} /> : null}
                  <button className="h-10 self-end rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!ok} onClick={() => onApprove(item, draft)} type="button">تأیید و ثبت</button>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
                  <TextField label={item.tabLabel} value={draft.value ?? ""} onChange={(v) => update({ value: v })} />
                  <button className="h-10 self-end rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!ok} onClick={() => onApprove(item, draft)} type="button">تأیید و ثبت</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminScreen({ data, isDark, onBackHome, onDataChange, onOpenBugReport, onToggleTheme, tools }: AdminScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionFileInputRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState("");
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null);
  const [activeAdminTab, setActiveAdminTab] = useState("clients");
  const [adminSearch, setAdminSearch] = useState("");
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [pendingProjectFocus, setPendingProjectFocus] = useState<string | null>(null);
  const [activeProjectHighlight, setActiveProjectHighlight] = useState<string | null>(null);
  const [wizardDrafts, setWizardDrafts] = useState<DraftMap>({});
  const workingData = pendingImport?.data ?? data;
  const [editingData, setEditingData] = useState(() => tools.clone(workingData));
  const hasUnsavedTabChanges = JSON.stringify(editingData) !== JSON.stringify(workingData);
  const baseItems = useMemo(() => approvalItems(pendingImport?.review), [pendingImport?.review]);
  const statusOptions = refs(workingData).statuses;
  const clientOptions = refs(workingData).clients;
  const clientTypeOptions = refs(workingData).clientTypes;
  const summaryCards = [
    { label: "پروژه‌ها", value: workingData.projects.length },
    { label: "وضعیت‌ها", value: statusOptions.length },
    { label: "کارفرماها", value: clientOptions.length },
    { label: "نوع کارفرما", value: clientTypeOptions.length },
    { label: "مدیران پروژه", value: workingData.filters.projectManagers.length },
    { label: "کدهای مرکز هزینه", value: workingData.filters.costCenterCodes.length },
  ];
  const tabs = [
    { id: "bugReports", label: "گزارش‌های باگ" },
    { id: "clientTypes", label: "نوع کارفرما" },
    { id: "clients", label: "کارفرماها" },
    { id: "statuses", label: "وضعیت‌های کلان" },
    { id: "managers", label: "مدیران پروژه" },
    { id: "costCenters", label: "مراکز هزینه" },
    { id: "projects", label: "پروژه‌ها و تخصیص‌ها" },
  ];

  useEffect(() => { setEditingData(tools.clone(workingData)); setAdminSearch(""); }, [workingData, activeAdminTab, tools]);
  useEffect(() => { const first = baseItems[0]; if (first && activeAdminTab !== first.tab) setActiveAdminTab(first.tab); }, [baseItems, activeAdminTab]);
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) { if (!hasUnsavedTabChanges && !pendingImport) return; event.preventDefault(); event.returnValue = ""; }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [hasUnsavedTabChanges, pendingImport]);
  useEffect(() => {
    if (activeAdminTab !== "projects" || !pendingProjectFocus) return;
    const timer = window.setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-project-focus-id="${pendingProjectFocus}"]`);
      if (row) { row.scrollIntoView({ behavior: "smooth", block: "center" }); setActiveProjectHighlight(pendingProjectFocus); setPendingProjectFocus(null); }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [activeAdminTab, pendingProjectFocus, editingData.projects]);

  function buildImportState(nextData: DashboardData) { const normalized = tools.normalizeAdminData(nextData); return { data: normalized, review: tools.reviewAdminImport(data, normalized) }; }
  function setNextImport(nextData: DashboardData) {
    const nextImport = buildImportState(nextData);
    setEditingData(nextImport.data);
    setPendingImport(nextImport);
    if (nextImport.review.errors.length) setMessage("پیش‌نمایش دوباره کنترل شد و هنوز خطا دارد.");
    else if (nextImport.review.warnings.length) setMessage("پیش‌نمایش دوباره کنترل شد و فقط هشدار دارد.");
    else setMessage("اطلاعات پایه تأیید شد. لطفاً فایل اطلاعات کامل را دوباره import کنید.");
  }
  function previewData(nextData: DashboardData, okMessage: string) {
    const nextImport = buildImportState(nextData);
    setPendingImport(nextImport);
    const first = approvalItems(nextImport.review)[0];
    if (first) setActiveAdminTab(first.tab);
    if (nextImport.review.errors.length) setMessage("فایل خوانده شد. فرم‌های زردرنگ تب‌های پایین را به ترتیب کامل و تأیید کنید؛ سپس فایل کامل را دوباره import کنید.");
    else if (nextImport.review.warnings.length) setMessage("فایل خوانده شد و فقط هشدار دارد. بررسی و سپس ثبت نهایی کنید.");
    else setMessage(nextImport.review.summary.length ? okMessage : "تغییری نسبت به اطلاعات فعلی پیدا نشد.");
  }
  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    try { setWizardDrafts({}); previewData(await tools.importAdminExcel(file, data), "فایل اکسل خوانده شد."); }
    catch { setMessage("فایل اکسل با قالب اطلاعات پایه سازگار نیست."); }
    finally { event.target.value = ""; }
  }
  async function handleSectionImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    try { previewData(await tools.importSectionExcel(file, activeAdminTab, workingData), "فایل این بخش خوانده شد."); }
    catch { setMessage("فایل اکسل این بخش با قالب مورد انتظار سازگار نیست."); }
    finally { event.target.value = ""; }
  }
  function approveBaseItem(item: BaseApprovalItem, draft: Record<string, string>) {
    if (!complete(item, draft, data)) { setMessage("برای تأیید این مورد، همه فیلدهای اجباری فرم زردرنگ را تکمیل کنید."); return; }
    const baseNext = tools.clone(data); addApprovedBase(baseNext, editingData, item, draft, tools); onDataChange(tools.normalizeAdminData(baseNext));
    const previewNext = tools.clone(editingData); addApprovedBase(previewNext, editingData, item, draft, tools);
    const nextImport = buildImportState(previewNext); setEditingData(nextImport.data); setPendingImport(nextImport);
    setWizardDrafts((cur) => { const next = { ...cur }; delete next[item.key]; return next; });
    const nextItem = approvalItems(nextImport.review)[0];
    if (nextItem) { setActiveAdminTab(nextItem.tab); setMessage(`مورد «${item.label}» ثبت شد. فرم بعدی را در تب «${nextItem.tabLabel}» تکمیل کنید.`); }
    else setMessage("همه اطلاعات پایه تأیید و ثبت شد. لطفاً فایل اطلاعات کامل را دوباره import کنید.");
  }
  function openConfirm(config: ConfirmState) { setConfirmState(config); }
  function cancelPendingImport() { setPendingImport(null); setWizardDrafts({}); setMessage("پیش‌نمایش فایل کنار گذاشته شد."); }
  function handleAdminTabChange(nextTab: string) { if (baseItems.length) { setActiveAdminTab(baseItems[0].tab); setMessage("ابتدا فرم زردرنگ تب جاری را تکمیل و تأیید کنید."); return; } setActiveAdminTab(nextTab); }
  function handleBackHome() { if (!pendingImport && !hasUnsavedTabChanges) onBackHome(); else openConfirm({ confirmLabel: "خروج", description: "تغییرات ذخیره‌نشده کنار گذاشته می‌شود.", isDanger: true, onConfirm: onBackHome, title: "خروج از صفحه؟" }); }
  function saveCurrentTab() { onDataChange(tools.normalizeAdminData(editingData)); setMessage("اطلاعات این تب ثبت شد."); }
  function handleConnectedProjectClick(project: { id: string; name: string }) { setAdminSearch(project.name); setPendingProjectFocus(project.id); setActiveAdminTab("projects"); }

  return (
    <main className="min-h-screen bg-slate-100 transition-colors dark:bg-[#07111f]">
      <Header isDark={isDark} onToggleTheme={onToggleTheme} />
      <section className="mx-auto grid w-full max-w-[1200px] gap-4 p-3 sm:p-4 lg:p-6">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/25">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><SettingsIcon className="h-6 w-6" /></div><div><h1 className="text-xl font-black text-slate-900 dark:text-white">پنل ادمین اطلاعات پایه</h1><p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">اطلاعات پایه، پروژه‌ها و کنترل فایل‌های اکسل.</p></div></div>
            <button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300" onClick={handleBackHome} type="button">بازگشت به خانه</button>
          </div>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row"><button className="h-11 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" onClick={() => tools.downloadAdminExcel(data)} type="button">خروجی کل اطلاعات</button><button className="h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => fileInputRef.current?.click()} type="button">ورود اطلاعات کامل از اکسل</button><input accept=".xlsx,.xls" className="hidden" onChange={handleImport} ref={fileInputRef} type="file" /></div>
          {message ? <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{message}</div> : null}
          {pendingImport ? <AdminImportReviewPanel data={editingData} hasUnsavedFixes={hasUnsavedTabChanges} onApplyFixes={() => setNextImport(editingData)} onCancel={() => openConfirm({ confirmLabel: "لغو بررسی فایل", description: "پیش‌نمایش کنار گذاشته می‌شود.", isDanger: true, onConfirm: cancelPendingImport, title: "لغو پیش‌نمایش؟" })} onClientTypeForClientChange={() => undefined} onConfirm={() => openConfirm({ confirmLabel: "ثبت نهایی", description: "تغییرات ثبت شود؟", onConfirm: () => { if (pendingImport.review.errors.length) setMessage("تا رفع خطاها ثبت نمی‌شود."); else { onDataChange(tools.normalizeAdminData(pendingImport.data)); setPendingImport(null); } }, title: "ثبت نهایی؟" })} onProjectFieldChange={() => undefined} onReferenceValueChange={() => undefined} originalData={data} review={pendingImport.review} /> : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{summaryCards.map((card) => <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]" key={card.label}><div className="text-sm font-bold text-slate-500 dark:text-slate-400">{card.label}</div><div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{card.value}</div></div>)}</div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]">
          <div className="flex flex-wrap gap-2"><button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => tools.downloadSectionExcel(workingData, activeAdminTab)} type="button">خروجی اکسل همین بخش</button><button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={() => sectionFileInputRef.current?.click()} type="button">ورود اکسل همین بخش</button><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!hasUnsavedTabChanges} onClick={saveCurrentTab} type="button">ذخیره این تب</button><input accept=".xlsx,.xls" className="hidden" onChange={handleSectionImport} ref={sectionFileInputRef} type="file" /></div>
          <div className="mt-4 flex flex-wrap gap-2">{tabs.map((tab) => <button className={`h-11 rounded-lg px-4 text-sm font-black transition ${activeAdminTab === tab.id ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} key={tab.id} onClick={() => handleAdminTabChange(tab.id)} type="button">{tab.label}</button>)}</div>
          <label className="mt-4 grid gap-1 text-right"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">جستجو در همین تب</span><input className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(e) => setAdminSearch(e.target.value)} value={adminSearch} /></label>
          <Wizard activeTab={activeAdminTab} data={data} drafts={wizardDrafts} items={baseItems} onApprove={approveBaseItem} onDraftChange={(key, draft) => setWizardDrafts((cur) => ({ ...cur, [key]: draft }))} sourceData={editingData} />
          <ReportableSection area="admin" onOpenBugReport={onOpenBugReport} sectionId={`admin-${activeAdminTab}`} sectionTitle={`پنل ادمین - ${tabs.find((tab) => tab.id === activeAdminTab)?.label ?? activeAdminTab}`}><div className="mt-4">{activeAdminTab === "bugReports" && <BugReportsAdminSection reports={editingData.bugReports ?? []} />}{activeAdminTab === "clientTypes" && <SimpleOptionsAdminSection data={editingData} label="نوع کارفرما" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="clientTypes" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "clientType")?.options ?? []} />}{activeAdminTab === "clients" && <ClientsAdminSection data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}{activeAdminTab === "statuses" && <SimpleOptionsAdminSection data={editingData} label="وضعیت کلان" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="statuses" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "status")?.options ?? []} />}{activeAdminTab === "managers" && <SimpleOptionsAdminSection data={editingData} label="مدیر پروژه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="managers" tools={tools} values={editingData.filters.projectManagers} />}{activeAdminTab === "costCenters" && <SimpleOptionsAdminSection data={editingData} label="کد مرکز هزینه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="costCenters" tools={tools} values={editingData.filters.costCenterCodes} />}{activeAdminTab === "projects" && <ProjectsAdminSection activeProjectHighlight={activeProjectHighlight} data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}</div></ReportableSection>
        </div>
      </section>
      <ConfirmModal cancelLabel={confirmState?.cancelLabel ?? "انصراف"} confirmLabel={confirmState?.confirmLabel ?? ""} description={confirmState?.description} isDanger={confirmState?.isDanger} isOpen={Boolean(confirmState)} onCancel={() => setConfirmState(null)} onConfirm={confirmState?.onConfirm ? () => { const action = confirmState.onConfirm; setConfirmState(null); action(); } : undefined} title={confirmState?.title ?? ""} />
    </main>
  );
}
