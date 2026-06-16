import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import {
  FinancialProjectForm,
  ProgressProjectForm,
  ProjectGeneralForm,
} from "../features/reporting/ProjectSections";
import { sidebarItems } from "../data/dashboardData";
import type { DashboardData, ProjectRecord } from "../types/dashboard";

interface ReportingScreenProps {
  data: DashboardData;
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
  isSidebarCollapsed: boolean;
  onBackHome: () => void;
  onFinalSubmit: (project: ProjectRecord) => void;
  onSaveProject: (project: ProjectRecord) => ProjectRecord;
  onSidebarToggle: () => void;
  onTemporaryPreview: (project: ProjectRecord) => void;
  onToggleTheme: () => void;
  selectedProjectId?: string;
  tabNames: Record<"general" | "progress" | "financial", string>;
  clone: <T>(value: T) => T;
}

export default function ReportingScreen({
  clone,
  data,
  deriveProject,
  downloadTabExcel,
  getFilterOptions,
  importTabExcel,
  isDark,
  isSidebarCollapsed,
  onBackHome,
  onFinalSubmit,
  onSaveProject,
  onSidebarToggle,
  onTemporaryPreview,
  onToggleTheme,
  selectedProjectId,
  tabNames,
}: ReportingScreenProps) {
  const initialProject =
    data.projects.find((project) => project.id === selectedProjectId) ??
    data.projects[0];
  const projectMenuKey =
    sidebarItems[0]?.id ?? sidebarItems[0]?.label ?? "projects";
  const [activeMenu, setActiveMenu] = useState(projectMenuKey);
  const [projectTab, setProjectTab] = useState<"general" | "progress" | "financial">("general");
  const [draft, setDraft] = useState(() => clone(initialProject));
  const [message, setMessage] = useState("");
  const [isGeneralEditing, setIsGeneralEditing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const calculatedDraft = useMemo(() => deriveProject(draft), [deriveProject, draft]);
  const projectMenus = [
    { id: "general" as const, title: tabNames.general },
    { id: "progress" as const, title: tabNames.progress },
    { id: "financial" as const, title: tabNames.financial },
  ];

  function patchDraft(updater: (project: ProjectRecord) => void) {
    setDraft((current) => {
      const next = clone(current);
      updater(next);
      return next;
    });
  }

  function selectProject(projectId: string) {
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

  function resetDraftToSavedProject() {
    const savedProject =
      data.projects.find((project) => project.id === draft.id) ??
      data.projects[0];
    setDraft(clone(savedProject));
    setIsGeneralEditing(false);
    setMessage("");
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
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
                      className="h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800"
                      onClick={onBackHome}
                      type="button"
                    >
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
                        onClick={() => downloadTabExcel(calculatedDraft, projectTab)}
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
                    clientOptions={getFilterOptions(data, "client")}
                    clientTypeMap={data.filters.clientTypesByClient ?? {}}
                    draft={draft}
                    isEditing={isGeneralEditing}
                    onCancel={resetDraftToSavedProject}
                    onEdit={() => setIsGeneralEditing(true)}
                    onSave={saveGeneralInfo}
                    patchDraft={patchDraft}
                    statusOptions={getFilterOptions(data, "status")}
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
