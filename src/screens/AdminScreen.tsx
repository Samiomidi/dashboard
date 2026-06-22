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
import { BugReportsAdminSection, ClientsAdminSection, ProjectsAdminSection, SimpleOptionsAdminSection } from "./AdminScreenSections.tsx";
type BaseSection = "clientTypes" | "clients" | "statuses" | "managers" | "costCenters" | "projects";
type DraftMap = Record<string, Record<string, string>>;
type PendingImportState = {
    data: DashboardData;
    review: AdminImportReview;
};
type ConfirmState = {
    cancelLabel?: string;
    confirmLabel: string;
    dangerTone?: "default" | "soft";
    description: ReactNode;
    isDanger?: boolean;
    onConfirm?: () => void;
    title: string;
};
type BaseItem = {
    key: string;
    label: string;
    section: BaseSection;
    tab: string;
    tabLabel: string;
    value: string;
};
type AdminTools = any;
type Props = {
    data: DashboardData;
    isDark: boolean;
    onBackHome: () => void;
    onDataChange: (data: DashboardData) => void;
    onOpenBugReport: (draft: PendingBugReportDraft) => void;
    onToggleTheme: () => void;
    tools: AdminTools;
};
const REQUIRED_ERROR = "این فیلد تکمیل نشده است";
const ORDER: BaseSection[] = ["clientTypes", "clients", "statuses", "managers", "costCenters", "projects"];
const TABS: Record<BaseSection, string> = { clientTypes: "clientTypes", clients: "clients", statuses: "statuses", managers: "managers", costCenters: "costCenters", projects: "projects" };
const LABELS: Record<BaseSection, string> = { clientTypes: "نوع کارفرما", clients: "کارفرماها", statuses: "وضعیت‌های کلان", managers: "مدیران پروژه", costCenters: "مراکز هزینه", projects: "پروژه‌ها و تخصیص‌ها" };
const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"];
function clean(v: unknown) { return String(v ?? "").trim(); }
function required(v: unknown) { return clean(v) ? undefined : REQUIRED_ERROR; }
function unique(values: string[] = []) { return [...new Set(values.map(clean).filter(Boolean))]; }
function oneOf(value: string | undefined, options: string[]) { const v = clean(value); return v && options.includes(v) ? v : ""; }
function setOptions(data: DashboardData, id: string, options: string[]) { data.filters.filterGroups = data.filters.filterGroups.map((group) => group.id === id ? { ...group, options: unique(options) } : group); }
function refs(data: DashboardData) {
    const imported = (data as any).__importReferenceOptions;
    if (imported)
        return imported;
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
function markApproved(data: DashboardData, section: BaseSection, value: string) { const current = ((data as any).__approvedBaseAdditions as Record<string, string[]> | undefined) ?? {}; (data as any).__approvedBaseAdditions = { ...current, [section]: unique([...(current[section] ?? []), value]) }; }
function sectionFromIssue(issue: {
    field?: string;
    section: string;
}): BaseSection | null { if (issue.field === "projectAddition")
    return "projects"; if (!issue.field?.startsWith("base:"))
    return null; const key = issue.field.slice(5); if (["client", "clients"].includes(key) || issue.section === "clients")
    return "clients"; if (["clientType", "clientTypes"].includes(key) || issue.section === "clientTypes")
    return "clientTypes"; if (["status", "statuses"].includes(key) || issue.section === "statuses")
    return "statuses"; if (["manager", "managers"].includes(key) || issue.section === "managers")
    return "managers"; if (["costCenterCode", "costCenters"].includes(key) || issue.section === "costCenters")
    return "costCenters"; return issue.section === "projects" ? "projects" : null; }
function baseItems(review?: AdminImportReview | null): BaseItem[] { if (!review)
    return []; const map = new Map<string, BaseItem>(); review.errors.forEach((issue) => { const section = sectionFromIssue(issue); const value = clean(issue.value ?? issue.projectId ?? issue.projectName); if (!section || !value)
    return; const key = `${section}:${value}`; if (!map.has(key))
    map.set(key, { key, label: section === "projects" ? issue.projectName || value : value, section, tab: TABS[section], tabLabel: LABELS[section], value }); }); return [...map.values()].sort((a, b) => ORDER.indexOf(a.section) - ORDER.indexOf(b.section)); }
function importedProject(source: DashboardData, item: BaseItem) { return source.projects.find((p) => p.id === item.value || p.name === item.value || p.id === item.label || p.name === item.label); }
function initialDraft(item: BaseItem, source: DashboardData, fallback: DashboardData) {
    const r = refs(source);
    if (item.section === "clients") {
        const suggestedType = r.clientTypeMap[item.value] ?? "";
        return { name: item.value, type: oneOf(suggestedType, r.clientTypes) };
    }
    if (item.section === "projects") {
        const p = importedProject(source, item) ?? fallback.projects[0];
        return { id: p?.id ?? item.value, name: p?.name ?? item.label, status: oneOf(p?.status, r.statuses), client: oneOf(p?.client, r.clients), manager: oneOf(p?.manager, r.managers), costCenterCode: oneOf(p?.costCenterCode, r.costCenters), contractFinancialType: oneOf(p?.contractFinancialType, CONTRACT_TYPES) || "ریالی", currencyType: oneOf(p?.currencyType, CURRENCY_TYPES) };
    }
    return { value: item.value };
}
function complete(item: BaseItem, draft: Record<string, string>, data: DashboardData) { if (item.section === "clients")
    return Boolean(clean(draft.name) && clean(draft.type)); if (item.section === "projects") {
    const needsCurrency = draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی";
    return Boolean(clean(draft.id) && clean(draft.name) && clean(draft.status) && clean(draft.client) && refs(data).clientTypeMap[draft.client] && clean(draft.manager) && clean(draft.costCenterCode) && clean(draft.contractFinancialType) && (!needsCurrency || clean(draft.currencyType)));
} return Boolean(clean(draft.value)); }
function addBase(data: DashboardData, source: DashboardData, item: BaseItem, draft: Record<string, string>, tools: AdminTools) { const r = refs(data); (data as any).__importReferenceOptions = r; if (item.section === "clientTypes") {
    const v = draft.value || item.value;
    r.clientTypes = unique([...r.clientTypes, v]);
    setOptions(data, "clientType", r.clientTypes);
    markApproved(data, item.section, item.value);
    markApproved(data, item.section, v);
} if (item.section === "clients") {
    const name = draft.name || item.value;
    r.clients = unique([...r.clients, name]);
    r.clientTypeMap[name] = draft.type;
    data.filters.clientTypesByClient = r.clientTypeMap;
    setOptions(data, "client", r.clients);
    markApproved(data, item.section, item.value);
    markApproved(data, item.section, name);
} if (item.section === "statuses") {
    const v = draft.value || item.value;
    r.statuses = unique([...r.statuses, v]);
    setOptions(data, "status", r.statuses);
    markApproved(data, item.section, item.value);
    markApproved(data, item.section, v);
} if (item.section === "managers") {
    const v = draft.value || item.value;
    r.managers = unique([...r.managers, v]);
    data.filters.projectManagers = r.managers;
    markApproved(data, item.section, item.value);
    markApproved(data, item.section, v);
} if (item.section === "costCenters") {
    const v = draft.value || item.value;
    r.costCenters = unique([...r.costCenters, v]);
    data.filters.costCenterCodes = r.costCenters;
    markApproved(data, item.section, item.value);
    markApproved(data, item.section, v);
} if (item.section === "projects") {
    const sourceProject = importedProject(source, item);
    const template = data.projects[0] ?? tools.initialDashboardData.projects[0];
    const project = tools.buildAdminProject({ id: draft.id, name: draft.name, status: draft.status, client: draft.client, clientType: r.clientTypeMap[draft.client] ?? sourceProject?.clientType ?? "", manager: draft.manager, costCenterCode: draft.costCenterCode, contractFinancialType: draft.contractFinancialType, currencyType: draft.contractFinancialType === "ریالی" ? "" : draft.currencyType }, sourceProject ?? template);
    if (!data.projects.some((p: any) => p.id === project.id && project.id))
        data.projects = [...data.projects, project];
    markApproved(data, item.section, item.value);
    markApproved(data, item.section, project.id || project.name);
} }
function removeFromPreview(data: DashboardData, item: BaseItem) { const r = refs(data); (data as any).__importReferenceOptions = r; if (item.section === "clientTypes") {
    r.clientTypes = r.clientTypes.filter((v: string) => v !== item.value);
    Object.keys(r.clientTypeMap).forEach((client) => { if (r.clientTypeMap[client] === item.value)
        r.clientTypeMap[client] = ""; });
    data.filters.clientTypesByClient = r.clientTypeMap;
    data.projects.forEach((p) => { if (p.clientType === item.value)
        p.clientType = ""; });
} if (item.section === "clients") {
    r.clients = r.clients.filter((v: string) => v !== item.value);
    delete r.clientTypeMap[item.value];
    data.filters.clientTypesByClient = r.clientTypeMap;
    data.projects.forEach((p) => { if (p.client === item.value) {
        p.client = "";
        p.clientType = "";
    } });
} if (item.section === "statuses") {
    r.statuses = r.statuses.filter((v: string) => v !== item.value);
    data.projects.forEach((p) => { if (p.status === item.value)
        p.status = ""; });
} if (item.section === "managers") {
    r.managers = r.managers.filter((v: string) => v !== item.value);
    data.projects.forEach((p) => { if (p.manager === item.value)
        p.manager = ""; });
} if (item.section === "costCenters") {
    r.costCenters = r.costCenters.filter((v: string) => v !== item.value);
    data.projects.forEach((p) => { if (p.costCenterCode === item.value)
        p.costCenterCode = ""; });
} if (item.section === "projects")
    data.projects = data.projects.filter((p) => p.id !== item.value && p.name !== item.value && p.id !== item.label && p.name !== item.label); }
function Wizard({ activeTab, data, drafts, items, sourceData, onApprove, onDraftChange, onIgnore }: {
    activeTab: string;
    data: DashboardData;
    drafts: DraftMap;
    items: BaseItem[];
    sourceData: DashboardData;
    onApprove: (item: BaseItem, draft: Record<string, string>) => void;
    onDraftChange: (key: string, draft: Record<string, string>) => void;
    onIgnore: (item: BaseItem) => void;
}) { const visible = items.filter((item) => item.tab === activeTab); const r = refs(data); if (!visible.length)
    return null; return <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm dark:border-amber-400/50 dark:bg-amber-500/10"><div className="text-sm font-black text-amber-900 dark:text-amber-100">تکمیل مرحله‌ای اطلاعات پایه فایل کامل</div><p className="mt-2 text-xs font-bold leading-6 text-amber-800 dark:text-amber-100/80">فیلدهای خالی یا ناسازگار قرمز می‌شوند. اگر مورد نباید import شود، «در نظر نگرفتن» را بزنید.</p><div className="mt-3 grid gap-3">{visible.map((item) => { const draft = drafts[item.key] ?? initialDraft(item, sourceData, data); const ok = complete(item, draft, data); const update = (patch: Record<string, string>) => onDraftChange(item.key, { ...draft, ...patch }); const needsCurrency = draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی"; const clientTypeError = item.section === "projects" && draft.client && !r.clientTypeMap[draft.client] ? REQUIRED_ERROR : undefined; return <div className="rounded-lg border border-amber-300 bg-white p-3 dark:border-amber-400/40 dark:bg-[#0b1626]" key={item.key}><div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-xs font-black text-slate-500 dark:text-slate-400">{item.tabLabel}</div><div className="mt-1 text-sm font-black text-slate-900 dark:text-white">{item.label}</div></div>{!ok ? <span className="w-fit rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">تکمیل فیلدهای اجباری</span> : null}</div>{item.section === "clients" ? <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,240px)_auto_auto]"><TextField error={required(draft.name)} label="نام کارفرما" value={draft.name ?? ""} onChange={(v) => update({ name: v })}/><SelectField error={required(draft.type)} label="نوع کارفرما" value={draft.type ?? ""} options={r.clientTypes} onChange={(v) => update({ type: v })}/><button className="h-10 self-end rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!ok} onClick={() => onApprove(item, draft)} type="button">تأیید و ثبت</button><button className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700" onClick={() => onIgnore(item)} type="button">در نظر نگرفتن</button></div> : item.section === "projects" ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6"><TextField error={required(draft.name)} label="نام پروژه" value={draft.name ?? ""} onChange={(v) => update({ name: v })}/><TextField error={required(draft.id)} label="کد پروژه" value={draft.id ?? ""} onChange={(v) => update({ id: v })}/><SelectField error={required(draft.status)} label="وضعیت کلان" value={draft.status ?? ""} options={r.statuses} onChange={(v) => update({ status: v })}/><SelectField error={required(draft.client)} label="کارفرما" value={draft.client ?? ""} options={r.clients} onChange={(v) => update({ client: v })}/><div className={`grid gap-1 rounded-lg ${clientTypeError ? "ring-2 ring-rose-400" : ""}`}><ReadOnlyField label="نوع کارفرما" value={r.clientTypeMap[draft.client] ?? ""}/>{clientTypeError ? <span className="text-xs font-bold text-rose-500">{REQUIRED_ERROR}</span> : null}</div><SelectField error={required(draft.manager)} label="مدیر پروژه" value={draft.manager ?? ""} options={r.managers} onChange={(v) => update({ manager: v })}/><SelectField error={required(draft.costCenterCode)} label="کد مرکز هزینه" value={draft.costCenterCode ?? ""} options={r.costCenters} onChange={(v) => update({ costCenterCode: v })}/><SelectField error={required(draft.contractFinancialType)} label="نوع مالی قرارداد" value={draft.contractFinancialType ?? "ریالی"} options={CONTRACT_TYPES} onChange={(v) => update({ contractFinancialType: v, currencyType: v === "ریالی" ? "" : draft.currencyType ?? "" })}/>{needsCurrency ? <SelectField error={required(draft.currencyType)} label="نوع ارز" value={draft.currencyType ?? ""} options={CURRENCY_TYPES} onChange={(v) => update({ currencyType: v })}/> : null}<button className="h-10 self-end rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!ok} onClick={() => onApprove(item, draft)} type="button">تأیید و ثبت</button><button className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700" onClick={() => onIgnore(item)} type="button">در نظر نگرفتن</button></div> : <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]"><TextField error={required(draft.value)} label={item.tabLabel} value={draft.value ?? ""} onChange={(v) => update({ value: v })}/><button className="h-10 self-end rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!ok} onClick={() => onApprove(item, draft)} type="button">تأیید و ثبت</button><button className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700" onClick={() => onIgnore(item)} type="button">در نظر نگرفتن</button></div>}</div>; })}</div></div>; }
export default function AdminScreen({ data, isDark, onBackHome, onDataChange, onOpenBugReport, onToggleTheme, tools }: Props) { const fileInputRef = useRef<HTMLInputElement | null>(null); const sectionFileInputRef = useRef<HTMLInputElement | null>(null); const [message, setMessage] = useState(""); const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null); const [activeAdminTab, setActiveAdminTab] = useState("clients"); const [adminSearch, setAdminSearch] = useState(""); const [confirmState, setConfirmState] = useState<ConfirmState | null>(null); const [pendingProjectFocus, setPendingProjectFocus] = useState<string | null>(null); const [activeProjectHighlight, setActiveProjectHighlight] = useState<string | null>(null); const [wizardDrafts, setWizardDrafts] = useState<DraftMap>({}); const workingData = pendingImport?.data ?? data; const [editingData, setEditingData] = useState(() => tools.clone(workingData)); const hasUnsavedTabChanges = JSON.stringify(editingData) !== JSON.stringify(workingData); const items = useMemo(() => baseItems(pendingImport?.review), [pendingImport?.review]); const r = refs(workingData); const summaryCards = [{ label: "پروژه‌ها", value: workingData.projects.length }, { label: "وضعیت‌ها", value: r.statuses.length }, { label: "کارفرماها", value: r.clients.length }, { label: "نوع کارفرما", value: r.clientTypes.length }, { label: "مدیران پروژه", value: workingData.filters.projectManagers.length }, { label: "کدهای مرکز هزینه", value: workingData.filters.costCenterCodes.length }]; const tabs = [{ id: "bugReports", label: "گزارش‌های باگ" }, { id: "clientTypes", label: "نوع کارفرما" }, { id: "clients", label: "کارفرماها" }, { id: "statuses", label: "وضعیت‌های کلان" }, { id: "managers", label: "مدیران پروژه" }, { id: "costCenters", label: "مراکز هزینه" }, { id: "projects", label: "پروژه‌ها و تخصیص‌ها" }]; useEffect(() => { setEditingData(tools.clone(workingData)); setAdminSearch(""); }, [workingData, activeAdminTab, tools]); useEffect(() => { const first = items[0]; if (first && activeAdminTab !== first.tab)
    setActiveAdminTab(first.tab); }, [items, activeAdminTab]); useEffect(() => { function beforeUnload(event: BeforeUnloadEvent) { if (!hasUnsavedTabChanges && !pendingImport)
    return; event.preventDefault(); event.returnValue = ""; } window.addEventListener("beforeunload", beforeUnload); return () => window.removeEventListener("beforeunload", beforeUnload); }, [hasUnsavedTabChanges, pendingImport]); useEffect(() => { if (activeAdminTab !== "projects" || !pendingProjectFocus)
    return; const timer = window.setTimeout(() => { const row = document.querySelector<HTMLElement>(`[data-project-focus-id="${pendingProjectFocus}"]`); if (row) {
    row.scrollIntoView({ behavior: "smooth", block: "center" });
    setActiveProjectHighlight(pendingProjectFocus);
    setPendingProjectFocus(null);
} }, 220); return () => window.clearTimeout(timer); }, [activeAdminTab, pendingProjectFocus, editingData.projects]); function buildImportState(nextData: DashboardData) { const normalized = tools.normalizeAdminData(nextData); return { data: normalized, review: tools.reviewAdminImport(data, normalized) }; } function previewData(nextData: DashboardData, okMessage: string) { const nextImport = buildImportState(nextData); setPendingImport(nextImport); const first = baseItems(nextImport.review)[0]; if (first)
    setActiveAdminTab(first.tab); if (nextImport.review.errors.length)
    setMessage("فایل خوانده شد. فرم‌های زردرنگ تب‌های پایین را به ترتیب کامل، تأیید یا در نظر نگرفتن کنید؛ سپس فایل کامل را دوباره import کنید.");
else if (nextImport.review.warnings.length)
    setMessage("فایل خوانده شد و فقط هشدار دارد. بررسی و سپس ثبت نهایی کنید.");
else
    setMessage(nextImport.review.summary.length ? okMessage : "تغییری نسبت به اطلاعات فعلی پیدا نشد."); } async function handleImport(event: React.ChangeEvent<HTMLInputElement>) { const file = event.target.files?.[0]; if (!file)
    return; try {
    setWizardDrafts({});
    previewData(await tools.importAdminExcel(file, data), "فایل اکسل خوانده شد.");
}
catch {
    setMessage("فایل اکسل با قالب اطلاعات پایه سازگار نیست.");
}
finally {
    event.target.value = "";
} } async function handleSectionImport(event: React.ChangeEvent<HTMLInputElement>) { const file = event.target.files?.[0]; if (!file)
    return; try {
    previewData(await tools.importSectionExcel(file, activeAdminTab, workingData), "فایل این بخش خوانده شد.");
}
catch {
    setMessage("فایل اکسل این بخش با قالب مورد انتظار سازگار نیست.");
}
finally {
    event.target.value = "";
} } function approveBaseItem(item: BaseItem, draft: Record<string, string>) { if (!complete(item, draft, data)) {
    setMessage("برای تأیید این مورد، همه فیلدهای اجباری فرم زردرنگ را تکمیل کنید.");
    return;
} const baseNext = tools.clone(data); addBase(baseNext, editingData, item, draft, tools); onDataChange(tools.normalizeAdminData(baseNext)); const previewNext = tools.clone(editingData); addBase(previewNext, editingData, item, draft, tools); const nextImport = buildImportState(previewNext); setEditingData(nextImport.data); setPendingImport(nextImport); setWizardDrafts((cur) => { const next = { ...cur }; delete next[item.key]; return next; }); const nextItem = baseItems(nextImport.review)[0]; if (nextItem) {
    setActiveAdminTab(nextItem.tab);
    setMessage(`مورد «${item.label}» ثبت شد. فرم بعدی را در تب «${nextItem.tabLabel}» تکمیل کنید.`);
}
else
    setMessage("همه اطلاعات پایه تأیید و ثبت شد. لطفاً فایل اطلاعات کامل را دوباره import کنید."); } function ignoreBaseItem(item: BaseItem) { const previewNext = tools.clone(editingData); removeFromPreview(previewNext, item); const nextImport = buildImportState(previewNext); setEditingData(nextImport.data); setPendingImport(nextImport); setWizardDrafts((cur) => { const next = { ...cur }; delete next[item.key]; return next; }); const nextItem = baseItems(nextImport.review)[0]; if (nextItem) {
    setActiveAdminTab(nextItem.tab);
    setMessage(`مورد «${item.label}» در نظر گرفته نشد. مورد بعدی را در تب «${nextItem.tabLabel}» بررسی کنید.`);
}
else
    setMessage("موردهای انتخابی حذف شدند. اگر خطایی باقی نمانده، فایل کامل را دوباره import یا بررسی نهایی کنید."); } function openConfirm(config: ConfirmState) { setConfirmState(config); } function cancelPendingImport() { setPendingImport(null); setWizardDrafts({}); setMessage("پیش‌نمایش فایل کنار گذاشته شد."); } function handleAdminTabChange(nextTab: string) { if (items.length) {
    setActiveAdminTab(items[0].tab);
    setMessage("ابتدا فرم زردرنگ تب جاری را تکمیل یا در نظر نگرفتن را انتخاب کنید.");
    return;
} if (nextTab === activeAdminTab)
    return; if (!hasUnsavedTabChanges) {
    setActiveAdminTab(nextTab);
    return;
} openConfirm({ confirmLabel: "تغییر تب", dangerTone: "soft", description: "در صورت تغییر تب، تغییرات ذخیره‌نشده بخش فعلی حذف می‌شود و تب جدید با آخرین اطلاعات ثبت‌شده نمایش داده می‌شود.", isDanger: true, onConfirm: () => { setEditingData(tools.clone(workingData)); setActiveAdminTab(nextTab); }, title: "آیا از تغییر تب اطمینان دارید؟" }); } function handleBackHome() { if (!pendingImport && !hasUnsavedTabChanges)
    onBackHome();
else
    openConfirm({ confirmLabel: "خروج", description: "تغییرات ذخیره‌نشده کنار گذاشته می‌شود.", isDanger: true, onConfirm: onBackHome, title: "خروج از صفحه؟" }); } function saveCurrentTab() { onDataChange(tools.normalizeAdminData(editingData)); setMessage("اطلاعات این تب ثبت شد."); } function handleConnectedProjectClick(project: {
    id: string;
    name: string;
}) { setAdminSearch(project.name); setPendingProjectFocus(project.id); setActiveAdminTab("projects"); } function finalizeImport() { if (!pendingImport)
    return; if (pendingImport.review.errors.length)
    setMessage("تا رفع خطاها ثبت نمی‌شود.");
else {
    onDataChange(tools.normalizeAdminData(pendingImport.data));
    setPendingImport(null);
    setMessage("تغییرات ثبت شد.");
} } return <main className="min-h-screen bg-slate-100 transition-colors dark:bg-[#07111f]"><Header isDark={isDark} onToggleTheme={onToggleTheme}/><section className="mx-auto grid w-full max-w-[1200px] gap-4 p-3 sm:p-4 lg:p-6"><div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/25"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div className="flex items-start gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><SettingsIcon className="h-6 w-6"/></div><div><h1 className="text-xl font-black text-slate-900 dark:text-white">پنل ادمین اطلاعات پایه</h1><p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">اطلاعات پایه، پروژه‌ها و کنترل فایل‌های اکسل.</p></div></div><button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300" onClick={handleBackHome} type="button">بازگشت به خانه</button></div><div className="mt-5 flex flex-col gap-2 sm:flex-row"><button className="h-11 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" onClick={() => tools.downloadAdminExcel(data)} type="button">خروجی کل اطلاعات</button><button className="h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => fileInputRef.current?.click()} type="button">ورود اطلاعات کامل از اکسل</button><input accept=".xlsx,.xls" className="hidden" onChange={handleImport} ref={fileInputRef} type="file"/></div>{message ? <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{message}</div> : null}{pendingImport ? <AdminImportReviewPanel data={editingData} hasUnsavedFixes={hasUnsavedTabChanges} onApplyFixes={() => previewData(editingData, "پیش‌نمایش دوباره کنترل شد.")} onCancel={() => openConfirm({ confirmLabel: "لغو بررسی فایل", description: "پیش‌نمایش کنار گذاشته می‌شود.", isDanger: true, onConfirm: cancelPendingImport, title: "لغو پیش‌نمایش؟" })} onClientTypeForClientChange={() => undefined} onConfirm={() => openConfirm({ confirmLabel: "ثبت نهایی", description: "تغییرات ثبت شود؟", onConfirm: finalizeImport, title: "ثبت نهایی؟" })} onProjectFieldChange={() => undefined} onReferenceValueChange={() => undefined} originalData={data} review={pendingImport.review}/> : null}</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{summaryCards.map((card) => <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]" key={card.label}><div className="text-sm font-bold text-slate-500 dark:text-slate-400">{card.label}</div><div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{card.value}</div></div>)}</div><div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]"><div className="flex flex-wrap gap-2"><button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => tools.downloadSectionExcel(workingData, activeAdminTab)} type="button">خروجی اکسل همین بخش</button><button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={() => sectionFileInputRef.current?.click()} type="button">ورود اکسل همین بخش</button><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!hasUnsavedTabChanges} onClick={saveCurrentTab} type="button">ذخیره این تب</button><input accept=".xlsx,.xls" className="hidden" onChange={handleSectionImport} ref={sectionFileInputRef} type="file"/></div><div className="mt-4 flex flex-wrap gap-2">{tabs.map((tab) => <button className={`h-11 rounded-lg px-4 text-sm font-black transition ${activeAdminTab === tab.id ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} key={tab.id} onClick={() => handleAdminTabChange(tab.id)} type="button">{tab.label}</button>)}</div><label className="mt-4 grid gap-1 text-right"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">جستجو در همین تب</span><input className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(e) => setAdminSearch(e.target.value)} value={adminSearch}/></label><Wizard activeTab={activeAdminTab} data={data} drafts={wizardDrafts} items={items} onApprove={approveBaseItem} onDraftChange={(key, draft) => setWizardDrafts((cur) => ({ ...cur, [key]: draft }))} onIgnore={ignoreBaseItem} sourceData={editingData}/><ReportableSection area="admin" onOpenBugReport={onOpenBugReport} sectionId={`admin-${activeAdminTab}`} sectionTitle={`پنل ادمین - ${tabs.find((tab) => tab.id === activeAdminTab)?.label ?? activeAdminTab}`}><div className="mt-4">{activeAdminTab === "bugReports" && <BugReportsAdminSection reports={editingData.bugReports ?? []}/>}{activeAdminTab === "clientTypes" && <SimpleOptionsAdminSection data={editingData} label="نوع کارفرما" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="clientTypes" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "clientType")?.options ?? []}/>}{activeAdminTab === "clients" && <ClientsAdminSection data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools}/>}{activeAdminTab === "statuses" && <SimpleOptionsAdminSection data={editingData} label="وضعیت کلان" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="statuses" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "status")?.options ?? []}/>}{activeAdminTab === "managers" && <SimpleOptionsAdminSection data={editingData} label="مدیر پروژه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="managers" tools={tools} values={editingData.filters.projectManagers}/>}{activeAdminTab === "costCenters" && <SimpleOptionsAdminSection data={editingData} label="کد مرکز هزینه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="costCenters" tools={tools} values={editingData.filters.costCenterCodes}/>}{activeAdminTab === "projects" && <ProjectsAdminSection activeProjectHighlight={activeProjectHighlight} data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools}/>}</div></ReportableSection></div></section><ConfirmModal cancelLabel={confirmState?.cancelLabel ?? "انصراف"} confirmLabel={confirmState?.confirmLabel ?? ""} description={confirmState?.description} isDanger={confirmState?.isDanger} isOpen={Boolean(confirmState)} onCancel={() => setConfirmState(null)} onConfirm={confirmState?.onConfirm ? () => { const action = confirmState.onConfirm; setConfirmState(null); action(); } : undefined} title={confirmState?.title ?? ""}/></main>; }
