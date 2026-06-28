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

type DisplayFieldChange = FieldChange & {
  nextDisplayValue: string;
  previousDisplayValue: string;
};

export type ChangeTrackingListItem = {
  action: string;
  actorId?: string;
  actorName?: string;
  comment?: string;
  category: string;
  correlationId?: string;
  entityId?: string;
  entityLabel?: string;
  entityType?: string;
  fieldChanges: DisplayFieldChange[];
  id: string;
  metadata?: Record<string, unknown>;
  metadataEntries: Array<[string, unknown]>;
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
  approvalTaskId?: string;
  browser?: string;
  description?: string;
  device?: string;
  summary?: string;
  workflowInstanceId?: string;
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
    action: item.operation.action,
    actorId: item.actor?.id,
    actorName: actorName(item),
    comment: item.comment ?? ("reason" in item ? item.reason : undefined),
    category: item.operation.category,
    correlationId: item.correlationId,
    entityId: item.entity?.id,
    entityLabel: item.entity?.label,
    entityType: item.entity?.type,
    fieldChanges: "fieldChanges" in item ? item.fieldChanges.map((change) => ({
      ...change,
      nextDisplayValue: change.displayNextValue,
      previousDisplayValue: change.displayPreviousValue,
    })) : [],
    id: item.id,
    metadata: item.metadata,
    metadataEntries: Object.entries(item.metadata ?? {}),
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
    approvalTaskId: typeof item.metadata?.approvalTaskId === "string" ? item.metadata.approvalTaskId : item.workflow?.id,
    browser: item.context.userAgent,
    description: item.comment ?? ("reason" in item ? item.reason : undefined),
    device: item.context.deviceModel,
    summary: typeof item.metadata?.changedFieldsSummary === "string" ? item.metadata.changedFieldsSummary : undefined,
    workflowInstanceId: item.workflow?.id,
  };
}

const MODULE_LABELS: Record<string, string> = {
  auth: "احراز هویت",
  reporting: "گزارش‌دهی",
  dashboard: "داشبورد",
  admin: "پنل ادمین",
  approval: "تاییدات",
  changeTracking: "رهگیری تغییرات",
  system: "سیستم",
  access: "دسترسی‌ها",
  project: "پروژه‌ها",
  filter: "فیلترها",
  navigation: "ناوبری",
  excel: "اکسل",
  bugReport: "گزارش خطا",
  search: "جستجو",
};

const ACTION_LABELS: Record<string, string> = {
  approve: "تایید",
  apiError: "خطای API",
  change: "تغییر",
  create: "ایجاد",
  discardDraft: "حذف پیش‌نویس",
  export: "خروجی",
  forward: "ارجاع",
  import: "ورودی",
  login: "ورود",
  loginFailed: "ورود ناموفق",
  logout: "خروج",
  navigate: "تغییر صفحه",
  publish: "انتشار",
  reject: "رد",
  saveDraft: "ذخیره پیش‌نویس",
  search: "جستجو",
  submitForApproval: "ارسال نهایی برای تایید",
  update: "ویرایش",
};

const CATEGORY_LABELS: Record<string, string> = {
  security: "امنیت",
  workflow: "گردش کار",
  issue: "گزارش خطا",
  dataTransfer: "انتقال داده",
  state: "وضعیت رابط کاربری",
  project: "پروژه",
  system: "سیستم",
};

export function activityModuleLabel(value: string) {
  return MODULE_LABELS[value] ?? value;
}

export function activityActionLabel(value: string) {
  const action = value.includes(".") ? value.slice(value.lastIndexOf(".") + 1) : value;
  return ACTION_LABELS[action] ?? value;
}

export function activityCategoryLabel(value: string) {
  return CATEGORY_LABELS[value] ?? value;
}

export function activitySeverityLabel(value: string) {
  return ({ critical: "بحرانی", warning: "هشدار", info: "اطلاعات" } as Record<string, string>)[value] ?? value;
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

export type ApprovalDisplayChange = {
  fieldLabel: string;
  fieldPath: string;
  nextDisplayValue: string;
  previousDisplayValue: string;
};

const GENERAL_FIELD_LABELS: Record<string, string> = {
  name: "نام پروژه",
  status: "وضعیت پروژه",
  clientType: "نوع کارفرما",
  client: "کارفرما",
  manager: "مدیر پروژه",
  managerUserId: "مدیر پروژه",
  costCenterCode: "کد مرکز هزینه",
  contractFinancialType: "نوع مالی قرارداد",
  currencyType: "نوع ارز",
  "dashboard.projectStatus": "وضعیت پروژه",
  "dashboard.progress.percent": "درصد پیشرفت کل",
  "dashboard.progress.subtitle": "عنوان پیشرفت",
};

function approvalGroupLabel(fieldPath: string) {
  if (/^name$|^status$|^client|^manager|^costCenter|^currency|^contractFinancialType|dashboard\.projectInfo|dashboard\.projectStatus/.test(fieldPath)) return "اطلاعات عمومی پروژه";
  if (/dashboard\.costRows|financial|received|payment|advance|remaining/i.test(fieldPath)) return "اطلاعات مالی";
  if (/dashboard\.(budget|definedCosts|actualCosts)/i.test(fieldPath)) return "بودجه‌بندی";
  if (/dashboard\.contractRows/i.test(fieldPath)) return "مالی";
  if (/dashboard\.kpis/i.test(fieldPath)) return "KPIها";
  if (/dashboard\.progress|dashboard\.sCurveChart/i.test(fieldPath)) return "پیشرفت";
  return groupLabel(fieldPath);
}

function pathSegments(path: string) {
  return [...path.matchAll(/([^[.]+)|\[(\d+)\]/g)].map((match) => match[1] ?? Number(match[2]));
}

function valueAt(source: unknown, path: Array<string | number>) {
  return path.reduce<unknown>((value, segment) =>
    value && typeof value === "object" ? (value as Record<string | number, unknown>)[segment] : undefined, source);
}

function englishDigits(value: string) {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const index = persian.indexOf(digit);
    return String(index >= 0 ? index : arabic.indexOf(digit));
  });
}

function inferUnit(...values: unknown[]) {
  for (const value of values) {
    if (typeof value !== "string") continue;
    if (/%|٪|درصد/.test(value)) return "%";
    const unit = value.match(/(ریال|دلار|یورو|پوند|یوان|درهم|نفر\s*ساعت|نفرساعت)/)?.[1];
    if (unit) return unit.replace(/\s/g, "");
  }
  return "";
}

function formatDisplayValue(value: unknown, unit = "") {
  if (value === undefined || value === null || value === "") return "-";
  const raw = englishDigits(String(value)).replace(/٪/g, "%").trim();
  if (unit === "%") {
    const number = raw.match(/-?[\d,.]+/)?.[0];
    return number ? `% ${number}` : raw;
  }
  if (unit && !raw.includes(unit)) return `${raw} ${unit}`;
  return raw;
}

function projectApprovalChange(change: FieldChange, previousProject?: unknown, nextProject?: unknown) {
  const segments = pathSegments(change.fieldPath);
  const previous = valueAt(previousProject, segments) ?? change.previousValue;
  const next = valueAt(nextProject, segments) ?? change.nextValue;
  let group = approvalGroupLabel(change.fieldPath);
  let fieldLabel = GENERAL_FIELD_LABELS[change.fieldPath] ?? "مقدار";
  let unit = inferUnit(previous, next);

  const chartMatch = change.fieldPath.match(/^dashboard\.sCurveChart\.datasets\[(\d+)\]\.(data|amountData)\[(\d+)\]$/);
  if (chartMatch) {
    const datasetIndex = Number(chartMatch[1]);
    const periodIndex = Number(chartMatch[3]);
    group = String(valueAt(nextProject ?? previousProject, ["dashboard", "sCurveChart", "datasets", datasetIndex, "label"]) ?? "پیشرفت");
    fieldLabel = String(valueAt(nextProject ?? previousProject, ["dashboard", "sCurveChart", "labels", periodIndex]) ?? `دوره ${periodIndex + 1}`);
    if (chartMatch[2] === "data") unit = "%";
  }

  const statMatch = change.fieldPath.match(/^dashboard\.progress\.stats\[(\d+)\]\.(value|label)$/);
  if (statMatch) {
    const index = Number(statMatch[1]);
    group = String(valueAt(nextProject ?? previousProject, ["dashboard", "progress", "stats", index, "label"]) ?? "پیشرفت");
    fieldLabel = statMatch[2] === "label" ? "عنوان" : "مقدار";
  }

  const kpiMatch = change.fieldPath.match(/^dashboard\.kpis\[(\d+)\]\.(percent|value|title)$/);
  if (kpiMatch) {
    const index = Number(kpiMatch[1]);
    fieldLabel = String(valueAt(nextProject ?? previousProject, ["dashboard", "kpis", index, "title"]) ?? `KPI ${index + 1}`);
    if (kpiMatch[2] === "percent") unit = "%";
  }

  const pairMatch = change.fieldPath.match(/^dashboard\.(budgetRows|budgetEquivalent|definedCosts|actualCosts|budgetRemaining|costRows|contractRows|projectInfo)(?:\[(\d+)\])?\[(0|1)\]$/);
  if (pairMatch) {
    const rowPath: Array<string | number> = ["dashboard", pairMatch[1]];
    if (pairMatch[2] !== undefined) rowPath.push(Number(pairMatch[2]));
    const row = valueAt(nextProject ?? previousProject, rowPath);
    fieldLabel = Array.isArray(row) ? String(row[0] ?? "مقدار") : "مقدار";
    if (pairMatch[1] === "projectInfo" && pairMatch[2] !== undefined && pairMatch[3] === "1") {
      fieldLabel = ({
        3: "تاریخ پایان قراردادی",
        4: "تاریخ شروع قراردادی",
        5: "تاریخ شروع واقعی",
        6: "تاریخ پایان واقعی",
      } as Record<number, string>)[Number(pairMatch[2])] ?? fieldLabel;
    }
    if (pairMatch[3] === "0") fieldLabel = "عنوان";
  }

  return {
    group,
    change: {
      fieldLabel,
      fieldPath: change.fieldPath,
      previousDisplayValue: formatDisplayValue(previous, unit),
      nextDisplayValue: formatDisplayValue(next, unit),
    } satisfies ApprovalDisplayChange,
  };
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

export function getAllActivityItems(state: ChangeTrackingState) {
  return [...state.events, ...state.transactions]
    .map(toListItem)
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime());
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

export function getApprovalChangeDetails(
  state: ChangeTrackingState,
  approvalTaskId: string,
  previousProject?: unknown,
  nextProject?: unknown,
) {
  const transaction = state.transactions.find((item) => item.workflow?.id === approvalTaskId || item.id === approvalTaskId);
  const event = state.events.find((item) => item.transactionId === transaction?.id || item.workflow?.id === approvalTaskId);
  const fieldChanges = event?.fieldChanges ?? [];
  const groupedChanges = fieldChanges.reduce<Record<string, ApprovalDisplayChange[]>>((result, fieldChange) => {
    const projected = projectApprovalChange(fieldChange, previousProject, nextProject);
    result[projected.group] = [...(result[projected.group] ?? []), projected.change];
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
    if (filters.action && item.operationKey !== filters.action && item.operationAction !== filters.action) return false;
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
