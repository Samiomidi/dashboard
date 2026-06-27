import { useMemo, useState } from "react";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import {
  approvalTasksVisibleToUser,
  APPROVAL_ACTION_LABELS,
  APPROVAL_STATUS_LABELS,
  buildApprovalChangeGroups,
} from "../services/approvalWorkflowService";
import type {
  AccessUser,
  ApprovalTask,
  DashboardData,
  DelegationContext,
} from "../types/dashboard";

type InboxTab = "pending" | "approved" | "rejected" | "published";

interface InboxScreenProps {
  currentUser: AccessUser;
  data: DashboardData;
  delegationContext?: DelegationContext;
  isDark: boolean;
  isSidebarCollapsed: boolean;
  onApprove: (taskId: string) => void;
  onBackHome: () => void;
  onPreview: (task: ApprovalTask) => void;
  onReject: (taskId: string, comment: string) => void;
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

function displayValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "-";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function collectChanges(
  previous: unknown,
  next: unknown,
  path = "",
): Array<{ field: string; previous: string; next: string }> {
  if (JSON.stringify(previous) === JSON.stringify(next)) return [];
  if (Array.isArray(previous) || Array.isArray(next)) {
    const left = Array.isArray(previous) ? previous : [];
    const right = Array.isArray(next) ? next : [];
    return Array.from({ length: Math.max(left.length, right.length) }).flatMap(
      (_, index) =>
        collectChanges(left[index], right[index], `${path}[${index + 1}]`),
    );
  }
  if (
    (previous && typeof previous === "object") ||
    (next && typeof next === "object")
  ) {
    const left =
      previous && typeof previous === "object"
        ? (previous as Record<string, unknown>)
        : {};
    const right =
      next && typeof next === "object" ? (next as Record<string, unknown>) : {};
    return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap(
      (key) =>
        collectChanges(left[key], right[key], path ? `${path}.${key}` : key),
    );
  }
  return [
    {
      field: path || "مقدار",
      previous: displayValue(previous),
      next: displayValue(next),
    },
  ];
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

type ChangeItem = { label: string; previous: string; next: string };

function numericValue(value: string) {
  const parsed = Number(value.replace(/,/g, "").replace(/[%٪]/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function visibleChangeItems(items: ChangeItem[]) {
  const valueItem = items.find((item) => item.label === "مقدار");
  const percentItem = items.find((item) => item.label === "درصد");
  const valuePrevious = valueItem ? numericValue(valueItem.previous) : null;
  const valueNext = valueItem ? numericValue(valueItem.next) : null;
  const percentPrevious = percentItem ? numericValue(percentItem.previous) : null;
  const percentNext = percentItem ? numericValue(percentItem.next) : null;
  if (
    valueItem &&
    percentItem &&
    valuePrevious !== null &&
    valueNext !== null &&
    valuePrevious === percentPrevious &&
    valueNext === percentNext
  ) {
    return items.filter((item) => item !== valueItem);
  }
  return items;
}

function comparisonValue(value: string, isPercent: boolean) {
  const cleanValue = value.replace(/[%٪]/g, "").trim();
  return isPercent ? `% ${cleanValue}` : value;
}

function trend(previous: string, next: string) {
  const previousValue = numericValue(previous);
  const nextValue = numericValue(next);
  if (previousValue === null || nextValue === null || previousValue === nextValue)
    return { icon: "→", tone: "text-slate-400" };
  if (nextValue > previousValue)
    return { icon: "↑", tone: "text-emerald-600 dark:text-emerald-400" };
  return { icon: "↓", tone: "text-rose-600 dark:text-rose-400" };
}

export default function InboxScreen({
  currentUser,
  data,
  delegationContext,
  isDark,
  isSidebarCollapsed,
  onApprove,
  onBackHome,
  onPreview,
  onReject,
  onSidebarToggle,
  onToggleTheme,
}: InboxScreenProps) {
  const [activeTab, setActiveTab] = useState<InboxTab>("pending");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [rejectTaskId, setRejectTaskId] = useState("");
  const [rejectComment, setRejectComment] = useState("");
  const [message, setMessage] = useState("");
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
  const tasks = visibleTasks.filter((task) => {
    const actedByCurrentUser = (action: "approve" | "reject") =>
      task.history.some(
        (item) => item.action === action && item.actorUserId === currentUser.id,
      );
    if (!isSeniorApprover && !isFinalApprover) {
      if (activeTab === "pending")
        return (
          task.submitterUserId === currentUser.id &&
          task.status === "pending" &&
          approverLevel(task) === "senior"
        );
      if (activeTab === "approved")
        return (
          task.submitterUserId === currentUser.id &&
          task.status === "pending" &&
          approverLevel(task) === "final"
        );
      if (activeTab === "rejected")
        return task.submitterUserId === currentUser.id && task.status === "rejected";
      return task.submitterUserId === currentUser.id && task.status === "published";
    }
    if (activeTab === "pending")
      return (
        task.status === "pending" &&
        task.currentApproverUserId === currentUser.id
      );
    if (activeTab === "approved")
      return isFinalApprover
        ? task.status === "published" && actedByCurrentUser("approve")
        : task.status !== "published" && actedByCurrentUser("approve");
    if (activeTab === "rejected")
      return task.status === "rejected" && actedByCurrentUser("reject");
    return task.status === "published" && actedByCurrentUser("approve");
  });
  const selectedTask =
    visibleTasks.find((task) => task.id === selectedTaskId) ?? tasks[0];
  const changeGroups = selectedTask
    ? buildApprovalChangeGroups(selectedTask.baseProject, selectedTask.proposedProject)
    : [];

  function approve(task: ApprovalTask) {
    try {
      onApprove(task.id);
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
      <section className="mx-auto w-full max-w-7xl p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            کارتابل
          </h1>
          <button
            className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300"
            onClick={onBackHome}
            type="button"
          >
            بازگشت به خانه
          </button>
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
            </button>
          ))}
        </div>
        {message ? (
          <div className="mb-4 rounded-lg bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-200">
            {message}
          </div>
        ) : null}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
          <div className="grid content-start gap-3">
            {!tasks.length ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">
                {activeTab === "pending" ? "درخواستی در انتظار اقدام شما نیست." : "موردی برای نمایش وجود ندارد."}
              </div>
            ) : null}
            {tasks.map((task) => {
              const submitComment = task.history.find(
                (item) => item.action === "submit",
              )?.comment;
              return (
                <button
                  className={`rounded-lg border bg-white p-4 text-right shadow-sm transition dark:bg-[#132136] ${selectedTask?.id === task.id ? "border-emerald-400 ring-2 ring-emerald-500/15" : "border-slate-200 dark:border-slate-700"}`}
                  key={task.id}
                  onClick={() => setSelectedTaskId(task.id)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-black text-slate-900 dark:text-white">
                      پروژه: {task.projectName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-1 text-[11px] font-black ${statusTone(task.status)}`}
                    >
                      {APPROVAL_STATUS_LABELS[task.status]}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-1 text-xs font-bold leading-6 text-slate-500 dark:text-slate-400">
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
                      onClick={() => approve(selectedTask)}
                      type="button"
                    >
                      تایید
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300">
                <div className="text-slate-900 dark:text-white">توضیحات ثبت‌کننده</div>
                <div className="mt-1">{selectedTask.history.find((item) => item.action === "submit")?.comment || "بدون توضیحات"}</div>
              </div>
              <button className="h-10 w-fit rounded-lg border border-amber-300 bg-amber-50 px-4 text-xs font-black text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-200" onClick={() => onPreview(selectedTask)} type="button">
                نمایش داشبورد موقت
              </button>
              <section>
                <h3 className="mb-2 text-sm font-black text-slate-900 dark:text-white">
                  تغییرات پیشنهادی نسبت به اطلاعات نهایی
                </h3>
                <div className="grid max-h-96 gap-3 overflow-auto rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  {changeGroups.map((group) => (
                    <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0b1626]" key={group.title}>
                      <h4 className="mb-2 text-xs font-black text-slate-900 dark:text-white">{group.title}</h4>
                      <div className="grid gap-2">
                        {visibleChangeItems(group.items).map((item, index) => {
                          const itemTrend = trend(item.previous, item.next);
                          const isPercent = item.label === "درصد";
                          return (
                            <div className="rounded-md border border-slate-200 bg-white p-2 text-xs dark:border-slate-700 dark:bg-[#132136]" key={`${item.label}-${index}`}>
                              <div className="font-bold text-slate-700 dark:text-slate-200">{item.label}</div>
                              <div className="mt-2 grid gap-3">
                                <div className="flex items-center gap-2 font-bold text-orange-600 dark:text-orange-300">
                                  <span>قبلی:</span>
                                  <span dir="ltr">{comparisonValue(item.previous, isPercent)}</span>
                                </div>
                                <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-300">
                                  <span>جدید:</span>
                                  <span dir="ltr">{comparisonValue(item.next, isPercent)}</span>
                                  <span className={itemTrend.tone} dir="ltr">{itemTrend.icon}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {!changeGroups.length ? (
                    <div className="p-4 text-center text-xs font-bold text-slate-500">
                      تغییری ثبت نشده است.
                    </div>
                  ) : null}
                </div>
              </section>
              <section>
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
                      {item.comment ? (
                        <p className="mt-1 text-slate-500 dark:text-slate-400">
                          {item.comment}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </div>
      </section>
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
