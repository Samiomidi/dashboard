import type { ActorRef, ContextRef, EntityRef, WorkflowInstanceRef } from "./schema";

export function createActorRef(actor: Partial<ActorRef> | undefined): ActorRef | undefined {
  if (!actor?.id) return undefined;
  return {
    delegatedFromUserId: actor.delegatedFromUserId,
    delegatedFromUserName: actor.delegatedFromUserName,
    displayName: actor.displayName,
    id: actor.id,
    roleId: actor.roleId,
    username: actor.username,
  };
}

export function createContextRef(context?: Partial<ContextRef>): ContextRef {
  return {
    deviceModel: context?.deviceModel,
    ipAddress: context?.ipAddress,
    route: context?.route,
    screen: context?.screen,
    sessionId: context?.sessionId,
    source: context?.source ?? "ui",
    userAgent: context?.userAgent,
  };
}

export function createEntityRef(entity?: Partial<EntityRef>): EntityRef | undefined {
  if (!entity?.id || !entity.type) return undefined;
  return {
    id: entity.id,
    key: entity.key,
    label: entity.label,
    module: entity.module,
    parent: entity.parent,
    type: entity.type,
  };
}

export function createWorkflowRef(workflow?: Partial<WorkflowInstanceRef>): WorkflowInstanceRef | undefined {
  if (!workflow) return undefined;
  return {
    approvalStepId: workflow.approvalStepId,
    approvalStepIndex: workflow.approvalStepIndex,
    approvalStepName: workflow.approvalStepName,
    id: workflow.id,
    state: workflow.state,
    type: workflow.type,
  };
}

