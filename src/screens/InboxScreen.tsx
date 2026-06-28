import { useEffect, useMemo, useState } from "react";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import { FilterBar } from "../components/layout/FilterBar";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { ReportableSection } from "../components/feedback/ReportableSection";
import {
  approvalTasksVisibleToUser,
  APPROVAL_ACTION_LABELS,
  APPROVAL_STATUS_LABELS,
} from "../services/approvalWorkflowService";
import { getApprovalChangeDetails } from "../services/changeTracking/projections";
import { bugReportIsUnread, bugReportsVisibleToUser, openBugReportImage } from "../services/bugReportService";
import type { PendingBugReportDraft } from "../services/bugReportService";
import {
  inboxProjectsVisibleToUser,
  projectValueByFilter,
  sanitizeSelections,
  type DateRangeState,
  type FilterId,
  type FilterOptionGroup,
  type FilterSelections,
} from "../services/dashboardFilterService";
import type {
  AccessUser,
  ApprovalTask,
  BugReportItem,
  DashboardData,
  DelegationContext,
} from "../types/dashboard";

type InboxTab = "pending" | "approved" | "rejected" | "published" | "bugReports";

interface InboxScreenProps {
  currentUser: AccessUser;
  data: DashboardData;
  delegationContext?: DelegationContext;
  isDark: boolean;
  isSidebarCollapsed: boolean;
  onApprove: (taskId: string, comment?: string) => void;
  onBackHome: () => void;
  onMarkRead: (taskIds: string[]) => void;
  onMarkBugReportRead: (reportId: string) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onPreview: (task: ApprovalTask) => void;
  onReject: (taskId: string, comment: string) => void;
  onReplyBugReport: (reportId: string, message: string) => void;
  onResolveBugReport: (reportId: string) => void;
  onSidebarToggle: () => void;
  onToggleTheme: () => void;
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function statusTone(status: ApprovalTask["status"]) {
  if (status === "published")
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
  if (status === "rejected")
    return "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300";
  if (status === "approved")
    return "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300";
  return "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300";
}

export default function InboxScreen({
  currentUser,
  data,
  delegationContext,
  isDark,
  isSidebarCollapsed,
  onApprove,
  onBackHome,
  onMarkRead,
  onMarkBugReportRead,
  onOpenBugReport,
  onPreview,
  onReject,
  onReplyBugReport,
  onResolveBugReport,
  onSidebarToggle,
  onToggleTheme,
}: InboxScreenProps) {
  const [activeTab, setActiveTab] = useState<InboxTab>(() => sessionStorage.getItem("inboxInitialTab") === "bugReports" ? "bugReports" : "pending");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [rejectTaskId, setRejectTaskId] = useState("");
  const [rejectComment, setRejectComment] = useState("");
  const [approveTaskId, setApproveTaskId] = useState("");
  const [approveComment, setApproveComment] = useState("");
  const [message, setMessage] = useState("");
  const [selectedBugReportId, setSelectedBugReportId] = useState(() => sessionStorage.getItem("inboxSelectedBugReportId") ?? "");
  const [bugReply, setBugReply] = useState("");
  const accessibleProjects = useMemo(
    () => inboxProjectsVisibleToUser(data, currentUser),
    [data, currentUser],
  );
  const accessibleProjectsById = useMemo(
    () => new Map(accessibleProjects.map((project) => [project.id, project])),
    [accessibleProjects],
  );
  const inboxBaseFilterGroups = useMemo<FilterOptionGroup[]>(() => [
    { id: "projects", label: "نام پروژه", options: [...new Set(accessibleProjects.map((project) => project.name).filter(Boolean))] },
    { id: "manager", label: "نام مدیر پروژه", options: [...new Set(accessibleProjects.map((project) => project.manager).filter(Boolean))] },
    { id: "client", label: "نام کارفرما", options: [...new Set(accessibleProjects.map((project) => project.client).filter(Boolean))] },
  ], [accessibleProjects]);
  const [filterSelections, setFilterSelections] = useState<FilterSelections>(() => ({
    projects: inboxBaseFilterGroups.find((group) => group.id === "projects")?.options ?? [],
    manager: inboxBaseFilterGroups.find((group) => group.id === "manager")?.options ?? [],
    client: inboxBaseFilterGroups.find((group) => group.id === "client")?.options ?? [],
    status: [],
    clientType: [],
    costCenter: [],
  }));
  const safeFilterSelections = useMemo(
    () => sanitizeSelections(filterSelections, inboxBaseFilterGroups),
    [filterSelections, inboxBaseFilterGroups],
  );
  const inboxFilterGroups = useMemo(
    () => inboxBaseFilterGroups.map((group) => ({
      ...group,
      options: group.options.filter((option) => accessibleProjects.some((project) =>
        projectValueByFilter(project, group.id) === option &&
        (Object.entries(safeFilterSelections) as [FilterId, string[]][]).every(([id, values]) =>
          id === group.id || values.length === 0 || values.includes(projectValueByFilter(project, id)),
        ),
      )),
    })),
    [accessibleProjects, inboxBaseFilterGroups, safeFilterSelections],
  );
  const bugReportFilters = useMemo(() => inboxBaseFilterGroups.map((group) => ({
    label: group.label,
    values: safeFilterSelections[group.id] ?? [],
  })), [inboxBaseFilterGroups, safeFilterSelections]);
  const [unusedDateRange, setUnusedDateRange] = useState<DateRangeState>({
    monthRange: [1, 12],
    yearRange: [1402, 1408],
  });
  useEffect(() => {
    if (JSON.stringify(filterSelections) !== JSON.stringify(safeFilterSelections)) {
      setFilterSelections(safeFilterSelections);
    }
  }, [filterSelections, safeFilterSelections]);
  const usersById = useMemo(
    () =>
      new Map((data.accessControl?.users ?? []).map((user) => [user.id, user])),
    [data.accessControl?.users],
  );
  const visibleTasks = approvalTasksVisibleToUser(data, currentUser);
  const rolesById = new Map(
    (data.accessControl?.roles ?? []).map((role) => [role.id, role]),
  );
  const currentPermissions = rolesById.get(currentUser.roleId)?.permissions ?? [];
  const isSystemAdmin = currentPermissions.includes("adminAll");
  const isFinalApprover =
    currentUser.roleId === "executiveViewer" ||
    currentUser.title === "مدیرعامل" ||
    currentPermissions.includes("approveCeo");
  const isSeniorApprover =
    !isFinalApprover && currentPermissions.includes("approveSenior");
  const approverLevel = (task: ApprovalTask) => {
    const approver = usersById.get(task.currentApproverUserId);
    const permissions = approver
      ? rolesById.get(approver.roleId)?.permissions ?? []
      : [];
    if (
      approver?.roleId === "executiveViewer" ||
      approver?.title === "مدیرعامل" ||
      permissions.includes("approveCeo")
    )
      return "final";
    return permissions.includes("approveSenior") ? "senior" : "other";
  };
  const approverName = (level: "senior" | "final") => {
    const task = visibleTasks.find(
      (item) =>
        item.status === "pending" &&
        approverLevel(item) === level &&
        (item.submitterUserId === currentUser.id ||
          item.history.some(
            (historyItem) =>
              historyItem.action === "approve" &&
              historyItem.actorUserId === currentUser.id,
          )),
    );
    const approver = task ? usersById.get(task.currentApproverUserId) : undefined;
    return approver
      ? `${approver.firstName} ${approver.lastName}`.trim() || approver.username
      : "";
  };
  const seniorName = approverName("senior");
  const finalName = approverName("final");
  const tabs: Array<{ id: InboxTab; label: string }> = isFinalApprover
    ? [
        { id: "pending", label: "درخواست‌های منتظر تایید من" },
        { id: "approved", label: "تایید نهایی شده توسط من" },
        { id: "rejected", label: "رد شده توسط من" },
        { id: "published", label: "منتشر شده" },
      ]
    : isSeniorApprover
      ? [
          { id: "pending", label: "درخواست‌های منتظر تایید من" },
          {
            id: "approved",
            label: finalName
              ? `تایید شده توسط من و منتظر تایید ${finalName}`
              : "تایید شده توسط من و منتظر تایید مدیر عامل",
          },
          { id: "rejected", label: "رد شده توسط من" },
          { id: "published", label: "منتشر شده" },
        ]
      : [
          {
            id: "pending",
            label: seniorName
              ? `منتظر تایید مدیر ارشد (${seniorName})`
              : "منتظر تایید مدیر ارشد",
          },
          {
            id: "approved",
            label: finalName
              ? `منتظر تایید مدیر عامل (${finalName})`
              : "منتظر تایید مدیر عامل",
          },
          { id: "rejected", label: "رد شده" },
          { id: "published", label: "منتشر شده" },
        ];
  if (!isSystemAdmin) tabs.push({ id: "bugReports", label: "گزارش‌های باگ" });
  useEffect(() => {
    if (isSystemAdmin && activeTab === "bugReports") setActiveTab("pending");
  }, [activeTab, isSystemAdmin]);
  const taskMatchesTab = (task: ApprovalTask, tab: InboxTab) => {
    if (tab === "bugReports") return false;
    const actedByCurrentUser = (action: "approve" | "reject") =>
      task.history.some(
        (item) => item.action === action && item.actorUserId === currentUser.id,
      );
    if (!isSeniorApprover && !isFinalApprover) {
      if (tab === "pending")
        return (
          task.submitterUserId === currentUser.id &&
          task.status === "pending" &&
          approverLevel(task) === "senior"
        );
      if (tab === "approved")
        return (
          task.submitterUserId === currentUser.id &&
          task.status === "pending" &&
          approverLevel(task) === "final"
        );
      if (tab === "rejected")
        return task.submitterUserId === currentUser.id && task.status === "rejected";
      return task.submitterUserId === currentUser.id && task.status === "published";
    }
    if (tab === "pending")
      return (
        task.status === "pending" &&
        task.currentApproverUserId === currentUser.id
      );
    if (tab === "approved")
      return isFinalApprover
        ? task.status === "published" && actedByCurrentUser("approve")
        : task.status !== "published" && actedByCurrentUser("approve");
    if (tab === "rejected")
      return task.status === "rejected" && actedByCurrentUser("reject");
    return task.status === "published" && actedByCurrentUser("approve");
  };
  const scopedTasks = visibleTasks.filter((task) => accessibleProjectsById.has(task.projectId)).filter((task) => {
    const project = accessibleProjectsById.get(task.projectId);
    if (!project) return false;
    const projectName = task.projectName || project?.name || "";
    const matches = (id: "projects" | "manager" | "client", value: string) => {
      const options = inboxBaseFilterGroups.find((group) => group.id === id)?.options ?? [];
      const selected = safeFilterSelections[id] ?? options;
      return selected.length === options.length || selected.includes(value);
    };
    return matches("projects", projectName) && matches("manager", project?.manager ?? "") && matches("client", project?.client ?? "");
  }).sort((left, right) =>
    new Date(right.updatedAt || right.createdAt).getTime() - new Date(left.updatedAt || left.createdAt).getTime(),
  );
  const tasks = scopedTasks.filter((task) => taskMatchesTab(task, activeTab));
  const bugReports = bugReportsVisibleToUser(data, currentUser.id)
    .sort((left, right) => new Date(right.messages?.at(-1)?.createdAt ?? right.createdAt).getTime() - new Date(left.messages?.at(-1)?.createdAt ?? left.createdAt).getTime());
  const selectedBugReport = bugReports.find((report) => report.id === selectedBugReportId) ?? bugReports[0];
  useEffect(() => {
    if (activeTab !== "bugReports") return;
    sessionStorage.removeItem("inboxInitialTab");
    sessionStorage.removeItem("inboxSelectedBugReportId");
    if (!selectedBugReport) return;
    const timer = window.setTimeout(() => {
      document.querySelector<HTMLElement>(`[data-bug-report-id="${selectedBugReport.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [activeTab, selectedBugReport]);
  const taskIsUnread = (task: ApprovalTask) => task.history.some((item) =>
    Boolean(item.seenByUserIds) && !item.seenByUserIds?.includes(currentUser.id),
  );
  const unreadCounts = tabs.reduce<Record<InboxTab, number>>((result, tab) => {
    result[tab.id] = scopedTasks.filter((task) => taskMatchesTab(task, tab.id) && taskIsUnread(task)).length;
    return result;
  }, { approved: 0, bugReports: 0, pending: 0, published: 0, rejected: 0 });
  unreadCounts.bugReports = bugReports.filter((report) => bugReportIsUnread(report, currentUser.id)).length;
  useEffect(() => {
    if (activeTab === "bugReports" && selectedBugReport && bugReportIsUnread(selectedBugReport, currentUser.id)) {
      onMarkBugReportRead(selectedBugReport.id);
    }
  }, [activeTab, currentUser.id, onMarkBugReportRead, selectedBugReport]);
  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? tasks[0];
  useEffect(() => {
    if (selectedTask && taskIsUnread(selectedTask)) onMarkRead([selectedTask.id]);
  }, [activeTab, onMarkRead, selectedTask]);
  const changeTrackingState = data.changeTracking ?? { events: [], projections: {}, snapshots: [], transactions: [] };
  const approvalChangeDetails = selectedTask
    ? getApprovalChangeDetails(
        changeTrackingState,
        selectedTask.changeTransactionId ?? selectedTask.id,
        selectedTask.baseProject,
        selectedTask.proposedProject,
      )
    : null;
  const trackedSubmitterComment = approvalChangeDetails?.event?.comment
    ?? approvalChangeDetails?.transaction?.comment
    ?? approvalChangeDetails?.transaction?.reason;
  const selectedSubmitterComment = selectedTask?.history.find((item) => item.action === "submit")?.comment
    || trackedSubmitterComment
    || "بدون توضیحات";
  const rejectHistoryItem = [...(selectedTask?.history ?? [])].reverse().find((item) => item.action === "reject");
  const approvalHistoryItems = selectedTask?.history.filter((item) => item.action === "approve") ?? [];

  function approve() {
    if (!approveTaskId) return;
    try {
      onApprove(approveTaskId, approveComment.trim() || undefined);
      setApproveTaskId("");
      setApproveComment("");
      setMessage("تغییرات نهایی منتشر شد.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "انجام عملیات ممکن نیست.",
      );
    }
  }

  function reject() {
    if (!rejectComment.trim()) {
      setMessage("علت رد را وارد کنید.");
      return;
    }
    try {
      onReject(rejectTaskId, rejectComment.trim());
      setRejectTaskId("");
      setRejectComment("");
      setMessage("درخواست رد شد.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "انجام عملیات ممکن نیست.",
      );
    }
  }

  return (
    <>
      <Sidebar
        delegationContext={delegationContext}
        isCollapsed={isSidebarCollapsed}
        onToggle={onSidebarToggle}
        showBrandIcon={false}
        showBrandTitle={false}
      />
      <main className="min-h-screen bg-slate-100 pb-28 transition-[margin,background-color,color] duration-300 dark:bg-[#07111f] md:mr-[var(--dashboard-sidebar-width,4rem)] md:pb-0">
      <Header isDark={isDark} onToggleTheme={onToggleTheme} />
      <FilterBar
        actions={
          <>
            <ReportableSection area="dashboard" buttonPlacement="inline" dashboardFilterState={{ dateRange: unusedDateRange, selections: safeFilterSelections }} filtersSummary={bugReportFilters} onOpenBugReport={onOpenBugReport} projectNames={safeFilterSelections.projects} sectionId="inbox-page" sectionTitle="کارتابل"><span className="sr-only">گزارش مشکل کارتابل</span></ReportableSection>
            <button className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800" onClick={onBackHome} type="button">بازگشت به خانه</button>
          </>
        }
        dateRange={unusedDateRange}
        dropdowns={inboxFilterGroups}
        onDateRangeChange={setUnusedDateRange}
        onSelectionsChange={setFilterSelections}
        optionUniverse={inboxBaseFilterGroups}
        selections={safeFilterSelections}
        showDateRange={false}
      />
      <section className="mx-auto w-full max-w-7xl p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-black text-slate-900 dark:text-white">کارتابل</h1>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              className={`h-10 rounded-lg px-4 text-xs font-black ${activeTab === tab.id ? "bg-emerald-600 text-white" : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300"}`}
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedTaskId("");
              }}
              type="button"
            >
              {tab.label}
              {unreadCounts[tab.id] > 0 ? (
                <span className="mr-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white" title={tab.id === "pending" ? "نیازمند اقدام" : "درخواست جدید"}>
                  {unreadCounts[tab.id].toLocaleString("fa-IR")}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {message ? (
          <div className="mb-4 rounded-lg bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-200">
            {message}
          </div>
        ) : null}
        {activeTab === "bugReports" ? (
          <BugReportConversations
            currentUserId={currentUser.id}
            onReply={(reportId, reply) => { onReplyBugReport(reportId, reply); setBugReply(""); }}
            onResolve={onResolveBugReport}
            onSelect={setSelectedBugReportId}
            reply={bugReply}
            reports={bugReports}
            selectedReport={selectedBugReport}
            setReply={setBugReply}
          />
        ) : (
        <div className="grid gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
          <div className="grid content-start gap-3 lg:max-h-[calc(100dvh-12rem)] lg:overflow-y-auto lg:overscroll-contain">
            {!tasks.length ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">
                {activeTab === "pending" ? "درخواستی در انتظار اقدام شما نیست." : "موردی برای نمایش وجود ندارد."}
              </div>
            ) : null}
            {tasks.map((task) => {
              const historyComment = task.history.find(
                (item) => item.action === "submit",
              )?.comment;
              const trackedDetails = historyComment ? null : getApprovalChangeDetails(
                changeTrackingState,
                task.changeTransactionId ?? task.id,
                task.baseProject,
                task.proposedProject,
              );
              const submitComment = historyComment
                || trackedDetails?.event?.comment
                || trackedDetails?.transaction?.comment
                || trackedDetails?.transaction?.reason;
              return (
                <button
                  className={`rounded-lg border p-4 text-right shadow-sm transition ${taskIsUnread(task) ? "border-r-4 border-r-cyan-500 bg-cyan-50/80 dark:bg-cyan-500/10" : "bg-white dark:bg-[#132136]"} ${selectedTask?.id === task.id ? "border-emerald-400 ring-2 ring-emerald-500/15" : "border-slate-200 dark:border-slate-700"}`}
                  key={task.id}
                  onClick={() => setSelectedTaskId(task.id)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`${taskIsUnread(task) ? "font-black" : "font-bold"} text-slate-900 dark:text-white`}>
                      پروژه: {task.projectName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-1 text-[11px] font-black ${statusTone(task.status)}`}
                    >
                      {APPROVAL_STATUS_LABELS[task.status]}
                    </span>
                  </div>
                  <div className={`mt-3 grid gap-1 text-xs leading-6 text-slate-500 dark:text-slate-400 ${taskIsUnread(task) ? "font-black" : "font-bold"}`}>
                    <span>ارسال‌کننده: {task.submitterUserName}</span>
                    <span>تاریخ ارسال: {formatDate(task.createdAt)}</span>
                    <span>
                      مرحله تایید:{" "}
                      {Math.min(
                        task.currentApproverIndex + 1,
                        task.approverChainUserIds.length,
                      )}{" "}
                      از {task.approverChainUserIds.length}
                    </span>
                    <span>توضیحات تغییرات: {submitComment || "-"}</span>
                  </div>
                </button>
              );
            })}
          </div>
          {selectedTask ? (
            <div className="grid content-start gap-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    {selectedTask.projectName}
                  </h2>
                  <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                    تاییدکننده فعلی:{" "}
                    {usersById.get(selectedTask.currentApproverUserId)
                      ?.firstName || "-"}{" "}
                    {usersById.get(selectedTask.currentApproverUserId)
                      ?.lastName || ""}
                  </p>
                </div>
                {selectedTask.status === "pending" &&
                selectedTask.currentApproverUserId === currentUser.id ? (
                  <div className="flex gap-2">
                    <button
                      className="h-10 rounded-lg border border-rose-300 px-4 text-xs font-black text-rose-700 dark:text-rose-300"
                      onClick={() => {
                        setRejectTaskId(selectedTask.id);
                        setRejectComment("");
                      }}
                      type="button"
                    >
                      رد
                    </button>
                    <button
                      className="h-10 rounded-lg bg-emerald-600 px-4 text-xs font-black text-white"
                      onClick={() => {
                        setApproveTaskId(selectedTask.id);
                        setApproveComment("");
                      }}
                      type="button"
                    >
                      تایید
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300">
                <div className="text-slate-900 dark:text-white">توضیحات ثبت‌کننده</div>
                <div className="mt-1 whitespace-pre-wrap">{selectedSubmitterComment}</div>
              </div>
              {rejectHistoryItem ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200">
                  <div className="text-rose-900 dark:text-rose-100">علت رد</div>
                  <div className="mt-1">{rejectHistoryItem.comment || "بدون توضیحات"}</div>
                </div>
              ) : null}
              {approvalHistoryItems.map((item, index) => (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200" key={`${item.createdAt}-${index}`}>
                  <div className="text-emerald-900 dark:text-emerald-100">توضیحات تاییدکننده</div>
                  <div className="mt-1">{item.comment || "بدون توضیحات"}</div>
                </div>
              ))}
              <button className="h-10 w-fit rounded-lg border border-amber-300 bg-amber-50 px-4 text-xs font-black text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-200" onClick={() => onPreview(selectedTask)} type="button">
                نمایش داشبورد موقت
              </button>
              <section>
                <h3 className="mb-2 text-sm font-black text-slate-900 dark:text-white">
                  تغییرات پیشنهادی نسبت به اطلاعات نهایی
                </h3>
                <div className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-lg bg-slate-50 p-3 text-xs font-bold text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">
                      <div className="text-slate-500 dark:text-slate-400">ارسال‌کننده</div>
                      <div className="mt-1 text-slate-900 dark:text-white">{selectedTask.submitterUserName}</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 text-xs font-bold text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">
                      <div className="text-slate-500 dark:text-slate-400">تاریخ ارسال</div>
                      <div className="mt-1 text-slate-900 dark:text-white">{formatDate(selectedTask.createdAt)}</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 text-xs font-bold text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">
                      <div className="text-slate-500 dark:text-slate-400">پروژه</div>
                      <div className="mt-1 text-slate-900 dark:text-white">{selectedTask.projectName}</div>
                    </div>
                  </div>
                  {approvalChangeDetails && Object.entries(approvalChangeDetails.groupedChanges).length ? (
                    Object.entries(approvalChangeDetails.groupedChanges).map(([groupLabel, changes]) => (
                      <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" key={groupLabel}>
                        <div className="bg-slate-50 px-4 py-3 text-xs font-black text-slate-900 dark:bg-[#0b1626] dark:text-white">{groupLabel}</div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-700">
                            <thead className="bg-slate-50 text-xs font-black text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">
                              <tr>
                                <th className="px-4 py-3 text-right">نام فیلد</th>
                                <th className="px-4 py-3 text-right">مقدار پیشین</th>
                                <th className="px-4 py-3 text-right">مقدار پیشنهادی</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                              {changes.map((change, index) => (
                                <tr key={`${change.fieldPath}-${index}`}>
                                  <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200">{change.fieldLabel}</td>
                                  <td className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300"><span dir="ltr">{change.previousDisplayValue}</span></td>
                                  <td className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300"><span dir="ltr">{change.nextDisplayValue}</span></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs font-bold text-slate-500">
                      برای این درخواست تایید، تغییری ثبت نشده است.
                    </div>
                  )}
                </div>
              </section>              <section>
                <h3 className="mb-2 text-sm font-black text-slate-900 dark:text-white">
                  سوابق تایید
                </h3>
                <div className="grid gap-2">
                  {selectedTask.history.map((item, index) => (
                    <div
                      className="rounded-lg bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600 dark:bg-[#0b1626] dark:text-slate-300"
                      key={`${item.createdAt}-${index}`}
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>
                          {APPROVAL_ACTION_LABELS[item.action]} —{" "}
                          {item.actorUserName}
                        </span>
                        <span>{formatDate(item.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-slate-500 dark:text-slate-400">
                        {item.comment || "بدون توضیحات"}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </div>
        )}
      </section>
      <ConfirmModal
        cancelLabel="انصراف"
        confirmLabel="تایید درخواست"
        description="در صورت نیاز، توضیحات تایید را وارد کنید."
        isOpen={Boolean(approveTaskId)}
        onCancel={() => {
          setApproveTaskId("");
          setApproveComment("");
        }}
        onConfirm={approve}
        onTextareaChange={setApproveComment}
        textareaLabel="توضیحات تاییدکننده"
        textareaValue={approveComment}
        title="تایید درخواست"
      />
      <ConfirmModal
        cancelLabel="انصراف"
        confirmLabel="رد درخواست"
        description="با رد درخواست، اطلاعات پیشنهادی منتشر نمی‌شود و به ارسال‌کننده بازمی‌گردد."
        isDanger
        isOpen={Boolean(rejectTaskId)}
        onCancel={() => {
          setRejectTaskId("");
          setRejectComment("");
        }}
        onConfirm={reject}
        onTextareaChange={setRejectComment}
        textareaLabel="علت رد"
        textareaValue={rejectComment}
        title="رد درخواست"
      />
      </main>
    </>
  );
}

function BugReportConversations({ currentUserId, onReply, onResolve, onSelect, reply, reports, selectedReport, setReply }: {
  currentUserId: string;
  onReply: (reportId: string, message: string) => void;
  onResolve: (reportId: string) => void;
  onSelect: (reportId: string) => void;
  reply: string;
  reports: BugReportItem[];
  selectedReport?: BugReportItem;
  setReply: (value: string) => void;
}) {
  const [closingReportId, setClosingReportId] = useState("");
  function openScreenshotState(report: BugReportItem, screenshot: NonNullable<BugReportItem["screenshots"]>[number]) {
    window.dispatchEvent(new CustomEvent("bugreport:open-screenshot-state", { detail: {
      area: screenshot.area ?? report.area,
      dashboardFilterState: screenshot.dashboardFilterState ?? report.dashboardFilterState,
      projectId: screenshot.projectId ?? report.projectId,
      projectName: screenshot.projectName ?? report.projectName,
      projectNames: screenshot.projectNames ?? report.projectNames,
      returnBugReportId: report.id,
      returnScreenshotId: screenshot.id,
      returnToInbox: true,
      routePath: screenshot.routePath,
      sectionId: screenshot.sectionId ?? report.sectionId,
    } }));
  }
  return (
    <>
    <div className="grid gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
      <div className="grid content-start gap-3 lg:max-h-[calc(100dvh-12rem)] lg:overflow-y-auto lg:overscroll-contain">
        {!reports.length ? <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136]">گزارش باگی برای نمایش وجود ندارد.</div> : null}
        {reports.map((report) => <button className={`rounded-lg border p-4 text-right shadow-sm ${bugReportIsUnread(report, currentUserId) ? "border-r-4 border-r-cyan-500 bg-cyan-50/80 dark:bg-cyan-500/10" : "bg-white dark:bg-[#132136]"} ${selectedReport?.id === report.id ? "border-emerald-400 ring-2 ring-emerald-500/15" : "border-slate-200 dark:border-slate-700"}`} data-bug-report-id={report.id} key={report.id} onClick={() => onSelect(report.id)} type="button"><div className="flex justify-between gap-2"><span className={`${bugReportIsUnread(report, currentUserId) ? "font-black" : "font-bold"} text-slate-900 dark:text-white`}>{report.sectionTitle}</span><BugReportStatusBadge currentUserId={currentUserId} report={report} /></div><div className="mt-2 text-xs font-bold text-slate-500">{report.senderUserId === currentUserId ? report.recipientUserName : report.senderUserName}</div><div className={`mt-1 line-clamp-2 text-xs text-slate-500 ${bugReportIsUnread(report, currentUserId) ? "font-black" : "font-normal"}`}>{report.messages?.at(-1)?.message ?? report.message}</div></button>)}
      </div>
      {selectedReport ? <div className="grid content-start gap-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]"><div className="flex items-center justify-between gap-3"><div><h2 className="font-black text-slate-900 dark:text-white">{selectedReport.sectionTitle}</h2><div className="mt-1 text-xs text-slate-500">{formatDate(selectedReport.createdAt)}</div></div>{selectedReport.senderUserId === currentUserId && selectedReport.status !== "resolved" ? <button className="h-9 rounded-lg border border-rose-300 px-3 text-xs font-black text-rose-700 dark:text-rose-300" onClick={() => setClosingReportId(selectedReport.id)} type="button">بستن گزارش</button> : null}</div><div className="grid gap-2">{(selectedReport.messages?.length ? selectedReport.messages : [{ createdAt: selectedReport.createdAt, id: `${selectedReport.id}-initial`, message: selectedReport.message, senderUserId: selectedReport.senderUserId ?? "", senderUserName: selectedReport.senderUserName ?? "کاربر" }]).map((item) => <div className={`max-w-[85%] rounded-xl p-3 text-sm font-bold ${item.senderUserId === currentUserId ? "mr-auto bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100" : "ml-auto bg-slate-100 text-slate-800 dark:bg-[#0b1626] dark:text-slate-200"}`} key={item.id}><div className="mb-1 text-[11px] opacity-70">{item.senderUserName} · {formatDate(item.createdAt)}</div><div className="whitespace-pre-wrap">{item.message}</div></div>)}</div>{selectedReport.screenshots?.length ? <div className="grid gap-2 sm:grid-cols-2">{selectedReport.screenshots.map((shot) => <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" data-bug-screenshot-id={shot.id} key={shot.id}><button className="block w-full cursor-zoom-in" onClick={() => openBugReportImage(shot.dataUrl)} type="button"><img className="max-h-52 w-full object-contain" src={shot.dataUrl} /></button><button className="w-full border-t border-slate-200 px-3 py-2 text-xs font-black text-emerald-700 dark:border-slate-700 dark:text-emerald-300" onClick={() => openScreenshotState(selectedReport, shot)} type="button">رفتن به وضعیت</button></div>)}</div> : null}{selectedReport.attachments.length ? <div className="flex flex-wrap gap-2">{selectedReport.attachments.map((file) => <a className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-black dark:border-slate-700" download={file.name} href={file.dataUrl} key={file.id}>{file.name}</a>)}</div> : null}<div className="grid gap-2"><textarea className="min-h-24 rounded-lg border border-slate-200 bg-white p-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-[#0b1626] dark:text-white" disabled={selectedReport.status === "resolved"} onChange={(event) => setReply(event.target.value)} placeholder="پاسخ خود را بنویسید" value={reply} /><button className="h-10 w-fit rounded-lg bg-emerald-600 px-4 text-xs font-black text-white disabled:opacity-50" disabled={selectedReport.status === "resolved" || !reply.trim()} onClick={() => onReply(selectedReport.id, reply.trim())} type="button">ارسال پاسخ</button></div></div> : null}
    </div>
    <ConfirmModal cancelLabel="انصراف" confirmLabel="بستن گزارش" description="بستن این گزارش به این معناست که اقدامات اصلاحی لازم انجام شده است. پس از بسته‌شدن، گفت‌وگو دیگر قابل ادامه نیست و گزارش بایگانی خواهد شد. آیا از بستن گزارش مطمئن هستید؟" isDanger isOpen={Boolean(closingReportId)} onCancel={() => setClosingReportId("")} onConfirm={() => { if (closingReportId) onResolve(closingReportId); setClosingReportId(""); }} title="بستن گزارش" />
    </>
  );
}

function BugReportStatusBadge({ currentUserId, report }: { currentUserId: string; report: BugReportItem }) {
  if (report.status === "resolved") return <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-700 dark:bg-slate-500/15 dark:text-slate-300">بسته</span>;
  if (bugReportIsUnread(report, currentUserId)) return <span className="rounded-full bg-rose-100 px-2 py-1 text-[11px] font-black text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">جدید</span>;
  if ((report.messages?.length ?? 0) > 1 && report.messages?.at(-1)?.senderUserId === currentUserId) return <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-black text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">پاسخ داده‌شده</span>;
  return <span className="rounded-full bg-cyan-100 px-2 py-1 text-[11px] font-black text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">خوانده‌شده</span>;
}
