# Audit Discovery Notes

## Inspected files

- `src/App.tsx`
- `src/hooks/useDashboardData.ts`
- `src/services/approvalWorkflowService.ts`
- `src/services/dashboardExcelService.ts`
- `src/services/bugReportService.ts`
- `src/services/reportingDraftStorage.ts`
- `src/services/dashboardStorage.ts`
- `src/screens/LoginScreen.tsx`
- `src/screens/AdminScreen.tsx`

## Auditable actions found

### Auth

- Login success via `handleLogin` in `src/App.tsx`
- Failed login validation in `src/screens/LoginScreen.tsx`
- Logout via `dashboard:logout` listener in `src/App.tsx`
- Login-time draft restore or cleanup in `handleLogin`

### Project and reporting changes

- Reporting project edits through `handleSaveProject`
- Temporary draft save through `handleTemporarySave`
- Temporary dashboard preview through `handleTemporaryPreview`
- Draft discard through `discardDraft` in `src/hooks/useDashboardData.ts`
- Final reporting submit now routed through `handleFinalSubmit`
- Final project publish occurs only from approval workflow

### Approval workflow

- Approval task creation in `submitProjectForApproval`
- Approver chain validation and cycle detection in `buildApproverChain`
- Approve action in `approveApprovalTask`
- Reject action in `rejectApprovalTask`
- Forward to next approver path exists in `approveApprovalTask`
- Final publish path exists in `approveApprovalTask`
- Approval preview navigation in `handleApprovalPreview`

### CRUD and admin changes

- Admin base data edits saved through `onDataChange` in `src/screens/AdminScreen.tsx`
- Project CRUD-like edits inside admin project section flow, persisted through `saveCurrentTab`
- Role/user/access edits persisted through `saveCurrentTab` and `commitUsersData`
- User/project assignment, delegation, manager chain, and role mapping changes are auditable from admin save entry points

### Import and export

- Full admin Excel export through `downloadAdminExcel`
- Admin section Excel export through `downloadSectionExcel`
- Reporting tab Excel export through `downloadTabExcel`
- Full admin Excel import through `importAdminExcel`
- Admin section Excel import through `importSectionExcel`
- Reporting tab Excel import through `importTabExcel`
- Import review support exists through `reviewAdminImport` in `src/App.tsx`

### Bug reports

- Bug report draft creation/open from `ReportableSection` callers into `setPendingBugReport`
- Screenshot creation in `createBugReportScreenshot`
- Attachment conversion in `filesToAttachments`
- Bug report submit in `handleSubmitBugReport`
- Bug report persistence in `appendBugReport`
- Bug report context reopen/navigation through `bugreport:*` and `dashboard:applyBugReportFilters` handlers in `src/App.tsx`

### Navigation, filters, search

- App mode changes through `navigate(...)` usage in `src/App.tsx`
- Browser route changes through `pushState`, `replaceState`, and `popstate` handlers
- Dashboard filter selection changes through `setFilterSelections`
- Dashboard date range changes through `setDateRange`
- Admin tab navigation and users subtab navigation in `src/screens/AdminScreen.tsx`
- Admin search field changes through `setAdminSearch`

### Draft storage and discard

- User/project scoped reporting draft read/write/clear in `src/services/reportingDraftStorage.ts`
- User/project scoped dashboard temporary draft read/write/clear in `src/services/dashboardStorage.ts`
- Draft preservation across approval preview is handled in `persistData(..., true)`

## Later connection points

- `src/App.tsx`
  - `handleLogin`
  - logout listener
  - `handleSaveProject`
  - `handleTemporarySave`
  - `handleTemporaryPreview`
  - `handleFinalSubmit`
  - `handleApproveTask`
  - `handleRejectTask`
  - `handleApprovalPreview`
  - `handleSubmitBugReport`
  - dashboard/admin/reporting navigation helpers
  - filter/date-range setters
- `src/hooks/useDashboardData.ts`
  - `persistData`
  - `saveProject`
  - `discardDraft`
- `src/services/approvalWorkflowService.ts`
  - `submitProjectForApproval`
  - `approveApprovalTask`
  - `rejectApprovalTask`
  - `buildApproverChain`
- `src/screens/AdminScreen.tsx`
  - `saveCurrentTab`
  - `commitUsersData`
  - `handleImport`
  - `handleSectionImport`
  - admin tab/user tab navigation
- `src/services/bugReportService.ts`
  - `createBugReportScreenshot`
  - `filesToAttachments`
  - `appendBugReport`
- `src/services/reportingDraftStorage.ts`
  - `writeStoredReportingDraft`
  - `clearStoredReportingDraft`
- `src/services/dashboardStorage.ts`
  - `writeTemporaryDashboardDraft`
  - `clearTemporaryDashboardDraft`
  - `writeDashboardData`

## Backend audit later

- Durable server-side login success/failure audit
- Durable server-side publish/approve/reject audit
- Durable import/export audit with file metadata
- API-layer audit for dashboard data writes at `/api/dashboard-data`
- Tamper-resistant role/permission/hierarchy change audit
- Cross-user route/access-denied audit if backend auth is added
- Correlation IDs for one request spanning draft save, approval, and publish
