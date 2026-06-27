export type ChangeTrackingSeverity = "info" | "warning" | "critical";
export type ChangeTrackingSource = "ui" | "api" | "import" | "export" | "workflow" | "system";
export type FieldChangeKind = "added" | "updated" | "removed";
export type FieldValueType =
  | "array"
  | "boolean"
  | "date"
  | "null"
  | "number"
  | "object"
  | "string"
  | "unknown";

export interface EntityRef {
  id: string;
  type: string;
  key?: string;
  label?: string;
  module?: string;
  parent?: {
    id: string;
    type: string;
  };
}

export interface SnapshotRef {
  entityId: string;
  entityType: string;
  snapshotId: string;
  version?: number | string;
}

export interface ActorRef {
  id: string;
  username?: string;
  displayName?: string;
  roleId?: string;
  delegatedFromUserId?: string;
  delegatedFromUserName?: string;
}

export interface ContextRef {
  deviceModel?: string;
  ipAddress?: string;
  route?: string;
  screen?: string;
  sessionId?: string;
  source: ChangeTrackingSource;
  userAgent?: string;
}

export interface WorkflowInstanceRef {
  approvalStepId?: string;
  approvalStepIndex?: number;
  approvalStepName?: string;
  id?: string;
  state?: string;
  type?: string;
}

export interface OperationRelation {
  id: string;
  relation: "child" | "parent" | "related";
  type: "event" | "snapshot" | "transaction";
}

export interface FieldChange {
  changeType: FieldChangeKind;
  dataType: FieldValueType;
  displayNextValue: string;
  displayPreviousValue: string;
  fieldLabel: string;
  fieldPath: string;
  nextValue: unknown;
  previousValue: unknown;
}

export interface EntitySnapshot {
  capturedAt: string;
  entity: EntityRef;
  id: string;
  metadata?: Record<string, unknown>;
  reason?: string;
  snapshot: unknown;
  transactionId?: string;
  version?: number | string;
}

export interface OperationDefinition {
  action: string;
  category: string;
  defaultEntityType: string;
  defaultSeverity: ChangeTrackingSeverity;
  key: string;
  module: string;
  projectionTags: string[];
  requiresDiff: boolean;
  requiresSnapshot: boolean;
  requiresTransaction: boolean;
}

export interface TrackedEvent {
  actor?: ActorRef;
  comment?: string;
  context: ContextRef;
  correlationId?: string;
  entity?: EntityRef;
  fieldChanges: FieldChange[];
  id: string;
  metadata?: Record<string, unknown>;
  operation: OperationDefinition;
  relations: OperationRelation[];
  snapshotRefs: SnapshotRef[];
  timestamp: string;
  transactionId?: string;
  version?: number | string;
  workflow?: WorkflowInstanceRef;
}

export interface BusinessTransaction {
  actor?: ActorRef;
  comment?: string;
  completedAt?: string;
  context: ContextRef;
  correlationId: string;
  entity?: EntityRef;
  eventIds: string[];
  id: string;
  metadata?: Record<string, unknown>;
  operation: OperationDefinition;
  parentRelations: OperationRelation[];
  reason?: string;
  snapshotIds: string[];
  startedAt: string;
  status: "completed" | "failed" | "pending";
  version?: number | string;
  workflow?: WorkflowInstanceRef;
}

export interface ChangeTrackingProjection<TItem = unknown> {
  generatedAt: string;
  items: TItem[];
  name: string;
}

export interface ChangeTrackingState {
  events: TrackedEvent[];
  projections?: Record<string, ChangeTrackingProjection>;
  snapshots: EntitySnapshot[];
  transactions: BusinessTransaction[];
}

