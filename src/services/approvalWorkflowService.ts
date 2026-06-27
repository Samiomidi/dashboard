import type { AccessUser, ApprovalTask, ApprovalTaskAction, ApprovalTaskStatus, DashboardData, ProjectRecord } from "../types/dashboard";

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

function canApprove(data: DashboardData, user: AccessUser) {
  const permissions = rolePermissions(data, user);
  return permissions.includes("approveSenior") || permissions.includes("approveCeo") || permissions.includes("adminAll");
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

export function approvalTasksVisibleToUser(data: DashboardData, user: AccessUser) {
  return (data.approvalTasks ?? []).filter((task) => task.currentApproverUserId === user.id || task.submitterUserId === user.id);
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
    if (canApprove(data, manager)) chain.push(manager.id);
    if (isFinalApprover(data, manager)) return chain;
    managerId = manager.managerId;
  }

  throw new Error("مسیر تایید برای این کاربر کامل نیست.");
}

export function submitProjectForApproval(data: DashboardData, proposedProject: ProjectRecord, submitter: AccessUser, comment?: string) {
  const baseProject = data.projects.find((project) => project.id === proposedProject.id);
  if (!baseProject) throw new Error("پروژه نهایی برای ایجاد درخواست تایید پیدا نشد.");
  if ((data.approvalTasks ?? []).some((task) => task.projectId === proposedProject.id && (task.status === "pending" || task.status === "approved"))) {
    throw new Error("برای این پروژه یک درخواست تایید فعال وجود دارد.");
  }
  const approverChainUserIds = buildApproverChain(data, submitter);
  if (!approverChainUserIds.length) throw new Error("مسیر تایید برای این کاربر کامل نیست.");
  const now = new Date().toISOString();
  const task: ApprovalTask = {
    approverChainUserIds,
    baseProject,
    createdAt: now,
    currentApproverIndex: 0,
    currentApproverUserId: approverChainUserIds[0],
    history: [{ action: "submit", actorUserId: submitter.id, actorUserName: userName(submitter), comment: comment?.trim() || undefined, createdAt: now }],
    id: `approval-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    projectId: proposedProject.id,
    projectName: proposedProject.name,
    proposedProject,
    status: "pending",
    submitterUserId: submitter.id,
    submitterUserName: userName(submitter),
    updatedAt: now,
  };
  const nextData = { ...data, approvalTasks: [...(data.approvalTasks ?? []), task] };
  return { data: appendWorkflowAudit(nextData, "ارسال برای تایید", submitter, task), task };
}

export function approveApprovalTask(data: DashboardData, taskId: string, approver: AccessUser, comment?: string) {
  const task = (data.approvalTasks ?? []).find((item) => item.id === taskId);
  if (!task || task.status !== "pending" || task.currentApproverUserId !== approver.id) throw new Error("این درخواست در کارتابل تایید شما نیست.");
  const now = new Date().toISOString();
  const history = [...task.history, { action: "approve" as const, actorUserId: approver.id, actorUserName: userName(approver), comment, createdAt: now }];
  const isLast = task.currentApproverIndex === task.approverChainUserIds.length - 1;
  if (isLast) {
    const currentProject = data.projects.find((project) => project.id === task.projectId);
    if (!currentProject || JSON.stringify(currentProject) !== JSON.stringify(task.baseProject)) {
      throw new Error("اطلاعات پروژه از زمان ارسال تغییر کرده است. لطفاً مجدداً بررسی شود.");
    }
  }
  const updatedTask: ApprovalTask = isLast
    ? { ...task, currentApproverUserId: "", history: [...history, { action: "publish", actorUserId: approver.id, actorUserName: userName(approver), createdAt: now }], status: "published", updatedAt: now }
    : { ...task, currentApproverIndex: task.currentApproverIndex + 1, currentApproverUserId: task.approverChainUserIds[task.currentApproverIndex + 1], history, status: "pending", updatedAt: now };
  const approvedData = {
    ...data,
    approvalTasks: (data.approvalTasks ?? []).map((item) => item.id === taskId ? updatedTask : item),
    projects: isLast ? data.projects.map((project) => project.id === task.projectId ? task.proposedProject : project) : data.projects,
  };
  const withApprovalAudit = appendWorkflowAudit(approvedData, "تایید درخواست", approver, updatedTask);
  return appendWorkflowAudit(withApprovalAudit, isLast ? "انتشار نهایی" : "ارسال به تاییدکننده بعدی", approver, updatedTask);
}

export function rejectApprovalTask(data: DashboardData, taskId: string, approver: AccessUser, comment: string) {
  const task = (data.approvalTasks ?? []).find((item) => item.id === taskId);
  if (!task || task.status !== "pending" || task.currentApproverUserId !== approver.id) throw new Error("این درخواست در کارتابل تایید شما نیست.");
  const now = new Date().toISOString();
  const updatedTask: ApprovalTask = { ...task, currentApproverUserId: task.submitterUserId, history: [...task.history, { action: "reject", actorUserId: approver.id, actorUserName: userName(approver), comment, createdAt: now }], status: "rejected", updatedAt: now };
  const rejectedData = { ...data, approvalTasks: (data.approvalTasks ?? []).map((item) => item.id === taskId ? updatedTask : item) };
  return appendWorkflowAudit(rejectedData, "رد درخواست", approver, updatedTask);
}
