import type { OperationDefinition } from "./schema";

function define(
  key: string,
  category: string,
  action: string,
  module: string,
  defaultEntityType: string,
  defaultSeverity: OperationDefinition["defaultSeverity"],
  requiresDiff: boolean,
  requiresSnapshot: boolean,
  requiresTransaction: boolean,
  projectionTags: string[],
): OperationDefinition {
  return {
    action,
    category,
    defaultEntityType,
    defaultSeverity,
    key,
    module,
    projectionTags,
    requiresDiff,
    requiresSnapshot,
    requiresTransaction,
  };
}

export const OperationCatalog = {
  Access: {
    PermissionChange: define("access.permissionChange", "security", "change", "access", "role", "critical", true, true, true, ["audit", "activity", "timeline", "security"]),
    RoleChange: define("access.roleChange", "security", "change", "access", "role", "warning", true, true, true, ["audit", "activity", "timeline", "security"]),
    UserChange: define("access.userChange", "security", "change", "access", "user", "warning", true, true, true, ["audit", "activity", "timeline", "security"]),
  },
  Approval: {
    Approve: define("approval.approve", "workflow", "approve", "approval", "approvalTask", "warning", true, true, true, ["audit", "activity", "approval", "timeline", "workflow"]),
    CreateTask: define("approval.createTask", "workflow", "create", "approval", "approvalTask", "warning", true, true, true, ["audit", "activity", "approval", "timeline", "workflow"]),
    Forward: define("approval.forward", "workflow", "forward", "approval", "approvalTask", "warning", true, true, true, ["audit", "activity", "approval", "timeline", "workflow"]),
    Reject: define("approval.reject", "workflow", "reject", "approval", "approvalTask", "warning", true, true, true, ["audit", "activity", "approval", "timeline", "workflow"]),
  },
  Auth: {
    FailedLogin: define("auth.failedLogin", "security", "loginFailed", "auth", "session", "warning", false, false, false, ["audit", "activity", "timeline", "security"]),
    Login: define("auth.login", "security", "login", "auth", "session", "info", false, false, true, ["audit", "activity", "timeline", "security"]),
    Logout: define("auth.logout", "security", "logout", "auth", "session", "info", false, false, false, ["audit", "activity", "timeline", "security"]),
  },
  BugReport: {
    Create: define("bugReport.create", "issue", "create", "bugReport", "bugReport", "info", true, true, true, ["audit", "activity", "timeline"]),
  },
  Excel: {
    Export: define("excel.export", "dataTransfer", "export", "excel", "file", "info", false, false, true, ["audit", "activity", "timeline", "importExport"]),
    Import: define("excel.import", "dataTransfer", "import", "excel", "file", "warning", true, true, true, ["audit", "activity", "timeline", "importExport"]),
  },
  Filter: {
    Change: define("filter.change", "state", "change", "filter", "dashboardState", "info", true, false, false, ["activity", "timeline", "dashboardState"]),
  },
  Navigation: {
    RouteChange: define("navigation.routeChange", "state", "navigate", "navigation", "route", "info", false, false, false, ["activity", "timeline", "dashboardState"]),
  },
  Project: {
    DiscardDraft: define("project.discardDraft", "project", "discardDraft", "project", "project", "warning", true, true, true, ["audit", "activity", "timeline", "version"]),
    Publish: define("project.publish", "project", "publish", "project", "project", "critical", true, true, true, ["audit", "activity", "approval", "timeline", "version", "workflow"]),
    SaveDraft: define("project.saveDraft", "project", "saveDraft", "project", "project", "info", true, true, true, ["audit", "activity", "timeline", "version"]),
    SubmitForApproval: define("project.submitForApproval", "project", "submitForApproval", "project", "project", "warning", true, true, true, ["audit", "activity", "approval", "timeline", "version", "workflow"]),
    Update: define("project.update", "project", "update", "project", "project", "info", true, true, true, ["audit", "activity", "timeline", "version"]),
  },
  Search: {
    Execute: define("search.execute", "state", "search", "search", "searchQuery", "info", false, false, false, ["activity", "timeline", "dashboardState"]),
  },
  System: {
    ApiError: define("system.apiError", "system", "apiError", "system", "api", "critical", false, false, true, ["audit", "activity", "timeline", "security"]),
  },
} as const;

