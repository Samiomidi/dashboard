import type {
  BusinessTransaction,
  ChangeTrackingProjection,
  ChangeTrackingState,
  EntitySnapshot,
  TrackedEvent,
} from "./schema";

export interface ChangeTrackingStore {
  getState(): ChangeTrackingState;
  queryEntityHistory(entityType: string, entityId: string): {
    events: TrackedEvent[];
    snapshots: EntitySnapshot[];
    transactions: BusinessTransaction[];
  };
  queryTimeline(): Array<BusinessTransaction | TrackedEvent>;
  queryWorkflowHistory(workflowId: string): {
    events: TrackedEvent[];
    transactions: BusinessTransaction[];
  };
  saveEvents(events: TrackedEvent[]): ChangeTrackingState;
  saveSnapshot(snapshot: EntitySnapshot): ChangeTrackingState;
  saveTransaction(transaction: BusinessTransaction): ChangeTrackingState;
}

export function createEmptyChangeTrackingState(): ChangeTrackingState {
  return {
    events: [],
    projections: {},
    snapshots: [],
    transactions: [],
  };
}

export function createMemoryChangeTrackingStore(
  initialState: ChangeTrackingState = createEmptyChangeTrackingState(),
): ChangeTrackingStore {
  let state = initialState;

  function dedupeById<T extends { id: string }>(items: T[]) {
    return Array.from(new Map(items.map((item) => [item.id, item])).values());
  }

  function withState(nextState: ChangeTrackingState) {
    state = {
      events: dedupeById(nextState.events),
      projections: nextState.projections ?? {},
      snapshots: dedupeById(nextState.snapshots),
      transactions: dedupeById(nextState.transactions),
    };
    return state;
  }

  return {
    getState() {
      return state;
    },
    queryEntityHistory(entityType: string, entityId: string) {
      return {
        events: state.events.filter((item) => item.entity?.type === entityType && item.entity.id === entityId),
        snapshots: state.snapshots.filter((item) => item.entity.type === entityType && item.entity.id === entityId),
        transactions: state.transactions.filter((item) => item.entity?.type === entityType && item.entity.id === entityId),
      };
    },
    queryTimeline() {
      return [...state.transactions, ...state.events].sort((left, right) => {
        const leftTime = "timestamp" in left ? left.timestamp : left.startedAt;
        const rightTime = "timestamp" in right ? right.timestamp : right.startedAt;
        return new Date(leftTime).getTime() - new Date(rightTime).getTime();
      });
    },
    queryWorkflowHistory(workflowId: string) {
      return {
        events: state.events.filter((item) => item.workflow?.id === workflowId),
        transactions: state.transactions.filter((item) => item.workflow?.id === workflowId),
      };
    },
    saveEvents(events: TrackedEvent[]) {
      return withState({ ...state, events: [...state.events, ...events] });
    },
    saveSnapshot(snapshot: EntitySnapshot) {
      return withState({ ...state, snapshots: [...state.snapshots, snapshot] });
    },
    saveTransaction(transaction: BusinessTransaction) {
      return withState({ ...state, transactions: [...state.transactions, transaction] });
    },
  };
}

export function createProjection<TItem>(
  name: string,
  items: TItem[],
): ChangeTrackingProjection<TItem> {
  return {
    generatedAt: new Date().toISOString(),
    items,
    name,
  };
}

