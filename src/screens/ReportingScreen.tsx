import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { sidebarItems } from "../data/dashboardData";
import {
  BudgetingProjectForm,
  FinancialProjectForm,
  ProgressProjectForm,
  ProjectGeneralForm,
} from "../features/reporting/ProjectSections";
import type { CalculatorState } from "../features/reporting/FinancialProjectForm";
import { ProjectCalendar } from "../features/reporting/ProjectCalendar";
import { ReportableSection } from "../components/feedback/ReportableSection";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { validateReportingProject } from "../services/formValidation";
import {
  clearStoredReportingDraft,
  getReportingPathForTab,
  getReportingTabFromPath,
  readStoredReportingDraft,
  writeStoredReportingDraft,
  type ReportingTab,
} from "../services/reportingDraftStorage";
import type { PendingBugReportDraft } from "../services/bugReportService";
import type {
  DashboardData,
  DelegationContext,
  ProjectRecord,
} from "../types/dashboard";

interface ReportingScreenProps {
  clone: <T>(value: T) => T;
  data: DashboardData;
  draftOwnerId: string;
  finalizedData: DashboardData;
  delegationContext?: DelegationContext;
  deriveProject: (project: ProjectRecord) => ProjectRecord;
  downloadTabExcel: (
    project: ProjectRecord,
    tab: "general" | "progress" | "financial",
  ) => void;
  getFilterOptions: (data: DashboardData, id: string) => string[];
  importTabExcel: (
    file: File,
    tab: "general" | "progress" | "financial",
    project: ProjectRecord,
  ) => Promise<ProjectRecord>;
  isDark: boolean;
  isAdmin: boolean;
  isSidebarCollapsed: boolean;
  onBackHome: () => void;
  onDiscardDraft: (projectId: string) => ProjectRecord | undefined;
  onFinalSubmit: (
    project: ProjectRecord,
    comment?: string,
    mode?: "approval" | "direct",
  ) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onSaveProject: (project: ProjectRecord) => ProjectRecord;
  onSidebarToggle: () => void;
  onTemporaryPreview: (project: ProjectRecord) => void;
  onTemporarySave: (project: ProjectRecord) => ProjectRecord;
  onToggleTheme: () => void;
  pendingDraft: ProjectRecord | null;
  selectedProjectId?: string;
  tabNames: Record<ReportingTab, string>;
}

interface ConfirmState {
  cancelLabel?: string;
  confirmLabel: string;
  dangerTone?: "default" | "soft";
  description: string;
  isDanger?: boolean;
  onConfirm?: () => void;
  onSecondary?: () => void;
  secondaryLabel?: string;
  showSubmitComment?: boolean;
  title: string;
}

export default function ReportingScreen({
  clone,
  data,
  draftOwnerId,
  finalizedData,
  delegationContext,
  deriveProject,
  downloadTabExcel,
  getFilterOptions,
  importTabExcel,
  isDark,
  isAdmin,
  isSidebarCollapsed,
  onBackHome,
  onDiscardDraft,
  onFinalSubmit,
  onOpenBugReport,
  onSaveProject,
  onSidebarToggle,
  onTemporaryPreview,
  onTemporarySave,
  onToggleTheme,
  pendingDraft,
  selectedProjectId,
  tabNames,
}: ReportingScreenProps) {
  const restoredDraft = useMemo(() => {
    const stored = readStoredReportingDraft(draftOwnerId);
    if (!stored) return null;
    return data.projects.some((project) => project.id === stored.project.id)
      ? stored
      : null;
  }, [data.projects, draftOwnerId]);
  const initialProject =
    restoredDraft?.project ??
    data.projects.find((project) => project.id === selectedProjectId) ??
    data.projects[0];
  const projectMenuKey =
    sidebarItems[0]?.id ?? sidebarItems[0]?.label ?? "projects";

  const [activeMenu, setActiveMenu] = useState(
    restoredDraft?.activeMenu ?? projectMenuKey,
  );
  const [projectTab, setProjectTab] = useState<ReportingTab>(
    getReportingTabFromPath(),
  );
  const [draft, setDraft] = useState(() => clone(initialProject));
  const [message, setMessage] = useState(
    restoredDraft
      ? "نسخه ذخیره‌نشده قبلی بازیابی شد. پس از بررسی، تغییرات را ثبت موقت یا نهایی کنید."
      : "",
  );
  const [isGeneralEditing, setIsGeneralEditing] = useState(
    restoredDraft?.isGeneralEditing ?? false,
  );
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [submitterComment, setSubmitterComment] = useState("");
  const submitterCommentRef = useRef("");
  const [calculatorStates, setCalculatorStates] = useState<{
    budgeting: CalculatorState | null;
    financial: CalculatorState | null;
    projectId: string;
  }>({ budgeting: null, financial: null, projectId: initialProject.id });
  const activeCalculatorStates =
    calculatorStates.projectId === draft.id
      ? calculatorStates
      : { budgeting: null, financial: null, projectId: draft.id };
  const updateCalculatorState = (
    tab: "budgeting" | "financial",
    state: CalculatorState,
  ) =>
    setCalculatorStates((current) =>
      current.projectId === draft.id
        ? { ...current, [tab]: state }
        : {
            budgeting: null,
            financial: null,
            projectId: draft.id,
            [tab]: state,
          },
    );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastAppliedSelectedProjectIdRef = useRef(selectedProjectId);
  const calculatedDraft = useMemo(
    () => deriveProject(draft),
    [deriveProject, draft],
  );
  const reportingValidation = useMemo(
    () => validateReportingProject(draft),
    [draft],
  );
  const savedProjectForDraft =
    data.projects.find((project) => project.id === draft.id) ??
    data.projects[0];
  const hasUnsavedChanges =
    JSON.stringify(draft) !== JSON.stringify(clone(savedProjectForDraft));

  const projectMenus = [
    { id: "general" as const, title: tabNames.general },
    { id: "progress" as const, title: tabNames.progress },
    { id: "financial" as const, title: tabNames.financial },
    { id: "budgeting" as const, title: tabNames.budgeting },
    { id: "calendar" as const, title: tabNames.calendar },
  ];

  useEffect(() => {
    if (!restoredDraft) return;
    lastAppliedSelectedProjectIdRef.current = restoredDraft.project.id;
    if (
      window.location.pathname.includes("/reporting/financial") ||
      window.location.pathname.includes("/reporting/progress") ||
      window.location.pathname.includes("/reporting/budgeting") ||
      window.location.pathname.includes("/reporting/calendar")
    )
      return;
    if (
      window.location.pathname !==
      getReportingPathForTab(restoredDraft.projectTab)
    ) {
      window.history.replaceState(
        {},
        "",
        getReportingPathForTab(restoredDraft.projectTab),
      );
    }
  }, [restoredDraft]);

  useEffect(() => {
    function syncTabFromPath() {
      if (!window.location.pathname.startsWith("/reporting")) return;
      const nextTab = getReportingTabFromPath();
      setProjectTab((current) => (current === nextTab ? current : nextTab));
    }
    syncTabFromPath();
    window.addEventListener("popstate", syncTabFromPath);
    return () => window.removeEventListener("popstate", syncTabFromPath);
  }, []);

  useEffect(() => {
    if (!window.location.pathname.startsWith("/reporting")) return;
    if (restoredDraft) return;
    const targetProjectId = sessionStorage.getItem("bugReportTargetProjectId");
    const targetProjectName = sessionStorage.getItem(
      "bugReportTargetProjectName",
    );
    const targetProject = data.projects.find(
      (project) =>
        project.id === targetProjectId || project.name === targetProjectName,
    );
    if (!targetProject || targetProject.id === draft.id) return;
    setDraft(clone(targetProject));
    setMessage("");
    setIsGeneralEditing(false);
  }, []);

  useEffect(() => {
    if (
      !selectedProjectId ||
      selectedProjectId === lastAppliedSelectedProjectIdRef.current
    )
      return;
    lastAppliedSelectedProjectIdRef.current = selectedProjectId;
    if (selectedProjectId === draft.id) return;
    const selectedProject = data.projects.find(
      (project) => project.id === selectedProjectId,
    );
    if (!selectedProject) return;
    setDraft(clone(selectedProject));
    setMessage("");
    setIsGeneralEditing(false);
  }, [clone, data.projects, draft.id, selectedProjectId]);

  useEffect(() => {
    if (!data.projects.length) return;
    if (data.projects.some((project) => project.id === draft.id)) return;
    const fallbackProject = data.projects[0];
    lastAppliedSelectedProjectIdRef.current = fallbackProject.id;
    setDraft(clone(fallbackProject));
    setMessage("");
    setIsGeneralEditing(false);
  }, [clone, data.projects, draft.id]);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedChanges) return;
      writeStoredReportingDraft(draftOwnerId, {
        activeMenu,
        isGeneralEditing,
        project: calculatedDraft,
        projectTab,
      });
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [
    activeMenu,
    calculatedDraft,
    hasUnsavedChanges,
    isGeneralEditing,
    projectTab,
  ]);

  useEffect(() => {
    if (!hasUnsavedChanges) {
      clearStoredReportingDraft(draftOwnerId, draft.id);
      return;
    }

    writeStoredReportingDraft(draftOwnerId, {
      activeMenu,
      isGeneralEditing,
      project: calculatedDraft,
      projectTab,
    });
  }, [
    activeMenu,
    calculatedDraft,
    hasUnsavedChanges,
    isGeneralEditing,
    projectTab,
  ]);

  function updateProjectTab(nextTab: ReportingTab) {
    setProjectTab(nextTab);
    const nextPath = getReportingPathForTab(nextTab);
    if (window.location.pathname !== nextPath) {
      window.history.replaceState({}, "", nextPath);
    }
  }

  function patchDraft(updater: (project: ProjectRecord) => void) {
    setDraft((current) => {
      const next = clone(current);
      updater(next);
      return next;
    });
  }

  function resetDraftToSavedProject(discardTemporary = false) {
    const savedProject =
      discardTemporary && pendingDraft?.id === draft.id
        ? onDiscardDraft(draft.id)
        : (data.projects.find((project) => project.id === draft.id) ??
          data.projects[0]);
    if (!savedProject) return;
    clearStoredReportingDraft(draftOwnerId, draft.id);
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("");
  }

  function openConfirm(config: ConfirmState) {
    setConfirmState(config);
  }

  function openAccessDeniedModal(
    message = "شما مجاز به انجام این تغییر نیستید.",
  ) {
    setConfirmState({
      cancelLabel: "متوجه شدم",
      confirmLabel: "",
      description: message,
      isDanger: true,
      title: "عدم دسترسی",
    });
  }

  function selectProject(projectId: string) {
    const nextProject = clone(
      data.projects.find((project) => project.id === projectId) ??
        data.projects[0],
    );
    clearStoredReportingDraft(draftOwnerId, draft.id);
    setDraft(nextProject);
    setMessage("");
    setIsGeneralEditing(false);
  }

  function handleProjectChange(projectId: string) {
    if (projectId === draft.id) return;

    if (!hasUnsavedChanges) {
      selectProject(projectId);
      return;
    }

    openConfirm({
      confirmLabel: "تغییر پروژه",
      description:
        "در صورت تغییر پروژه، تغییرات ذخیره‌نشده پروژه فعلی حذف می‌شود و اطلاعات پروژه جدید نمایش داده می‌شود.",
      isDanger: true,
      onConfirm: () => selectProject(projectId),
      title: "آیا از تغییر پروژه اطمینان دارید؟",
    });
  }

  function handleProjectTabChange(nextTab: ReportingTab) {
    if (nextTab === projectTab) return;

    if (projectTab === "calendar") {
      updateProjectTab(nextTab);
      return;
    }

    if (!hasUnsavedChanges) {
      updateProjectTab(nextTab);
      return;
    }

    openConfirm({
      cancelLabel: "انصراف",
      confirmLabel: "تغییر تب بدون ذخیره",
      dangerTone: "soft",
      description:
        "در صورت تغییر تب، تغییرات ذخیره‌نشده این پروژه حذف می‌شود و تب جدید با آخرین اطلاعات ثبت‌شده نمایش داده می‌شود.",
      isDanger: true,
      onConfirm: () => {
        resetDraftToSavedProject();
        updateProjectTab(nextTab);
      },
      onSecondary: () => saveTemporaryInReporting(nextTab),
      secondaryLabel: "ذخیره موقت",
      title: "آیا از تغییر تب اطمینان دارید؟",
    });
  }

  function handleBackHome() {
    if (!hasUnsavedChanges) {
      onBackHome();
      return;
    }

    openConfirm({
      confirmLabel: "خروج از صفحه",
      description:
        "در صورت خروج از این صفحه، تغییرات ذخیره‌نشده حذف می‌شود و صفحه اصلی نمایش داده می‌شود.",
      isDanger: true,
      onConfirm: () => {
        clearStoredReportingDraft(draftOwnerId, draft.id);
        onBackHome();
      },
      title: "آیا از خروج از صفحه اطمینان دارید؟",
    });
  }

  function ensureValidBeforeSubmit() {
    if (reportingValidation.isValid) return true;

    setMessage(
      "برخی فیلدها هنوز دارای خطا هستند. لطفاً پیام قرمز کنار هر فیلد را بررسی و مورد مربوطه را اصلاح کنید.",
    );
    return false;
  }

  function saveGeneralInfo() {
    if (!ensureValidBeforeSubmit()) return;

    try {
      const savedProject = onSaveProject(deriveProject(draft));
      clearStoredReportingDraft(draftOwnerId, draft.id);
      setDraft(clone(savedProject));
      setIsGeneralEditing(false);
      setMessage("اطلاعات کلی پروژه ذخیره شد.");
    } catch (error) {
      openAccessDeniedModal(
        error instanceof Error
          ? error.message
          : "شما مجاز به انجام این تغییر نیستید.",
      );
    }
  }
  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
    const excelTab = projectTab === "budgeting" ? "financial" : projectTab === "calendar" ? "financial" : projectTab;
      const imported = await importTabExcel(file, excelTab, draft);
      setDraft(imported);
      setMessage(`اطلاعات تب ${tabNames[projectTab]} از اکسل وارد شد.`);
    } catch {
      setMessage("فایل اکسل با قالب این تب سازگار نیست.");
    } finally {
      event.target.value = "";
    }
  }

  function submitTemporaryPreview() {
    try {
      clearStoredReportingDraft(draftOwnerId, draft.id);
      onTemporaryPreview(calculatedDraft);
    } catch (error) {
      openAccessDeniedModal(
        error instanceof Error
          ? error.message
          : "شما مجاز به انجام این تغییر نیستید.",
      );
    }
  }

  function saveTemporaryInReporting(nextTab?: ReportingTab) {
    if (!ensureValidBeforeSubmit()) return;
    try {
      const savedDraft = onTemporarySave(calculatedDraft);
      clearStoredReportingDraft(draftOwnerId, draft.id);
      setDraft(clone(savedDraft));
      setMessage(
        "نسخه موقت ذخیره شد. می‌توانید ویرایش را در تب‌های دیگر ادامه دهید.",
      );
      if (nextTab) updateProjectTab(nextTab);
    } catch (error) {
      openAccessDeniedModal(
        error instanceof Error
          ? error.message
          : "شما مجاز به انجام این تغییر نیستید.",
      );
    }
  }

  function submitFinalProject(mode: "approval" | "direct" = "approval") {
    try {
      onFinalSubmit(calculatedDraft, submitterCommentRef.current, mode);
      clearStoredReportingDraft(draftOwnerId, draft.id);
      const finalizedProject =
        mode === "direct"
          ? calculatedDraft
          : finalizedData.projects.find((project) => project.id === draft.id);
      if (finalizedProject) setDraft(clone(finalizedProject));
      if (mode === "direct") setIsGeneralEditing(false);
      setSubmitterComment("");
      submitterCommentRef.current = "";
      setMessage(
        mode === "direct"
          ? "تغییرات مستقیماً توسط ادمین منتشر شد."
          : "درخواست تایید با موفقیت ارسال شد.",
      );
    } catch (error) {
      openAccessDeniedModal(
        error instanceof Error
          ? error.message
          : "شما مجاز به انجام این تغییر نیستید.",
      );
    }
  }

  return (
    <>
      <Sidebar
        activeKey={activeMenu}
        delegationContext={delegationContext}
        isCollapsed={isSidebarCollapsed}
        onSelect={(key) => setActiveMenu(key)}
        onToggle={onSidebarToggle}
        showBrandIcon={false}
        showBrandTitle={false}
      />
      <main className="min-h-screen pb-28 transition-[margin] duration-300 md:mr-[var(--dashboard-sidebar-width,4rem)] md:pb-0">
        <Header
          delegationContext={delegationContext}
          isDark={isDark}
          onToggleTheme={onToggleTheme}
        />
        <section className="grid w-full gap-4 p-3 sm:p-4 lg:p-6">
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
                    <ReportableSection
                      area="reporting"
                      buttonPlacement="inline"
                      className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
                      onOpenBugReport={onOpenBugReport}
                      projectId={draft.id}
                      projectName={draft.name}
                      sectionId="reporting-toolbar"
                      sectionTitle={`پنل گزارش‌دهی - ${tabNames[projectTab]}`}
                    >
                      <ProjectSelect
                        onChange={handleProjectChange}
                        projects={data.projects}
                        sourceByProjectId={delegationContext?.sourceByProjectId}
                        value={draft.id}
                      />
                    </ReportableSection>
                    <button
                      className="h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800"
                      onClick={
                        pendingDraft?.id === draft.id
                          ? () =>
                              openConfirm({
                                confirmLabel: "لغو",
                                description:
                                  "با لغو، نسخه موقت حذف می‌شود و آخرین اطلاعات نهایی پروژه بازگردانده خواهد شد.",
                                isDanger: true,
                                onConfirm: () => resetDraftToSavedProject(true),
                                title: "نسخه موقت لغو شود؟",
                              })
                          : handleBackHome
                      }
                      type="button"
                    >
                      {pendingDraft?.id === draft.id ? "لغو" : "بازگشت به خانه"}
                    </button>
                  </div>
                </div>

                {pendingDraft?.id === draft.id && (
                  <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
                    این داشبورد با ثبت موقت نمایش داده شده است. اگر نتیجه درست
                    است تایید نهایی کن.
                  </div>
                )}

                <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-wrap gap-2">
                    {projectMenus.map((item) => (
                      <button
                        className={`h-10 rounded-lg px-4 text-xs font-black transition ${
                          projectTab === item.id
                            ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950"
                            : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        }`}
                        key={item.id}
                        onClick={() => handleProjectTabChange(item.id)}
                        type="button"
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                  {projectTab !== "general" && projectTab !== "calendar" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                        onClick={() =>
                          downloadTabExcel(
                            calculatedDraft,
                            projectTab === "budgeting"
                              ? "financial"
                              : projectTab,
                          )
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
                  <div
                    className={`mb-3 rounded-lg px-3 py-2 text-xs font-bold ${
                      reportingValidation.isValid || !message.includes("خطا")
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                    }`}
                  >
                    {message}
                  </div>
                )}

                {projectTab === "general" && (
                  <ReportableSection
                    area="reporting"
                    hideReportButton
                    onOpenBugReport={onOpenBugReport}
                    projectId={draft.id}
                    projectName={draft.name}
                    sectionId="reporting-general"
                    sectionTitle="اطلاعات کلی پروژه"
                  >
                    <ProjectGeneralForm
                      clientOptions={getFilterOptions(data, "client")}
                      clientTypeMap={data.filters.clientTypesByClient ?? {}}
                      contractFinancialType={
                        draft.contractFinancialType ?? "ریالی"
                      }
                      currencyType={draft.currencyType ?? ""}
                      draft={draft}
                      finalizedProject={
                        pendingDraft?.id === draft.id
                          ? (finalizedData.projects.find(
                              (project) => project.id === draft.id,
                            ) ?? draft)
                          : draft
                      }
                      errors={reportingValidation.general}
                      isEditing={isGeneralEditing}
                      onCancel={() =>
                        openConfirm({
                          confirmLabel: "لغو تغییرات",
                          description:
                            "در صورت تأیید لغو، تغییرات ذخیره‌نشده این بخش از بین می‌رود و اطلاعات به آخرین نسخه ثبت‌شده بازگردانده می‌شود.",
                          isDanger: true,
                          onConfirm: () => resetDraftToSavedProject(true),
                          title: "لغو و بازگشت به اطلاعات ثبت‌شده؟",
                        })
                      }
                      onEdit={() => setIsGeneralEditing(true)}
                      onSave={() => {
                        if (!ensureValidBeforeSubmit()) return;
                        openConfirm({
                          confirmLabel: "ثبت اطلاعات",
                          description:
                            "اطلاعات کلی پروژه پس از تأیید ذخیره می‌شود و در ادامه از همین بخش قابل مشاهده خواهد بود.",
                          onConfirm: saveGeneralInfo,
                          title: "اطلاعات کلی پروژه ذخیره شود؟",
                        });
                      }}
                      patchDraft={patchDraft}
                      statusOptions={getFilterOptions(data, "status")}
                    />
                  </ReportableSection>
                )}

                {projectTab === "progress" && (
                  <ReportableSection
                    area="reporting"
                    hideReportButton
                    onOpenBugReport={onOpenBugReport}
                    projectId={draft.id}
                    projectName={draft.name}
                    sectionId="reporting-progress"
                    sectionTitle="اطلاعات پیشرفتی پروژه"
                  >
                    <ProgressProjectForm
                      calculatedDraft={calculatedDraft}
                      draft={draft}
                      finalizedProject={
                        pendingDraft?.id === draft.id
                          ? (finalizedData.projects.find(
                              (project) => project.id === draft.id,
                            ) ?? draft)
                          : draft
                      }
                      patchDraft={patchDraft}
                      validation={reportingValidation.progress}
                    />
                  </ReportableSection>
                )}

                {projectTab === "financial" && (
                  <ReportableSection
                    area="reporting"
                    hideReportButton
                    onOpenBugReport={onOpenBugReport}
                    projectId={draft.id}
                    projectName={draft.name}
                    sectionId="reporting-financial"
                    sectionTitle="اطلاعات مالی پروژه"
                  >
                    <FinancialProjectForm
                      calculatorState={activeCalculatorStates.financial}
                      draft={draft}
                      finalizedProject={
                        pendingDraft?.id === draft.id
                          ? (finalizedData.projects.find(
                              (project) => project.id === draft.id,
                            ) ?? draft)
                          : draft
                      }
                      onCalculatorStateChange={(state) =>
                        updateCalculatorState("financial", state)
                      }
                      patchDraft={patchDraft}
                      validation={reportingValidation.financial}
                    />
                  </ReportableSection>
                )}

                {projectTab === "budgeting" && (
                  <ReportableSection
                    area="reporting"
                    hideReportButton
                    onOpenBugReport={onOpenBugReport}
                    projectId={draft.id}
                    projectName={draft.name}
                    sectionId="reporting-budgeting"
                    sectionTitle="بودجه‌بندی"
                  >
                    <BudgetingProjectForm
                      calculatorState={activeCalculatorStates.budgeting}
                      draft={draft}
                      engineeringHourlyRates={data.engineeringHourlyRates ?? {}}
                      finalizedProject={
                        pendingDraft?.id === draft.id
                          ? (finalizedData.projects.find(
                              (project) => project.id === draft.id,
                            ) ?? draft)
                          : draft
                      }
                      onCalculatorStateChange={(state) =>
                        updateCalculatorState("budgeting", state)
                      }
                      patchDraft={patchDraft}
                      validation={reportingValidation.financial}
                    />
                  </ReportableSection>
                )}

                {projectTab === "calendar" && (
                  <ReportableSection
                    area="reporting"
                    hideReportButton
                    onOpenBugReport={onOpenBugReport}
                    projectId={draft.id}
                    projectName={draft.name}
                    sectionId="reporting-calendar"
                    sectionTitle="تقویم پروژه"
                  >
                    <ProjectCalendar ownerId={draftOwnerId} projectId={draft.id} projectName={draft.name} recipientUserIds={draft.managerUserId ? Array.from(new Set([draft.managerUserId, ...(data.accessControl?.users ?? []).filter((user) => user.delegateForUserIds?.includes(draft.managerUserId!)).map((user) => user.id)])) : [draftOwnerId]} />
                  </ReportableSection>
                )}

                {projectTab !== "general" && projectTab !== "calendar" && (
                  <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
                    <button
                      className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
                      onClick={() =>
                        openConfirm({
                          confirmLabel: "لغو تغییرات",
                          description:
                            "در صورت لغو این فرم، تمام تغییرات ذخیره‌نشده تب فعلی حذف می‌شود و اطلاعات به آخرین نسخه ثبت‌شده بازگردانده می‌شود.",
                          isDanger: true,
                          onConfirm: () => resetDraftToSavedProject(true),
                          title: "آیا از لغو تغییرات این تب اطمینان دارید؟",
                        })
                      }
                      type="button"
                    >
                      لغو
                    </button>
                    <button
                      className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      onClick={() => {
                        if (!ensureValidBeforeSubmit()) return;
                        openConfirm({
                          confirmLabel: "ثبت موقت و نمایش داشبورد",
                          description:
                            "اطلاعات این تب به‌صورت موقت ذخیره می‌شود و نتیجه آن بلافاصله در داشبورد نمایش داده خواهد شد.",
                          onConfirm: submitTemporaryPreview,
                          title: "ثبت موقت انجام شود؟",
                        });
                      }}
                      type="button"
                    >
                      ثبت موقت و نمایش داشبورد
                    </button>
                    <button
                      className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950"
                      onClick={() => {
                        if (!ensureValidBeforeSubmit()) return;
                        setSubmitterComment("");
                        submitterCommentRef.current = "";
                        openConfirm({
                          confirmLabel: isAdmin
                            ? "ارسال جهت تایید"
                            : "ارسال برای تایید",
                          description: isAdmin
                            ? "تغییرات را مستقیماً منتشر کنید یا برای تایید به تاییدکننده پروژه بفرستید."
                            : "اطلاعات پیشنهادی برای بررسی به تاییدکننده بعدی ارسال می‌شود.",
                          onConfirm: () => submitFinalProject("approval"),
                          onSecondary: isAdmin
                            ? () => submitFinalProject("direct")
                            : undefined,
                          secondaryLabel: isAdmin
                            ? "بدون طی روال تایید منتشر کن"
                            : undefined,
                          showSubmitComment: true,
                          title: "ارسال برای تایید",
                        });
                      }}
                      type="button"
                    >
                      ارسال برای تایید
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </section>
      </main>
      <ConfirmModal
        cancelLabel={confirmState?.cancelLabel ?? "انصراف"}
        confirmLabel={confirmState?.confirmLabel ?? ""}
        description={confirmState?.description}
        dangerTone={confirmState?.dangerTone}
        isDanger={confirmState?.isDanger}
        isOpen={Boolean(confirmState)}
        onCancel={() => setConfirmState(null)}
        onConfirm={
          confirmState?.onConfirm
            ? () => {
                const action = confirmState.onConfirm;
                setConfirmState(null);
                action?.();
              }
            : undefined
        }
        onSecondary={
          confirmState?.onSecondary
            ? () => {
                const action = confirmState.onSecondary;
                setConfirmState(null);
                action?.();
              }
            : undefined
        }
        secondaryLabel={confirmState?.secondaryLabel}
        onTextareaChange={
          confirmState?.showSubmitComment
            ? (value) => {
                submitterCommentRef.current = value;
                setSubmitterComment(value);
              }
            : undefined
        }
        textareaLabel={
          confirmState?.showSubmitComment ? "توضیحات تغییرات" : undefined
        }
        textareaPlaceholder={
          confirmState?.showSubmitComment
            ? "در صورت نیاز توضیحی درباره تغییرات وارد کنید..."
            : undefined
        }
        textareaValue={
          confirmState?.showSubmitComment ? submitterComment : undefined
        }
        title={confirmState?.title ?? ""}
      />
    </>
  );
}

function ProjectSelect({
  onChange,
  projects,
  sourceByProjectId = {},
  value,
}: {
  onChange: (projectId: string) => void;
  projects: ProjectRecord[];
  sourceByProjectId?: DelegationContext["sourceByProjectId"];
  value: string;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const visibleProjects = projects;
  const selectedProject =
    visibleProjects.find((project) => project.id === value) ??
    visibleProjects[0];

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div className="relative z-30 w-full min-w-0 sm:min-w-80" ref={rootRef}>
      <button
        className="flex h-10 w-full min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 text-right text-sm font-bold text-slate-800 shadow-sm outline-none transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-[#172940]"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <span className="min-w-0 truncate">
          {selectedProject?.name} - {selectedProject?.id}
        </span>
        <span
          className={`shrink-0 text-slate-500 transition dark:text-slate-400 ${isOpen ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-[120] mt-2 max-h-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/40">
          <div className="max-h-80 overflow-y-auto overscroll-contain py-1">
            {!visibleProjects.length ? (
              <div className="px-3 py-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                پروژه‌ای برای ورود اطلاعات در دسترس شما نیست.
              </div>
            ) : null}
            {visibleProjects.map((project) => {
              const isSelected = project.id === value;
              const sources = sourceByProjectId[project.id] ?? [];
              return (
                <button
                  className={`flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 text-right text-sm transition last:border-b-0 dark:border-slate-800 ${
                    isSelected
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                  key={project.id}
                  onClick={() => {
                    onChange(project.id);
                    setIsOpen(false);
                  }}
                  type="button"
                >
                  <span className="min-w-0 whitespace-normal break-words leading-6">
                    {project.name} - {project.id}
                    {sources.length ? (
                      <span className="mt-1 block text-[11px] font-bold text-cyan-600 dark:text-cyan-300">
                        از طرف:{" "}
                        {sources.map((source) => source.name).join("، ")}
                      </span>
                    ) : null}
                  </span>
                  {isSelected && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-emerald-500 bg-emerald-50 text-xs font-black text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyReportSection({ title }: { title: string }) {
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
