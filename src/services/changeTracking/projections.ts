import { createProjection } from "./changeStore";
import type { BusinessTransaction, ChangeTrackingProjection, ChangeTrackingState, FieldChange, TrackedEvent } from "./schema";

type TimelineItem = {
  actorName?: string;
  id: string;
  operationKey: string;
  timestamp: string;
  type: "event" | "transaction";
};

function actorName(item: { actor?: { displayName?: string; username?: string } }) {
  return item.actor?.displayName ?? item.actor?.username;
}

export type ChangeTrackingListItem = {
  actorId?: string;
  actorName?: string;
  comment?: string;
  correlationId?: string;
  entityId?: string;
  entityLabel?: string;
  entityType?: string;
  fieldChanges: FieldChange[];
  id: string;
  metadata?: Record<string, unknown>;
  module: string;
  operationAction: string;
  operationCategory: string;
  operationKey: string;
  projectId?: string;
  projectName?: string;
  route?: string;
  screen?: string;
  sessionId?: string;
  severity: string;
  source: string;
  timestamp: string;
  transactionId?: string;
  workflowApprovalStepName?: string;
  workflowId?: string;
};

function inferProject(item: TrackedEvent | BusinessTransaction) {
  const relatedProject = item.entity?.type === "project"
    ? item.entity
    : item.metadata?.projectId
      ? {
          id: String(item.metadata.projectId),
          label: typeof item.metadata.projectName === "string" ? item.metadata.projectName : undefined,
        }
      : undefined;
  return {
    projectId: relatedProject?.id,
    projectName: relatedProject?.label,
  };
}

function toListItem(item: TrackedEvent | BusinessTransaction): ChangeTrackingListItem {
  const project = inferProject(item);
  return {
    actorId: item.actor?.id,
    actorName: actorName(item),
    comment: item.comment ?? ("reason" in item ? item.reason : undefined),
    correlationId: item.correlationId,
    entityId: item.entity?.id,
    entityLabel: item.entity?.label,
    entityType: item.entity?.type,
    fieldChanges: "fieldChanges" in item ? item.fieldChanges : [],
    id: item.id,
    metadata: item.metadata,
    module: item.operation.module,
    operationAction: item.operation.action,
    operationCategory: item.operation.category,
    operationKey: item.operation.key,
    projectId: project.projectId,
    projectName: project.projectName,
    route: item.context.route,
    screen: item.context.screen,
    sessionId: item.context.sessionId,
    severity: item.operation.defaultSeverity,
    source: item.context.source,
    timestamp: "timestamp" in item ? item.timestamp : item.startedAt,
    transactionId: "transactionId" in item ? item.transactionId : item.id,
    workflowApprovalStepName: item.workflow?.approvalStepName,
    workflowId: item.workflow?.id,
  };
}

function groupLabel(fieldPath: string) {
  if (/^name$|^status$|^client|^manager|^costCenter|^currency|^contractFinancialType/.test(fieldPath)) return "اطلاعات کلی پروژه";
  if (/costRows|financial|received|payment|advance|remaining/i.test(fieldPath)) return "اطلاعات مالی";
  if (/budget|definedCosts|actualCosts/i.test(fieldPath)) return "بودجه";
  if (/progress|sCurve|stats/i.test(fieldPath)) return "پیشرفت";
  if (/contractRows/i.test(fieldPath)) return "قرارداد";
  if (/accessControl|role|permission|delegate|managerId|projectIds|user/i.test(fieldPath)) return "دسترسی‌ها";
  return "سایر";
}

export function toAuditLogProjection(state: ChangeTrackingState) {
  return createProjection(
    "auditLog",
    state.events
      .filter((item) => item.operation.projectionTags.includes("audit"))
      .map((item) => ({
        actorName: actorName(item),
        entity: item.entity,
        id: item.id,
        operationKey: item.operation.key,
        severity: item.operation.defaultSeverity,
        timestamp: item.timestamp,
      })),
  );
}

export function toActivityLogProjection(state: ChangeTrackingState) {
  return createProjection(
    "activityLog",
    [...state.transactions, ...state.events]
      .filter((item) => item.operation.projectionTags.includes("activity"))
      .map((item) => ({
        actorName: actorName(item),
        id: item.id,
        operationKey: item.operation.key,
        timestamp: "timestamp" in item ? item.timestamp : item.startedAt,
        type: "timestamp" in item ? "event" : "transaction",
      })),
  );
}

export function toTimelineProjection(state: ChangeTrackingState): ChangeTrackingProjection<TimelineItem> {
  const items: TimelineItem[] = [...state.transactions, ...state.events]
    .filter((item) => item.operation.projectionTags.includes("timeline"))
    .map((item) => ({
      actorName: actorName(item),
      id: item.id,
      operationKey: item.operation.key,
      timestamp: "timestamp" in item ? item.timestamp : item.startedAt,
      type: "timestamp" in item ? "event" : "transaction",
    }))
    .sort((left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime());
  return createProjection("timeline", items);
}

export function toApprovalHistoryProjection(state: ChangeTrackingState) {
  return createProjection(
    "approvalHistory",
    state.transactions
      .filter((item) => item.operation.projectionTags.includes("approval"))
      .map((item: BusinessTransaction) => ({
        actorName: actorName(item),
        approvalStepName: item.workflow?.approvalStepName,
        id: item.id,
        operationKey: item.operation.key,
        status: item.status,
        workflowId: item.workflow?.id,
      })),
  );
}

export function toVersionHistoryProjection(state: ChangeTrackingState) {
  const transactionById = new Map(state.transactions.map((item) => [item.id, item]));
  return createProjection(
    "versionHistory",
    state.snapshots.map((item) => ({
      capturedAt: item.capturedAt,
      entity: item.entity,
      id: item.id,
      operationKey: item.transactionId ? transactionById.get(item.transactionId)?.operation.key : undefined,
      transactionId: item.transactionId,
      version: item.version,
    })),
  );
}

export function getRecentEvents(state: ChangeTrackingState, limit = 20) {
  return [...state.events]
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime())
    .slice(0, limit)
    .map(toListItem);
}

export function getCriticalEvents(state: ChangeTrackingState) {
  return state.events
    .filter((item) => item.operation.defaultSeverity === "critical")
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime())
    .map(toListItem);
}

export function getUserActivity(state: ChangeTrackingState, userId: string) {
  return [...state.events, ...state.transactions]
    .filter((item) => item.actor?.id === userId)
    .sort((left, right) => new Date(("timestamp" in right ? right.timestamp : right.startedAt)).getTime() - new Date(("timestamp" in left ? left.timestamp : left.startedAt)).getTime())
    .map(toListItem);
}

export function getProjectTimeline(state: ChangeTrackingState, projectId: string) {
  return [...state.events, ...state.transactions]
    .filter((item) => inferProject(item).projectId === projectId || (item.entity?.type === "project" && item.entity.id === projectId))
    .sort((left, right) => new Date(("timestamp" in right ? right.timestamp : right.startedAt)).getTime() - new Date(("timestamp" in left ? left.timestamp : left.startedAt)).getTime())
    .map(toListItem);
}

export function getApprovalChangeDetails(state: ChangeTrackingState, approvalTaskId: string) {
  const transaction = state.transactions.find((item) => item.workflow?.id === approvalTaskId || item.id === approvalTaskId);
  const event = state.events.find((item) => item.transactionId === transaction?.id || item.workflow?.id === approvalTaskId);
  const fieldChanges = event?.fieldChanges ?? [];
  const groupedChanges = fieldChanges.reduce<Record<string, FieldChange[]>>((result, change) => {
    const label = groupLabel(change.fieldPath);
    result[label] = [...(result[label] ?? []), change];
    return result;
  }, {});
  return {
    event,
    fieldChanges,
    groupedChanges,
    transaction,
  };
}

export function filterChangeTrackingEvents(
  items: ChangeTrackingListItem[],
  filters: {
    action?: string;
    category?: string;
    dateFrom?: string;
    dateTo?: string;
    module?: string;
    projectId?: string;
    query?: string;
    severity?: string;
    userId?: string;
  },
) {
  const query = filters.query?.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.userId && item.actorId !== filters.userId) return false;
    if (filters.projectId && item.projectId !== filters.projectId) return false;
    if (filters.module && item.module !== filters.module) return false;
    if (filters.category && item.operationCategory !== filters.category) return false;
    if (filters.action && item.operationKey !== filters.action) return false;
    if (filters.severity && item.severity !== filters.severity) return false;
    if (filters.dateFrom && new Date(item.timestamp).getTime() < new Date(filters.dateFrom).getTime()) return false;
    if (filters.dateTo && new Date(item.timestamp).getTime() > new Date(filters.dateTo).getTime()) return false;
    if (!query) return true;
    return [
      item.actorName,
      item.comment,
      item.entityLabel,
      item.entityType,
      item.module,
      item.operationAction,
      item.operationCategory,
      item.operationKey,
      item.projectName,
      item.projectId,
      item.severity,
    ].some((value) => String(value ?? "").toLowerCase().includes(query));
  });
}
