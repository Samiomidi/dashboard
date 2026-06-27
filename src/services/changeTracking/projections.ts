import { createProjection } from "./changeStore";
import type { BusinessTransaction, ChangeTrackingProjection, ChangeTrackingState, TrackedEvent } from "./schema";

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

