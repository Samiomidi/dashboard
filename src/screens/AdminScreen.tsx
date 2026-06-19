import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdminImportReviewPanel } from "../components/admin/AdminImportReviewPanel";
import { ReportableSection } from "../components/feedback/ReportableSection";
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

type ImportProjectEditableField = string;
type BaseSection = "clientTypes" | "clients" | "statuses" | "managers" | "costCenters" | "projects";

interface ConfirmState {
  cancelLabel?: string;
  confirmLabel: string;
  description: ReactNode;
  isDanger?: boolean;
  onConfirm?: () => void;
  title: string;
}

interface PendingImportState {
  data: DashboardData;
  review: AdminImportReview;
}

interface BaseApprovalItem {
  key: string;
  label: string;
  section: BaseSection;
  tab: string;
  tabLabel: string;
  value: string;
}

interface AdminTools {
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
}

interface AdminScreenProps {
  data: DashboardData;
  isDark: boolean;
  onBackHome: () => void;
  onDataChange: (data: DashboardData) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onToggleTheme: () => void;
  tools: AdminTools;
}

const BASE_APPROVAL_ORDER: BaseSection[] = ["clientTypes", "clients", "statuses", "managers", "costCenters", "projects"];
const SECTION_TO_TAB: Record<BaseSection, string> = {
  clientTypes: "clientTypes",
  clients: "clients",
  statuses: "statuses",
  managers: "managers",
  costCenters: "costCenters",
  projects: "projects",
};
const SECTION_LABELS: Record<BaseSection, string> = {
  clientTypes: "نوع کارفرما",
  clients: "کارفرماها",
  statuses: "وضعیت‌های کلان",
  managers: "مدیران پروژه",
  costCenters: "مراکز هزینه",
  projects: "پروژه‌ها و تخصیص‌ها",
};

function uniqueValues(values: string[] = []) {
  return [...new Set(values.map((value) => String(value ?? "").trim()).filter(Boolean))];
}

function replaceValue(values: string[] = [], oldValue: string, nextValue: string) {
  return uniqueValues(values.map((value) => (value === oldValue ? nextValue : value)));
}

function setFilterOptions(data: DashboardData, id: string, options: string[]) {
  data.filters.filterGroups = data.filters.filterGroups.map((group) =>
    group.id === id ? { ...group, options: uniqueValues(options) } : group,
  );
}

function importReferences(data: DashboardData) {
  const imported = (data as any).__importReferenceOptions;
  if (imported) return imported;
  const clientTypeMap = data.filters.clientTypesByClient ?? {};
  return {
    clients: data.filters.filterGroups.find((group) => group.id === "client")?.options ?? Object.keys(clientTypeMap),
    clientTypeMap,
    clientTypes: data.filters.filterGroups.find((group) => group.id === "clientType")?.options ?? [],
    costCenters: data.filters.costCenterCodes ?? [],
    managers: data.filters.projectManagers ?? [],
    statuses: data.filters.filterGroups.find((group) => group.id === "status")?.options ?? [],
  };
}

function importMode(data: DashboardData) {
  return ((data as any).__importMode as { mode?: string; section?: string } | undefined) ?? { mode: "full" };
}

function approvedBase(data: DashboardData): Record<string, string[]> {
  return ((data as any).__approvedBaseAdditions as Record<string, string[]> | undefined) ?? {};
}

function withApprovedBase(data: DashboardData, section: BaseSection, value: string) {
  const approved = approvedBase(data);
  (data as any).__approvedBaseAdditions = {
    ...approved,
    [section]: uniqueValues([...(approved[section] ?? []), value]),
  };
}

function baseSectionFromIssue(issue: { field?: string; section: string }): BaseSection | null {
  if (issue.field === "projectAddition") return "projects";
  if (!issue.field?.startsWith("base:")) return null;
  const key = issue.field.slice(5);
  if (["client", "clients"].includes(key) || issue.section === "clients") return "clients";
  if (["clientType", "clientTypes"].includes(key) || issue.section === "clientTypes") return "clientTypes";
  if (["status", "statuses"].includes(key) || issue.section === "statuses") return "statuses";
  if (["manager", "managers"].includes(key) || issue.section === "managers") return "managers";
  if (["costCenterCode", "costCenters"].includes(key) || issue.section === "costCenters") return "costCenters";
  if (issue.section === "projects") return "projects";
  return null;
}

function extractBaseApprovalItems(review?: AdminImportReview | null): BaseApprovalItem[] {
  if (!review) return [];
  const seen = new Map<string, BaseApprovalItem>();
  review.errors.forEach((issue) => {
    const section = baseSectionFromIssue(issue);
    const value = String(issue.value ?? issue.projectId ?? issue.projectName ?? "").trim();
    if (!section || !value) return;
    const key = `${section}:${value}`;
    if (seen.has(key)) return;
    seen.set(key, {
      key,
      label: section === "projects" ? issue.projectName || value : value,
      section,
      tab: SECTION_TO_TAB[section],
      tabLabel: SECTION_LABELS[section],
      value,
    });
  });
  return [...seen.values()].sort((a, b) => BASE_APPROVAL_ORDER.indexOf(a.section) - BASE_APPROVAL_ORDER.indexOf(b.section));
}

function addBaseItemToData(data: DashboardData, source: DashboardData, item: BaseApprovalItem) {
  const next = data;
  const sourceRefs = importReferences(source);
  const targetRefs = importReferences(next);
  (next as any).__importReferenceOptions = targetRefs;

  if (item.section === "clientTypes") {
    targetRefs.clientTypes = uniqueValues([...targetRefs.clientTypes, item.value]);
    setFilterOptions(next, "clientType", targetRefs.clientTypes);
  }

  if (item.section === "clients") {
    targetRefs.clients = uniqueValues([...targetRefs.clients, item.value]);
    targetRefs.clientTypeMap[item.value] = sourceRefs.clientTypeMap[item.value] ?? targetRefs.clientTypeMap[item.value] ?? "";
    next.filters.clientTypesByClient = targetRefs.clientTypeMap;
    setFilterOptions(next, "client", targetRefs.clients);
  }

  if (item.section === "statuses") {
    targetRefs.statuses = uniqueValues([...targetRefs.statuses, item.value]);
    setFilterOptions(next, "status", targetRefs.statuses);
  }

  if (item.section === "managers") {
    targetRefs.managers = uniqueValues([...targetRefs.managers, item.value]);
    next.filters.projectManagers = targetRefs.managers;
  }

  if (item.section === "costCenters") {
    targetRefs.costCenters = uniqueValues([...targetRefs.costCenters, item.value]);
    next.filters.costCenterCodes = targetRefs.costCenters;
  }

  if (item.section === "projects") {
    const importedProject = source.projects.find((project) => project.id === item.value || project.name === item.value);
    if (importedProject && !next.projects.some((project) => project.id === importedProject.id && project.id)) {
      next.projects = [...next.projects, importedProject];
    }
  }

  withApprovedBase(next, item.section, item.value);
  return next;
}

function BaseApprovalWizard({
  activeTab,
  items,
  onApprove,
}: {
  activeTab: string;
  items: BaseApprovalItem[];
  onApprove: (item: BaseApprovalItem) => void;
}) {
  const visibleItems = items.filter((item) => item.tab === activeTab);
  if (!visibleItems.length) return null;

  return (
    <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm dark:border-amber-400/50 dark:bg-amber-500/10">
      <div className="text-sm font-black text-amber-900 dark:text-amber-100">موارد شناسایی‌شده از فایل اطلاعات کامل</div>
      <p className="mt-2 text-xs font-bold leading-6 text-amber-800 dark:text-amber-100/80">
        این موارد هنوز در سیستم ثبت نشده‌اند. هر مورد را بررسی کنید و فقط اگر صحیح است «تأیید و ثبت» را بزنید. پس از اتمام این تب، سیستم خودکار به تب بعدی می‌رود.
      </p>
      <div className="mt-3 grid gap-3">
        {visibleItems.map((item) => (
          <div key={item.key} className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-white p-3 dark:border-amber-400/40 dark:bg-[#0b1626] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-black text-slate-500 dark:text-slate-400">{item.tabLabel}</div>
              <div className="mt-1 text-sm font-black text-slate-900 dark:text-white">{item.label}</div>
            </div>
            <button
              className="h-10 rounded-lg bg-amber-500 px-4 text-sm font-black text-amber-950 transition hover:bg-amber-400"
              onClick={() => onApprove(item)}
              type="button"
            >
              تأیید و ثبت
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminScreen({
  data,
  isDark,
  onBackHome,
  onDataChange,
  onOpenBugReport,
  onToggleTheme,
  tools,
}: AdminScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionFileInputRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState("");
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null);
  const [activeAdminTab, setActiveAdminTab] = useState("clients");
  const [adminSearch, setAdminSearch] = useState("");
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [pendingProjectFocus, setPendingProjectFocus] = useState<string | null>(null);
  const [activeProjectHighlight, setActiveProjectHighlight] = useState<string | null>(null);

  const workingData = pendingImport?.data ?? data;
  const [editingData, setEditingData] = useState(() => tools.clone(workingData));
  const hasUnsavedTabChanges = JSON.stringify(editingData) !== JSON.stringify(workingData);
  const baseApprovalItems = extractBaseApprovalItems(pendingImport?.review);

  const statusOptions = workingData.filters.filterGroups.find((item) => item.id === "status")?.options ?? [];
  const clientOptions = workingData.filters.filterGroups.find((item) => item.id === "client")?.options ?? [];
  const clientTypeOptions = workingData.filters.filterGroups.find((item) => item.id === "clientType")?.options ?? [];

  const summaryCards = [
    { label: "پروژه‌ها", value: workingData.projects.length },
    { label: "وضعیت‌ها", value: statusOptions.length },
    { label: "کارفرماها", value: clientOptions.length },
    { label: "نوع کارفرما", value: clientTypeOptions.length },
    { label: "مدیران پروژه", value: workingData.filters.projectManagers.length },
    { label: "کدهای مرکز هزینه", value: workingData.filters.costCenterCodes.length },
  ];

  const adminTabs = [
    { id: "bugReports", label: "گزارش‌های باگ" },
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

  useEffect(() => {
    const first = baseApprovalItems[0];
    if (first && activeAdminTab !== first.tab) setActiveAdminTab(first.tab);
  }, [baseApprovalItems, activeAdminTab]);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedTabChanges && !pendingImport) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedTabChanges, pendingImport]);

  useEffect(() => {
    if (activeAdminTab !== "projects" || !pendingProjectFocus) return;
    const timer = window.setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-project-focus-id="${pendingProjectFocus}"]`);
      if (row) {
        row.scrollIntoView({ behavior: "smooth", block: "center" });
        setActiveProjectHighlight(pendingProjectFocus);
        window.setTimeout(() => setActiveProjectHighlight((current) => (current === pendingProjectFocus ? null : current)), 1800);
        setPendingProjectFocus(null);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [activeAdminTab, pendingProjectFocus, editingData.projects]);

  function buildImportState(nextData: DashboardData): PendingImportState {
    const normalized = tools.normalizeAdminData(nextData);
    const review = tools.reviewAdminImport(data, normalized);
    return { data: normalized, review };
  }

  function applyPreviewEdit(nextEditedData: DashboardData) {
    if (!pendingImport) {
      setEditingData(nextEditedData);
      return;
    }
    const nextImport = buildImportState(nextEditedData);
    setEditingData(nextImport.data);
    setPendingImport(nextImport);
    if (nextImport.review.errors.length) {
      setMessage("پیش‌نمایش با اصلاحات جدید دوباره کنترل شد و هنوز خطاهای لازم‌الاصلاح وجود دارد.");
      return;
    }
    if (nextImport.review.warnings.length) {
      setMessage("پیش‌نمایش با اصلاحات جدید دوباره کنترل شد و فقط هشدار باقی مانده است.");
      return;
    }
    setMessage("اطلاعات پایه تأیید شد. لطفاً فایل اطلاعات کامل را دوباره import کنید.");
  }

  function previewData(nextData: DashboardData, successMessage: string) {
    const nextImport = buildImportState(nextData);
    setPendingImport(nextImport);
    const firstBase = extractBaseApprovalItems(nextImport.review)[0];
    if (firstBase) setActiveAdminTab(firstBase.tab);
    if (nextImport.review.errors.length) {
      setMessage("فایل اکسل خوانده شد. ابتدا موارد زردرنگ تب‌های پایین را به ترتیب تأیید و ثبت کنید؛ سپس فایل اطلاعات کامل را دوباره import کنید.");
      return;
    }
    if (nextImport.review.warnings.length) {
      setMessage("فایل اکسل خوانده شد و فقط هشدار دارد. لطفاً هشدارها و تغییرات را بررسی کنید و سپس ثبت نهایی را انجام دهید.");
      return;
    }
    setMessage(nextImport.review.summary.length ? successMessage : "تغییری نسبت به اطلاعات فعلی پیدا نشد.");
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextData = await tools.importAdminExcel(file, data);
      previewData(nextData, "فایل اکسل خوانده شد. لطفاً گزارش تغییرات را بررسی کرده و در صورت تأیید، ثبت نهایی را انجام دهید.");
    } catch {
      setMessage("فایل اکسل با قالب اطلاعات پایه سازگار نیست. لطفاً ابتدا قالب خروجی را دریافت کرده و اطلاعات را مطابق ساختار همان شیت‌ها تکمیل کنید.");
    } finally {
      event.target.value = "";
    }
  }

  async function handleSectionImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextData = await tools.importSectionExcel(file, activeAdminTab, workingData);
      previewData(nextData, "فایل این بخش خوانده شد. لطفاً گزارش تغییرات را بررسی کرده و در صورت تأیید، ثبت نهایی را انجام دهید.");
    } catch {
      setMessage("فایل اکسل این بخش با قالب مورد انتظار سازگار نیست.");
    } finally {
      event.target.value = "";
    }
  }

  function updateProjectEditableField(sourceData: DashboardData, projectIndex: number, field: ImportProjectEditableField, value: string) {
    const next = tools.clone(sourceData);
    const project = next.projects[projectIndex];
    if (!project) return sourceData;
    if (field === "startDate") {
      project.dashboard.projectInfo[4][1] = value;
      return next;
    }
    if (field === "finishDate") {
      project.dashboard.projectInfo[3][1] = value;
      return next;
    }
    if (field === "progressPercent") {
      project.dashboard.progress.percent = value as any;
      return next;
    }
    if (field.startsWith("sCurve:")) {
      const [, datasetIndexText, pointIndexText] = field.split(":");
      const dataset = project.dashboard.sCurveChart.datasets[Number(datasetIndexText)];
      const pointIndex = Number(pointIndexText);
      if (dataset && Number.isInteger(pointIndex)) dataset.data[pointIndex] = value as any;
      return next;
    }
    (project as any)[field] = value;
    if (field === "id") project.dashboard.projectInfo[1][1] = value;
    if (field === "client") {
      const clientTypeMap = importReferences(next).clientTypeMap ?? {};
      project.clientType = clientTypeMap[value] ?? "";
      project.dashboard.projectInfo[0][1] = value;
    }
    if (field === "manager") project.dashboard.projectInfo[2][1] = value;
    if (field === "status") project.dashboard.projectStatus = value;
    return next;
  }

  function updateReferenceValue(sourceData: DashboardData, section: string, value: string, nextValue: string) {
    const next = tools.clone(sourceData);
    const references = importReferences(next);
    (next as any).__importReferenceOptions = references;
    if (section === "clients") {
      references.clients = replaceValue(references.clients, value, nextValue);
      setFilterOptions(next, "client", references.clients);
      const currentType = references.clientTypeMap[value] ?? "";
      delete references.clientTypeMap[value];
      if (nextValue) references.clientTypeMap[nextValue] = currentType;
      next.filters.clientTypesByClient = references.clientTypeMap;
      next.projects.forEach((project) => {
        if (project.client !== value) return;
        project.client = nextValue;
        project.dashboard.projectInfo[0][1] = nextValue;
      });
    }
    if (section === "clientTypes") {
      references.clientTypes = replaceValue(references.clientTypes, value, nextValue);
      setFilterOptions(next, "clientType", references.clientTypes);
      Object.keys(references.clientTypeMap).forEach((client) => {
        if (references.clientTypeMap[client] === value) references.clientTypeMap[client] = nextValue;
      });
      next.filters.clientTypesByClient = references.clientTypeMap;
      next.projects.forEach((project) => {
        if (project.clientType === value) project.clientType = nextValue;
      });
    }
    if (section === "statuses") {
      references.statuses = replaceValue(references.statuses, value, nextValue);
      setFilterOptions(next, "status", references.statuses);
      next.projects.forEach((project) => {
        if (project.status !== value) return;
        project.status = nextValue;
        project.dashboard.projectStatus = nextValue;
      });
    }
    if (section === "managers") {
      references.managers = replaceValue(references.managers, value, nextValue);
      next.filters.projectManagers = references.managers;
      next.projects.forEach((project) => {
        if (project.manager !== value) return;
        project.manager = nextValue;
        project.dashboard.projectInfo[2][1] = nextValue;
      });
    }
    if (section === "costCenters") {
      references.costCenters = replaceValue(references.costCenters, value, nextValue);
      next.filters.costCenterCodes = references.costCenters;
      next.projects.forEach((project) => {
        if (project.costCenterCode === value) project.costCenterCode = nextValue;
      });
    }
    return next;
  }

  function updateClientTypeForClient(sourceData: DashboardData, client: string, clientType: string) {
    const next = tools.clone(sourceData);
    const references = importReferences(next);
    (next as any).__importReferenceOptions = references;
    references.clientTypeMap[client] = clientType;
    references.clientTypes = uniqueValues([...references.clientTypes, clientType]);
    if (!references.clients.includes(client)) references.clients = uniqueValues([...references.clients, client]);
    next.filters.clientTypesByClient = references.clientTypeMap;
    setFilterOptions(next, "client", references.clients);
    setFilterOptions(next, "clientType", references.clientTypes);
    next.projects.forEach((project) => {
      if (project.client === client) project.clientType = clientType;
    });
    return next;
  }

  function approveBaseItem(item: BaseApprovalItem) {
    const baseNext = tools.clone(data);
    addBaseItemToData(baseNext, editingData, item);
    onDataChange(tools.normalizeAdminData(baseNext));

    const previewNext = tools.clone(editingData);
    addBaseItemToData(previewNext, editingData, item);
    const nextImport = buildImportState(previewNext);
    setEditingData(nextImport.data);
    setPendingImport(nextImport);

    const nextItems = extractBaseApprovalItems(nextImport.review);
    const nextItem = nextItems[0];
    if (nextItem) {
      setActiveAdminTab(nextItem.tab);
      setMessage(`مورد «${item.label}» تأیید شد. مورد بعدی را در تب «${nextItem.tabLabel}» بررسی کنید.`);
    } else {
      setMessage("همه اطلاعات پایه تأیید و ثبت شد. لطفاً فایل اطلاعات کامل را دوباره import کنید.");
    }
  }

  function updatePreviewProjectField(projectIndex: number, field: ImportProjectEditableField, value: string) {
    applyPreviewEdit(updateProjectEditableField(editingData, projectIndex, field, value));
  }
  function updatePreviewReferenceValue(section: string, value: string, nextValue: string) {
    applyPreviewEdit(updateReferenceValue(editingData, section, value, nextValue));
  }
  function updatePreviewClientTypeForClient(client: string, clientType: string) {
    applyPreviewEdit(updateClientTypeForClient(editingData, client, clientType));
  }

  function applyEditingDataToPendingImport() {
    const nextImport = buildImportState(editingData);
    setPendingImport(nextImport);
    setMessage(nextImport.review.errors.length ? "اصلاحات روی پیش‌نمایش اعمال شد، اما هنوز خطاهای لازم‌الاصلاح وجود دارد." : "اصلاحات روی پیش‌نمایش اعمال شد. اکنون می‌توانید ثبت نهایی را انجام دهید.");
  }

  function confirmPendingImport() {
    if (!pendingImport) return;
    if (pendingImport.review.errors.length) {
      setMessage("تا زمانی که خطاهای فایل رفع نشوند، ثبت نهایی انجام نمی‌شود.");
      return;
    }
    onDataChange(tools.normalizeAdminData(pendingImport.data));
    setPendingImport(null);
    setMessage("تغییرات تایید و در داده‌های سیستم ذخیره شد.");
  }

  function saveCurrentTab() {
    if (pendingImport) {
      applyEditingDataToPendingImport();
      return;
    }
    onDataChange(tools.normalizeAdminData(editingData));
    setMessage("اطلاعات این تب ثبت شد.");
  }

  function cancelCurrentTabChanges() {
    setEditingData(tools.clone(workingData));
    setMessage("");
  }

  function cancelPendingImport() {
    setPendingImport(null);
    setMessage("پیش‌نمایش فایل کنار گذاشته شد و چیزی در سیستم ذخیره نشد.");
  }

  function openConfirm(config: ConfirmState) {
    setConfirmState(config);
  }

  function handleAdminTabChange(nextTab: string) {
    if (baseApprovalItems.length) {
      const target = baseApprovalItems[0].tab;
      setActiveAdminTab(target);
      setMessage("برای تکمیل import کامل، ابتدا موارد زردرنگ را به ترتیب تأیید کنید.");
      return;
    }
    if (nextTab === activeAdminTab) return;
    if (!hasUnsavedTabChanges) {
      setActiveAdminTab(nextTab);
      return;
    }
    openConfirm({
      confirmLabel: "تغییر تب",
      description: "در صورت تغییر تب، اصلاحات ذخیره‌نشده این بخش از بین می‌رود و تب جدید با آخرین اطلاعات پیش‌نمایش یا داده ثبت‌شده نمایش داده می‌شود.",
      isDanger: true,
      onConfirm: () => {
        cancelCurrentTabChanges();
        setActiveAdminTab(nextTab);
      },
      title: "آیا از تغییر تب اطمینان دارید؟",
    });
  }

  function handleBackHome() {
    if (!hasUnsavedTabChanges && !pendingImport) {
      onBackHome();
      return;
    }
    openConfirm({
      confirmLabel: "خروج از صفحه",
      description: pendingImport ? "در صورت خروج از این صفحه، پیش‌نمایش تغییرات فایل کنار گذاشته می‌شود و موردی ثبت نخواهد شد." : "در صورت خروج از این صفحه، تغییرات ذخیره‌نشده این بخش از بین می‌رود و صفحه اصلی نمایش داده می‌شود.",
      isDanger: true,
      onConfirm: onBackHome,
      title: "آیا از خروج از صفحه اطمینان دارید؟",
    });
  }

  function handleConnectedProjectClick(project: { id: string; name: string }) {
    const openProject = () => {
      setAdminSearch(project.name);
      setPendingProjectFocus(project.id);
      setActiveAdminTab("projects");
    };
    if (activeAdminTab === "projects" || !hasUnsavedTabChanges) {
      openProject();
      return;
    }
    openConfirm({
      confirmLabel: "رفتن به پروژه",
      description: "در صورت مراجعه به تب پروژه‌ها، تغییرات ذخیره‌نشده این تب از بین می‌رود و پروژه انتخاب‌شده نمایش داده می‌شود.",
      isDanger: true,
      onConfirm: () => {
        cancelCurrentTabChanges();
        openProject();
      },
      title: "رفتن به پروژه مرتبط انجام شود؟",
    });
  }

  return (
    <main className="min-h-screen bg-slate-100 transition-colors dark:bg-[#07111f]">
      <Header isDark={isDark} onToggleTheme={onToggleTheme} />
      <section className="mx-auto grid w-full max-w-[1200px] gap-4 p-3 sm:p-4 lg:p-6">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/25">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><SettingsIcon className="h-6 w-6" /></div>
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white">پنل ادمین اطلاعات پایه</h1>
                <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">در این بخش، اطلاعات ثابت سیستم شامل پروژه‌ها، وضعیت‌ها، کارفرماها، مدیران پروژه، کدهای مرکز هزینه و ردیف‌های پایه مالی به‌صورت یکپارچه از اکسل وارد می‌شود.</p>
              </div>
            </div>
            <button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800" onClick={handleBackHome} type="button">بازگشت به خانه</button>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button className="h-11 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400" onClick={() => tools.downloadAdminExcel(data)} type="button">خروجی کل اطلاعات</button>
            <button className="h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/15" onClick={() => fileInputRef.current?.click()} type="button">ورود اطلاعات کامل از اکسل</button>
            <input accept=".xlsx,.xls" className="hidden" onChange={handleImport} ref={fileInputRef} type="file" />
          </div>

          {message ? <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{message}</div> : null}

          {pendingImport ? (
            <AdminImportReviewPanel
              data={editingData}
              hasUnsavedFixes={hasUnsavedTabChanges}
              onApplyFixes={applyEditingDataToPendingImport}
              onCancel={() => openConfirm({ confirmLabel: "لغو بررسی فایل", description: "در صورت لغو این مرحله، پیش‌نمایش تغییرات فایل کنار گذاشته می‌شود و موردی ثبت نخواهد شد.", isDanger: true, onConfirm: cancelPendingImport, title: "آیا از لغو پیش‌نمایش فایل اطمینان دارید؟" })}
              onClientTypeForClientChange={updatePreviewClientTypeForClient}
              onConfirm={() => openConfirm({ confirmLabel: "تأیید و ثبت نهایی", description: "در صورت تأیید، داده‌های بررسی‌شده و بدون خطای مانع ثبت روی سیستم ذخیره می‌شود.", onConfirm: confirmPendingImport, title: "تغییرات فایل ثبت نهایی شود؟" })}
              onProjectFieldChange={updatePreviewProjectField}
              onReferenceValueChange={updatePreviewReferenceValue}
              originalData={data}
              review={pendingImport.review}
            />
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{summaryCards.map((card) => <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]" key={card.label}><div className="text-sm font-bold text-slate-500 dark:text-slate-400">{card.label}</div><div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{card.value}</div></div>)}</div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]">
          <div className="flex flex-wrap gap-2">
            <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => tools.downloadSectionExcel(workingData, activeAdminTab)} type="button">خروجی اکسل همین بخش</button>
            <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={() => sectionFileInputRef.current?.click()} type="button">ورود اکسل همین بخش</button>
            <button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!hasUnsavedTabChanges} onClick={() => openConfirm({ confirmLabel: pendingImport ? "اعمال اصلاحات" : "ذخیره این تب", description: pendingImport ? "اصلاحات دستی این تب فقط روی پیش‌نمایش فایل اعمال می‌شود و تا ثبت نهایی، داده‌های سیستم تغییر نمی‌کند." : "تغییرات این تب پس از تایید ذخیره می‌شود و بعد از رفرش هم باقی می‌ماند.", onConfirm: saveCurrentTab, title: pendingImport ? "اصلاحات روی پیش‌نمایش اعمال شود؟" : "تغییرات این تب ذخیره شود؟" })} type="button">{pendingImport ? "اعمال اصلاحات روی پیش‌نمایش" : "ذخیره این تب"}</button>
            <button className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300" disabled={!hasUnsavedTabChanges} onClick={() => openConfirm({ confirmLabel: "لغو تغییرات", description: "اگر لغو را تایید کنید، تمام تغییرات ذخیره‌نشده این تب از بین می‌رود و تب به آخرین نسخه پیش‌نمایش یا داده ثبت‌شده برمی‌گردد.", isDanger: true, onConfirm: cancelCurrentTabChanges, title: "آیا از لغو تغییرات این تب اطمینان دارید؟" })} type="button">لغو</button>
            <input accept=".xlsx,.xls" className="hidden" onChange={handleSectionImport} ref={sectionFileInputRef} type="file" />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">{adminTabs.map((tab) => <button className={`h-11 rounded-lg px-4 text-sm font-black transition ${activeAdminTab === tab.id ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} key={tab.id} onClick={() => handleAdminTabChange(tab.id)} type="button">{tab.label}</button>)}</div>

          <label className="mt-4 grid gap-1 text-right"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">جستجو در همین تب</span><input className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-500" onChange={(event) => setAdminSearch(event.target.value)} placeholder="نام پروژه، کارفرما، مدیر پروژه، کد یا هر متن دیگر..." value={adminSearch} /></label>

          <BaseApprovalWizard activeTab={activeAdminTab} items={baseApprovalItems} onApprove={approveBaseItem} />

          <ReportableSection area="admin" onOpenBugReport={onOpenBugReport} sectionId={`admin-${activeAdminTab}`} sectionTitle={`پنل ادمین - ${adminTabs.find((tab) => tab.id === activeAdminTab)?.label ?? activeAdminTab}`}>
            <div className="mt-4">
              {activeAdminTab === "bugReports" && <BugReportsAdminSection reports={editingData.bugReports ?? []} />}
              {activeAdminTab === "clientTypes" && <SimpleOptionsAdminSection data={editingData} label="نوع کارفرما" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="clientTypes" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "clientType")?.options ?? []} />}
              {activeAdminTab === "clients" && <ClientsAdminSection data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}
              {activeAdminTab === "statuses" && <SimpleOptionsAdminSection data={editingData} label="وضعیت کلان" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="statuses" tools={tools} values={editingData.filters.filterGroups.find((item) => item.id === "status")?.options ?? []} />}
              {activeAdminTab === "managers" && <SimpleOptionsAdminSection data={editingData} label="مدیر پروژه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="managers" tools={tools} values={editingData.filters.projectManagers} />}
              {activeAdminTab === "costCenters" && <SimpleOptionsAdminSection data={editingData} label="کد مرکز هزینه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="costCenters" tools={tools} values={editingData.filters.costCenterCodes} />}
              {activeAdminTab === "projects" && <ProjectsAdminSection activeProjectHighlight={activeProjectHighlight} data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}
            </div>
          </ReportableSection>
        </div>
      </section>
      <ConfirmModal cancelLabel={confirmState?.cancelLabel ?? "انصراف"} confirmLabel={confirmState?.confirmLabel ?? ""} description={confirmState?.description} isDanger={confirmState?.isDanger} isOpen={Boolean(confirmState)} onCancel={() => setConfirmState(null)} onConfirm={confirmState?.onConfirm ? () => { const action = confirmState.onConfirm; setConfirmState(null); action(); } : undefined} title={confirmState?.title ?? ""} />
    </main>
  );
}
