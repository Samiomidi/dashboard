import type { DashboardData } from "../../types/dashboard";
import { appendEvent, captureDiff, captureSnapshot, createTrackedEvent, finalizeTransaction, startTransaction } from "./changeBuilder";
import { createMemoryChangeTrackingStore } from "./changeStore";
import { toActivityLogProjection, toApprovalHistoryProjection, toAuditLogProjection, toTimelineProjection, toVersionHistoryProjection } from "./projections";
import type { ActorRef, BusinessTransaction, ContextRef, EntityRef, FieldChange, OperationDefinition, OperationRelation, TrackedEvent, WorkflowInstanceRef } from "./schema";

function runtimeContext(source: ContextRef["source"], context?: Partial<ContextRef>): ContextRef {
  const route = context?.route ?? (typeof window === "undefined" ? undefined : `${window.location.pathname}${window.location.search}${window.location.hash}`);
  const userAgent = context?.userAgent ?? (typeof navigator === "undefined" ? undefined : navigator.userAgent);
  let sessionId = context?.sessionId ?? (typeof sessionStorage === "undefined" ? undefined : sessionStorage.getItem("dashboard-change-session-id") ?? undefined);
  if (typeof sessionStorage !== "undefined" && !sessionId) {
    sessionId = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem("dashboard-change-session-id", sessionId);
  }
  return {
    ...context,
    route,
    sessionId,
    source,
    userAgent,
  };
}

function changedFieldsSummary(changes: FieldChange[]) {
  return Array.from(new Set(changes.map((change) => change.fieldLabel || change.fieldPath).filter(Boolean))).slice(0, 20);
}

function withProjections(data: DashboardData, store: ReturnType<typeof createMemoryChangeTrackingStore>) {
  const state = store.getState();
  const nextState = {
    ...state,
    projections: {
      activityLog: toActivityLogProjection(state),
      approvalHistory: toApprovalHistoryProjection(state),
      auditLog: toAuditLogProjection(state),
      timeline: toTimelineProjection(state),
      versionHistory: toVersionHistoryProjection(state),
    },
  };
  return { ...data, changeTracking: nextState };
}

type TrackBusinessTransactionInput = {
  actor?: Partial<ActorRef>;
  comment?: string;
  context?: Partial<ContextRef>;
  entity?: Partial<EntityRef>;
  metadata?: Record<string, unknown>;
  nextValue?: unknown;
  operation: OperationDefinition;
  parentRelations?: OperationRelation[];
  previousValue?: unknown;
  reason?: string;
  relatedEntity?: Partial<EntityRef>;
  skipIfNoChanges?: boolean;
  source?: ContextRef["source"];
  version?: number | string;
  workflow?: Partial<WorkflowInstanceRef>;
};

export function trackBusinessTransaction(data: DashboardData, input: TrackBusinessTransactionInput) {
  const fieldChanges = input.operation.requiresDiff ? captureDiff(input.previousValue, input.nextValue) : [];
  if ((input.skipIfNoChanges ?? input.operation.requiresDiff) && !fieldChanges.length) {
    return { data, event: null as TrackedEvent | null, fieldChanges, snapshots: [], transaction: null as BusinessTransaction | null };
  }

  const store = createMemoryChangeTrackingStore(data.changeTracking);
  const transaction = startTransaction({
    actor: input.actor,
    comment: input.comment,
    context: runtimeContext(input.source ?? "ui", input.context),
    entity: input.entity,
    metadata: {
      ...input.metadata,
      changedFieldCount: fieldChanges.length,
      changedFieldsSummary: changedFieldsSummary(fieldChanges),
    },
    operation: input.operation,
    parentRelations: input.parentRelations,
    reason: input.reason,
    version: input.version,
    workflow: input.workflow,
  });
  const snapshots = input.operation.requiresSnapshot && input.entity
    ? [
        captureSnapshot({
          entity: input.entity,
          metadata: { snapshotRole: "before", transactionOperation: input.operation.key },
          reason: input.reason,
          snapshot: input.previousValue,
          transactionId: transaction.id,
          version: input.version,
        }),
        captureSnapshot({
          entity: input.entity,
          metadata: { snapshotRole: "after", transactionOperation: input.operation.key },
          reason: input.reason,
          snapshot: input.nextValue,
          transactionId: transaction.id,
          version: input.version,
        }),
      ]
    : [];
  const event = createTrackedEvent({
    actor: input.actor,
    comment: input.comment,
    context: runtimeContext(input.source ?? "ui", input.context),
    entity: input.entity,
    fieldChanges,
    metadata: transaction.metadata,
    operation: input.operation,
    relations: input.relatedEntity
      ? [{ id: `${input.relatedEntity.type}:${input.relatedEntity.id}`, relation: "related", type: "transaction" }]
      : [],
    snapshotRefs: snapshots.map((snapshot) => ({
      entityId: snapshot.entity.id,
      entityType: snapshot.entity.type,
      snapshotId: snapshot.id,
      version: snapshot.version,
    })),
    transactionId: transaction.id,
    version: input.version,
    workflow: input.workflow,
  });

  appendEvent(transaction, event);
  snapshots.forEach((snapshot) => {
    transaction.snapshotIds.push(snapshot.id);
    store.saveSnapshot(snapshot);
  });
  store.saveEvents([event]);
  store.saveTransaction(finalizeTransaction(transaction));

  return {
    data: withProjections(data, store),
    event,
    fieldChanges,
    snapshots,
    transaction,
  };
}

export function trackChange(data: DashboardData, input: Omit<TrackBusinessTransactionInput, "skipIfNoChanges">) {
  return trackBusinessTransaction(data, { ...input, skipIfNoChanges: false });
}

export function trackProjectChange(
  data: DashboardData,
  input: Omit<TrackBusinessTransactionInput, "entity" | "relatedEntity"> & {
    projectId: string;
    projectName?: string;
    relatedEntity?: Partial<EntityRef>;
  },
) {
  return trackBusinessTransaction(data, {
    ...input,
    entity: {
      id: input.projectId,
      label: input.projectName,
      module: "project",
      type: "project",
    },
    relatedEntity: input.relatedEntity,
  });
}

export function trackApprovalChange(
  data: DashboardData,
  input: Omit<TrackBusinessTransactionInput, "entity" | "relatedEntity"> & {
    approvalTaskId: string;
    approvalTaskName?: string;
    projectId?: string;
    projectName?: string;
  },
) {
  return trackBusinessTransaction(data, {
    ...input,
    entity: {
      id: input.approvalTaskId,
      label: input.approvalTaskName,
      module: "approval",
      type: "approvalTask",
    },
    relatedEntity: input.projectId
      ? {
          id: input.projectId,
          label: input.projectName,
          module: "project",
          type: "project",
        }
      : undefined,
  });
}
