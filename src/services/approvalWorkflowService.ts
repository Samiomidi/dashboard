import type { AccessUser, ApprovalTask, ApprovalTaskAction, ApprovalTaskStatus, DashboardData, ProjectRecord } from "../types/dashboard";
import { OperationCatalog } from "./changeTracking/operationCatalog";
import { trackApprovalChange, trackProjectChange } from "./changeTracking/tracker";

export const APPROVAL_STATUS_LABELS: Record<ApprovalTaskStatus, string> = {
  pending: "در انتظار تایید",
  approved: "تایید شده",
  rejected: "رد شده",
  published: "منتشر شده",
};

export const APPROVAL_ACTION_LABELS: Record<ApprovalTaskAction, string> = {
  submit: "ارسال برای تایید",
  approve: "تایید",
  reject: "رد",
  publish: "انتشار نهایی",
};

export interface ApprovalChangeItem {
  label: string;
  next: string;
  previous: string;
}

export interface ApprovalChangeGroup {
  items: ApprovalChangeItem[];
  title: string;
}

function englishValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "-";
  if (typeof value === "number") return value.toLocaleString("en-US");
  return String(value)
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function changedItem(label: string, previous: unknown, next: unknown): ApprovalChangeItem | null {
  if (JSON.stringify(previous) === JSON.stringify(next)) return null;
  return { label, previous: englishValue(previous), next: englishValue(next) };
}

export function buildApprovalChangeGroups(base: ProjectRecord, proposed: ProjectRecord): ApprovalChangeGroup[] {
  const groups: ApprovalChangeGroup[] = [];
  const addGroup = (title: string, items: Array<ApprovalChangeItem | null>) => {
    const changed = items.filter((item): item is ApprovalChangeItem => Boolean(item));
    if (changed.length) groups.push({ title, items: changed });
  };

  addGroup("اطلاعات کلی پروژه", [
    changedItem("نام پروژه", base.name, proposed.name),
    changedItem("وضعیت پروژه", base.status, proposed.status),
    changedItem("کارفرما", base.client, proposed.client),
    changedItem("نوع کارفرما", base.clientType, proposed.clientType),
    changedItem("مدیر پروژه", base.manager, proposed.manager),
    changedItem("کد مرکز هزینه", base.costCenterCode, proposed.costCenterCode),
    changedItem("نوع مالی قرارداد", base.contractFinancialType, proposed.contractFinancialType),
    changedItem("نوع ارز", base.currencyType, proposed.currencyType),
  ]);

  addGroup("اطلاعات تکمیلی پروژه", proposed.dashboard.projectInfo.map((row, index) => changedItem(row[0], base.dashboard.projectInfo[index]?.[1], row[1])));

  proposed.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    const baseDataset = base.dashboard.sCurveChart.datasets[datasetIndex];
    const items = proposed.dashboard.sCurveChart.labels.flatMap((month, monthIndex) => [
      changedItem(month, baseDataset?.data?.[monthIndex], dataset.data?.[monthIndex]),
      dataset.amountData || baseDataset?.amountData ? changedItem(`${month} - مبلغ`, baseDataset?.amountData?.[monthIndex], dataset.amountData?.[monthIndex]) : null,
    ]);
    addGroup(dataset.label || `داده پیشرفت ${datasetIndex + 1}`, items);
  });

  proposed.dashboard.kpis.forEach((kpi, index) => {
    const previous = base.dashboard.kpis[index];
    addGroup(kpi.title, [changedItem("مقدار", previous?.value, kpi.value), changedItem("درصد", previous?.percent, kpi.percent)]);
  });

  addGroup("پیشرفت کل", [changedItem("مقدار", base.dashboard.progress.percent, proposed.dashboard.progress.percent)]);
  proposed.dashboard.progress.stats.forEach((stat, index) => addGroup(stat.label, [changedItem("مقدار", base.dashboard.progress.stats[index]?.value, stat.value)]));

  const pairSections: Array<[string, ProjectRecord["dashboard"]["costRows"], ProjectRecord["dashboard"]["costRows"]]> = [
    ["صورت وضعیت‌ها", base.dashboard.costRows, proposed.dashboard.costRows],
    ["اطلاعات قرارداد", base.dashboard.contractRows, proposed.dashboard.contractRows],
    ["اطلاعات بودجه", base.dashboard.budgetRows, proposed.dashboard.budgetRows],
    ["بودجه تعریف شده", base.dashboard.definedCosts, proposed.dashboard.definedCosts],
    ["بودجه مصرف شده", base.dashboard.actualCosts, proposed.dashboard.actualCosts],
  ];
  pairSections.forEach(([title, previousRows, nextRows]) => addGroup(title, nextRows.map((row, index) => changedItem(row[0], previousRows[index]?.[1], row[1]))));
  addGroup("محاسبات بودجه", [
    changedItem(proposed.dashboard.budgetEquivalent[0], base.dashboard.budgetEquivalent[1], proposed.dashboard.budgetEquivalent[1]),
    changedItem(proposed.dashboard.budgetRemaining[0], base.dashboard.budgetRemaining[1], proposed.dashboard.budgetRemaining[1]),
  ]);
  return groups;
}

function userName(user: AccessUser) {
  return `${user.firstName} ${user.lastName}`.trim() || user.username;
}

function rolePermissions(data: DashboardData, user: AccessUser) {
  return data.accessControl?.roles.find((role) => role.id === user.roleId)?.permissions ?? [];
}

function isFinalApprover(data: DashboardData, user: AccessUser) {
  const permissions = rolePermissions(data, user);
  return user.roleId === "executiveViewer" || user.title === "مدیرعامل" || permissions.includes("approveCeo") || permissions.includes("adminAll");
}

function isSeniorApprover(data: DashboardData, user: AccessUser) {
  return rolePermissions(data, user).includes("approveSenior") && !isFinalApprover(data, user);
}

function appendWorkflowAudit(data: DashboardData, action: string, actor: AccessUser, task: ApprovalTask) {
  const now = new Date().toISOString();
  return {
    ...data,
    accessAudit: [
      ...(data.accessAudit ?? []),
      {
        action,
        actorUserId: actor.id,
        actorUserName: userName(actor),
        createdAt: now,
        delegatedFromUserIds: [],
        delegatedFromUserNames: [],
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        projectId: task.projectId,
        projectName: task.projectName,
      },
    ].slice(-200),
  };
}

function trackingActor(user: AccessUser) {
  return {
    displayName: userName(user),
    id: user.id,
    roleId: user.roleId,
    username: user.username,
  };
}

export function approvalTasksVisibleToUser(data: DashboardData, user: AccessUser) {
  return (data.approvalTasks ?? []).filter(
    (task) =>
      task.currentApproverUserId === user.id ||
      task.submitterUserId === user.id ||
      task.history.some((item) => item.actorUserId === user.id),
  );
}

export function buildApproverChain(data: DashboardData, submitter: AccessUser) {
  const users = data.accessControl?.users ?? [];
  const usersById = new Map(users.map((user) => [user.id, user]));
  const visited = new Set([submitter.id]);
  const chain: string[] = [];
  let managerId = submitter.managerId;

  while (managerId) {
    if (visited.has(managerId)) throw new Error("زنجیره تایید دارای چرخه است.");
    visited.add(managerId);
    const manager = usersById.get(managerId);
    if (!manager || manager.status !== "active") throw new Error("مسیر تایید برای این کاربر کامل نیست.");
    if (isSeniorApprover(data, manager)) {
      chain.push(manager.id);
      return chain;
    }
    if (isFinalApprover(data, manager)) break;
    managerId = manager.managerId;
  }

  throw new Error("مسیر تایید برای این کاربر کامل نیست.");
}

function buildProjectApproverChain(data: DashboardData, project: ProjectRecord) {
  const users = data.accessControl?.users ?? [];
  const owner = (data.accessControl?.dataOwners ?? []).find((item) => item.projectId === project.id);
  const explicitApprover = users.find((user) => user.id === owner?.approverUserId && user.status === "active");
  if (explicitApprover && isSeniorApprover(data, explicitApprover)) return [explicitApprover.id];

  const projectUser = users.find((user) =>
    user.status === "active" &&
    (user.id === project.managerUserId || user.id === owner?.userId || user.projectIds.includes(project.id)),
  );
  if (!projectUser) throw new Error("مسیر تایید برای این پروژه تعریف نشده است.");
  return buildApproverChain(data, projectUser);
}

export function submitProjectForApproval(data: DashboardData, proposedProject: ProjectRecord, submitter: AccessUser, comment?: string) {
  const baseProject = data.projects.find((project) => project.id === proposedProject.id);
  if (!baseProject) throw new Error("پروژه نهایی برای ایجاد درخواست تایید پیدا نشد.");
  if ((data.approvalTasks ?? []).some((task) => task.projectId === proposedProject.id && (task.status === "pending" || task.status === "approved"))) {
    throw new Error("برای این پروژه یک درخواست تایید فعال وجود دارد.");
  }
  const approverChainUserIds = rolePermissions(data, submitter).includes("adminAll")
    ? buildProjectApproverChain(data, proposedProject)
    : buildApproverChain(data, submitter);
  if (!approverChainUserIds.length) throw new Error("مسیر تایید برای این کاربر کامل نیست.");
  const now = new Date().toISOString();
  const task: ApprovalTask = {
    approverChainUserIds,
    baseProject,
    createdAt: now,
    currentApproverIndex: 0,
    currentApproverUserId: approverChainUserIds[0],
    history: [{ action: "submit", actorUserId: submitter.id, actorUserName: userName(submitter), comment: comment?.trim() || undefined, createdAt: now, seenByUserIds: [submitter.id] }],
    id: `approval-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    projectId: proposedProject.id,
    projectName: proposedProject.name,
    proposedProject,
    status: "pending",
    submitterUserId: submitter.id,
    submitterUserName: userName(submitter),
    updatedAt: now,
  };
  const tracked = trackProjectChange(
    { ...data, approvalTasks: [...(data.approvalTasks ?? []), task] },
    {
      actor: trackingActor(submitter),
      comment,
      metadata: { approvalTaskId: task.id },
      nextValue: proposedProject,
      operation: OperationCatalog.Project.SubmitForApproval,
      previousValue: baseProject,
      projectId: proposedProject.id,
      projectName: proposedProject.name,
      reason: comment,
      source: "workflow",
      workflow: {
        approvalStepId: approverChainUserIds[0],
        approvalStepIndex: 0,
        approvalStepName: "submit",
        id: task.id,
        state: "pending",
        type: "approval",
      },
    },
  );
  task.changeCorrelationId = tracked.transaction?.correlationId;
  task.changedFieldCount = tracked.fieldChanges.length;
  task.changedFieldsSummary = tracked.transaction?.metadata?.changedFieldsSummary as string[] | undefined;
  task.changeTransactionId = tracked.transaction?.id;
  const nextData = {
    ...tracked.data,
    approvalTasks: (tracked.data.approvalTasks ?? []).map((item) => item.id === task.id ? task : item),
  };
  return { data: appendWorkflowAudit(nextData, "ارسال برای تایید", submitter, task), task };
}

export function publishProjectDirectlyAsAdmin(
  data: DashboardData,
  proposedProject: ProjectRecord,
  admin: AccessUser,
  comment?: string,
) {
  if (!rolePermissions(data, admin).includes("adminAll")) throw new Error("این عملیات فقط برای ادمین مجاز است.");
  const baseProject = data.projects.find((project) => project.id === proposedProject.id);
  if (!baseProject) throw new Error("پروژه نهایی برای انتشار پیدا نشد.");
  const publishedData = {
    ...data,
    projects: data.projects.map((project) => project.id === proposedProject.id ? proposedProject : project),
  };
  const tracked = trackProjectChange(publishedData, {
    actor: trackingActor(admin),
    comment: "انتشار مستقیم توسط ادمین",
    metadata: { directAdminPublish: true, submitterComment: comment?.trim() || undefined },
    nextValue: proposedProject,
    operation: OperationCatalog.Project.Publish,
    previousValue: baseProject,
    projectId: proposedProject.id,
    projectName: proposedProject.name,
    reason: "انتشار مستقیم توسط ادمین",
    source: "workflow",
  }).data;
  return {
    ...tracked,
    accessAudit: [
      ...(tracked.accessAudit ?? []),
      {
        action: "انتشار مستقیم توسط ادمین",
        actorUserId: admin.id,
        actorUserName: userName(admin),
        createdAt: new Date().toISOString(),
        delegatedFromUserIds: [],
        delegatedFromUserNames: [],
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        projectId: proposedProject.id,
        projectName: proposedProject.name,
      },
    ].slice(-200),
  };
}

export function approveApprovalTask(data: DashboardData, taskId: string, approver: AccessUser, comment?: string) {
  const task = (data.approvalTasks ?? []).find((item) => item.id === taskId);
  if (!task || task.status !== "pending" || task.currentApproverUserId !== approver.id) throw new Error("این درخواست در کارتابل تایید شما نیست.");
  if (!isSeniorApprover(data, approver)) throw new Error("این درخواست در کارتابل تایید شما نیست.");
  const now = new Date().toISOString();
  const history = [...task.history, { action: "approve" as const, actorUserId: approver.id, actorUserName: userName(approver), comment, createdAt: now, seenByUserIds: [approver.id] }];
  const shouldPublish = isSeniorApprover(data, approver);
  if (shouldPublish) {
    const currentProject = data.projects.find((project) => project.id === task.projectId);
    if (!currentProject || JSON.stringify(currentProject) !== JSON.stringify(task.baseProject)) {
      throw new Error("اطلاعات پروژه از زمان ارسال تغییر کرده است. لطفاً مجدداً بررسی شود.");
    }
  }
  const updatedTask: ApprovalTask = shouldPublish
    ? { ...task, currentApproverUserId: "", history: [...history, { action: "publish", actorUserId: approver.id, actorUserName: userName(approver), createdAt: now, seenByUserIds: [approver.id] }], status: "published", updatedAt: now }
    : { ...task, currentApproverIndex: task.currentApproverIndex + 1, currentApproverUserId: task.approverChainUserIds[task.currentApproverIndex + 1], history, status: "pending", updatedAt: now };
  const approvedData = {
    ...data,
    approvalTasks: (data.approvalTasks ?? []).map((item) => item.id === taskId ? updatedTask : item),
    projects: shouldPublish ? data.projects.map((project) => project.id === task.projectId ? task.proposedProject : project) : data.projects,
  };
  const trackedApprovalData = trackApprovalChange(approvedData, {
    actor: trackingActor(approver),
    approvalTaskId: updatedTask.id,
    approvalTaskName: updatedTask.projectName,
    comment,
    metadata: { projectId: updatedTask.projectId, publishTriggered: shouldPublish },
    nextValue: updatedTask,
    operation: OperationCatalog.Approval.Approve,
    previousValue: task,
    projectId: updatedTask.projectId,
    projectName: updatedTask.projectName,
    reason: comment,
    source: "workflow",
    workflow: {
      approvalStepId: approver.id,
      approvalStepIndex: updatedTask.currentApproverIndex,
      approvalStepName: shouldPublish ? "publish" : "approve",
      id: updatedTask.id,
      state: updatedTask.status,
      type: "approval",
    },
  }).data;
  const trackedData = shouldPublish
    ? trackProjectChange(trackedApprovalData, {
        actor: trackingActor(approver),
        metadata: { approvalTaskId: updatedTask.id },
        nextValue: task.proposedProject,
        operation: OperationCatalog.Project.Publish,
        previousValue: task.baseProject,
        projectId: task.projectId,
        projectName: task.projectName,
        source: "workflow",
        workflow: {
          approvalStepId: approver.id,
          approvalStepIndex: updatedTask.currentApproverIndex,
          approvalStepName: "publish",
          id: updatedTask.id,
          state: updatedTask.status,
          type: "approval",
        },
      }).data
    : trackApprovalChange(trackedApprovalData, {
        actor: trackingActor(approver),
        approvalTaskId: updatedTask.id,
        approvalTaskName: updatedTask.projectName,
        metadata: { forwardedToUserId: updatedTask.currentApproverUserId, projectId: updatedTask.projectId },
        nextValue: updatedTask,
        operation: OperationCatalog.Approval.Forward,
        previousValue: task,
        projectId: updatedTask.projectId,
        projectName: updatedTask.projectName,
        source: "workflow",
        workflow: {
          approvalStepId: updatedTask.currentApproverUserId,
          approvalStepIndex: updatedTask.currentApproverIndex,
          approvalStepName: "forward",
          id: updatedTask.id,
          state: updatedTask.status,
          type: "approval",
        },
      }).data;
  const withApprovalAudit = appendWorkflowAudit(trackedData, "تایید درخواست", approver, updatedTask);
  return appendWorkflowAudit(withApprovalAudit, shouldPublish ? "انتشار نهایی" : "ارسال به تاییدکننده بعدی", approver, updatedTask);
}

export function rejectApprovalTask(data: DashboardData, taskId: string, approver: AccessUser, comment: string) {
  const task = (data.approvalTasks ?? []).find((item) => item.id === taskId);
  if (!task || task.status !== "pending" || task.currentApproverUserId !== approver.id) throw new Error("این درخواست در کارتابل تایید شما نیست.");
  const now = new Date().toISOString();
  const updatedTask: ApprovalTask = { ...task, currentApproverUserId: task.submitterUserId, history: [...task.history, { action: "reject", actorUserId: approver.id, actorUserName: userName(approver), comment, createdAt: now, seenByUserIds: [approver.id] }], status: "rejected", updatedAt: now };
  const rejectedData = trackApprovalChange(
    { ...data, approvalTasks: (data.approvalTasks ?? []).map((item) => item.id === taskId ? updatedTask : item) },
    {
      actor: trackingActor(approver),
      approvalTaskId: updatedTask.id,
      approvalTaskName: updatedTask.projectName,
      comment,
      nextValue: updatedTask,
      operation: OperationCatalog.Approval.Reject,
      previousValue: task,
      projectId: updatedTask.projectId,
      projectName: updatedTask.projectName,
      reason: comment,
      source: "workflow",
      workflow: {
        approvalStepId: approver.id,
        approvalStepIndex: updatedTask.currentApproverIndex,
        approvalStepName: "reject",
        id: updatedTask.id,
        state: updatedTask.status,
        type: "approval",
      },
    },
  ).data;
  return appendWorkflowAudit(rejectedData, "رد درخواست", approver, updatedTask);
}

export function markApprovalTasksRead(data: DashboardData, taskIds: string[], userId: string) {
  const ids = new Set(taskIds);
  if (!ids.size || !userId) return data;
  return {
    ...data,
    approvalTasks: (data.approvalTasks ?? []).map((task) => ids.has(task.id)
      ? {
          ...task,
          history: task.history.map((item) => item.seenByUserIds?.includes(userId)
            ? item
            : { ...item, seenByUserIds: [...(item.seenByUserIds ?? []), userId] }),
        }
      : task),
  };
}
