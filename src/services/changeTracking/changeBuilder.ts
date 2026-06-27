import { createActorRef, createContextRef, createEntityRef, createWorkflowRef } from "./context";
import { diffEntities } from "./diff";
import type {
  BusinessTransaction,
  EntitySnapshot,
  OperationDefinition,
  SnapshotRef,
  TrackedEvent,
} from "./schema";

function nextId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function captureDiff(previousValue: unknown, nextValue: unknown) {
  return diffEntities(previousValue, nextValue);
}

export function captureSnapshot(input: {
  entity: Parameters<typeof createEntityRef>[0];
  metadata?: Record<string, unknown>;
  reason?: string;
  snapshot: unknown;
  transactionId?: string;
  version?: number | string;
}): EntitySnapshot {
  const entity = createEntityRef(input.entity);
  if (!entity) throw new Error("Snapshot entity reference is required.");
  return {
    capturedAt: new Date().toISOString(),
    entity,
    id: nextId("snapshot"),
    metadata: input.metadata,
    reason: input.reason,
    snapshot: input.snapshot,
    transactionId: input.transactionId,
    version: input.version,
  };
}

export function createTrackedEvent(input: {
  actor?: Parameters<typeof createActorRef>[0];
  comment?: string;
  context?: Parameters<typeof createContextRef>[0];
  correlationId?: string;
  entity?: Parameters<typeof createEntityRef>[0];
  fieldChanges?: TrackedEvent["fieldChanges"];
  metadata?: Record<string, unknown>;
  operation: OperationDefinition;
  relations?: TrackedEvent["relations"];
  snapshotRefs?: SnapshotRef[];
  timestamp?: string;
  transactionId?: string;
  version?: number | string;
  workflow?: Parameters<typeof createWorkflowRef>[0];
}): TrackedEvent {
  return {
    actor: createActorRef(input.actor),
    comment: input.comment,
    context: createContextRef(input.context),
    correlationId: input.correlationId,
    entity: createEntityRef(input.entity),
    fieldChanges: input.fieldChanges ?? [],
    id: nextId("event"),
    metadata: input.metadata,
    operation: input.operation,
    relations: input.relations ?? [],
    snapshotRefs: input.snapshotRefs ?? [],
    timestamp: input.timestamp ?? new Date().toISOString(),
    transactionId: input.transactionId,
    version: input.version,
    workflow: createWorkflowRef(input.workflow),
  };
}

export function createBusinessTransaction(input: {
  actor?: Parameters<typeof createActorRef>[0];
  comment?: string;
  context?: Parameters<typeof createContextRef>[0];
  correlationId?: string;
  entity?: Parameters<typeof createEntityRef>[0];
  eventIds?: string[];
  metadata?: Record<string, unknown>;
  operation: OperationDefinition;
  parentRelations?: BusinessTransaction["parentRelations"];
  reason?: string;
  snapshotIds?: string[];
  startedAt?: string;
  status?: BusinessTransaction["status"];
  version?: number | string;
  workflow?: Parameters<typeof createWorkflowRef>[0];
}): BusinessTransaction {
  return {
    actor: createActorRef(input.actor),
    comment: input.comment,
    context: createContextRef(input.context),
    correlationId: input.correlationId ?? nextId("corr"),
    entity: createEntityRef(input.entity),
    eventIds: input.eventIds ?? [],
    id: nextId("tx"),
    metadata: input.metadata,
    operation: input.operation,
    parentRelations: input.parentRelations ?? [],
    reason: input.reason,
    snapshotIds: input.snapshotIds ?? [],
    startedAt: input.startedAt ?? new Date().toISOString(),
    status: input.status ?? "pending",
    version: input.version,
    workflow: createWorkflowRef(input.workflow),
  };
}

export function startTransaction(input: Parameters<typeof createBusinessTransaction>[0]) {
  return createBusinessTransaction(input);
}

export function appendEvent(transaction: BusinessTransaction, event: TrackedEvent) {
  if (!transaction.eventIds.includes(event.id)) transaction.eventIds.push(event.id);
  event.transactionId = transaction.id;
  if (!event.correlationId) event.correlationId = transaction.correlationId;
  return { event, transaction };
}

export function finalizeTransaction(
  transaction: BusinessTransaction,
  status: BusinessTransaction["status"] = "completed",
  completedAt = new Date().toISOString(),
) {
  transaction.status = status;
  transaction.completedAt = completedAt;
  return transaction;
}

