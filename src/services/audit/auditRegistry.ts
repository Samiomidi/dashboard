export type AuditSeverity = "info" | "warning" | "critical";

export interface AuditDefinition {
  area:
    | "access"
    | "admin"
    | "approval"
    | "auth"
    | "bugReport"
    | "excel"
    | "filter"
    | "navigation"
    | "project"
    | "reporting";
  code: string;
  description: string;
  severity: AuditSeverity;
}

function define(
  area: AuditDefinition["area"],
  code: string,
  description: string,
  severity: AuditSeverity = "info",
): AuditDefinition {
  return { area, code, description, severity };
}

export const AuditRegistry = {
  Auth: {
    Login: define("auth", "auth.login", "Successful user login"),
    FailedLogin: define("auth", "auth.failedLogin", "Failed user login attempt", "warning"),
    Logout: define("auth", "auth.logout", "User logout"),
    SessionRestoreDraft: define("auth", "auth.sessionRestoreDraft", "User login restored a saved reporting draft"),
  },
  Navigation: {
    RouteChange: define("navigation", "navigation.routeChange", "Route or screen change"),
    ReturnToBugReport: define("navigation", "navigation.returnToBugReport", "Return from screenshot preview to bug report"),
    OpenApprovalPreview: define("navigation", "navigation.openApprovalPreview", "Open temporary dashboard preview from approval task"),
  },
  Filter: {
    Change: define("filter", "filter.change", "Dashboard filter selection changed"),
    DateRangeChange: define("filter", "filter.dateRangeChange", "Dashboard date range changed"),
    Search: define("filter", "filter.search", "Search query changed"),
    ProjectFocus: define("filter", "filter.projectFocus", "Focused project changed"),
  },
  Project: {
    Update: define("project", "project.update", "Project data updated in reporting or admin"),
    SaveDraft: define("project", "project.saveDraft", "Project draft saved for current user"),
    DiscardDraft: define("project", "project.discardDraft", "Project draft discarded"),
    TemporaryPreview: define("project", "project.temporaryPreview", "Project draft opened in temporary dashboard preview"),
    SubmitForApproval: define("project", "project.submitForApproval", "Project changes sent for approval", "warning"),
    PublishApproved: define("project", "project.publishApproved", "Approved project version published", "critical"),
  },
  Reporting: {
    UpdateGeneral: define("reporting", "reporting.updateGeneral", "Reporting general tab values changed"),
    UpdateProgress: define("reporting", "reporting.updateProgress", "Reporting progress tab values changed"),
    UpdateFinancial: define("reporting", "reporting.updateFinancial", "Reporting financial tab values changed"),
    UpdateBudgeting: define("reporting", "reporting.updateBudgeting", "Reporting budgeting tab values changed"),
    TemporarySave: define("reporting", "reporting.temporarySave", "Reporting draft saved without publish"),
    FinalSubmitRequest: define("reporting", "reporting.finalSubmitRequest", "Reporting final submit converted to approval submission", "warning"),
  },
  Approval: {
    Submit: define("approval", "approval.submit", "Approval task created from submitted project", "warning"),
    Approve: define("approval", "approval.approve", "Approval task approved", "warning"),
    Reject: define("approval", "approval.reject", "Approval task rejected", "warning"),
    ForwardToNextApprover: define("approval", "approval.forwardToNextApprover", "Approval task sent to next approver", "warning"),
    Publish: define("approval", "approval.publish", "Final approval published project data", "critical"),
    PreviewProposedData: define("approval", "approval.previewProposedData", "Approver previewed proposed project data"),
  },
  Excel: {
    Import: define("excel", "excel.import", "Excel import started or completed", "warning"),
    ImportAdmin: define("excel", "excel.importAdmin", "Admin full Excel import"),
    ImportAdminSection: define("excel", "excel.importAdminSection", "Admin section Excel import"),
    ImportReportingTab: define("excel", "excel.importReportingTab", "Reporting tab Excel import"),
    Export: define("excel", "excel.export", "Excel export started or completed"),
    ExportAdmin: define("excel", "excel.exportAdmin", "Admin full Excel export"),
    ExportAdminSection: define("excel", "excel.exportAdminSection", "Admin section Excel export"),
    ExportReportingTab: define("excel", "excel.exportReportingTab", "Reporting tab Excel export"),
  },
  Access: {
    UserCreate: define("access", "access.userCreate", "User created", "warning"),
    UserUpdate: define("access", "access.userUpdate", "User profile updated", "warning"),
    UserStatusChange: define("access", "access.userStatusChange", "User active status changed", "warning"),
    RoleCreate: define("access", "access.roleCreate", "Role created", "warning"),
    RoleChange: define("access", "access.roleChange", "Role assignment or role definition changed", "warning"),
    PermissionChange: define("access", "access.permissionChange", "Permission matrix changed", "critical"),
    DelegationChange: define("access", "access.delegationChange", "Delegation or represented access changed", "warning"),
    ProjectAssignmentChange: define("access", "access.projectAssignmentChange", "Project assignment changed", "warning"),
    ManagerHierarchyChange: define("access", "access.managerHierarchyChange", "Manager chain changed", "critical"),
  },
  BugReport: {
    Create: define("bugReport", "bugReport.create", "Bug report created"),
    AttachFile: define("bugReport", "bugReport.attachFile", "Attachment added to bug report"),
    CaptureScreenshot: define("bugReport", "bugReport.captureScreenshot", "Bug report screenshot captured"),
    OpenContext: define("bugReport", "bugReport.openContext", "Bug report context restored in app"),
  },
  Admin: {
    DataChange: define("admin", "admin.dataChange", "Admin data changed", "warning"),
    ImportReview: define("admin", "admin.importReview", "Admin import review generated"),
    TabSave: define("admin", "admin.tabSave", "Admin tab saved"),
  },
} as const;

export type AuditRegistryGroup = keyof typeof AuditRegistry;

