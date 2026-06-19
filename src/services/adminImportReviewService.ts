import * as z from "zod";
import type { DashboardData, ProjectRecord } from "../types/dashboard";
import { adminChangeSummary } from "./dashboardChangeSummary";
import { getClientTypeMap, getFilterOptions } from "./dashboardDataService";

export type AdminImportIssueSeverity = "error" | "warning";

export interface AdminImportIssue {
  id: string;
  field?: string;
  message: string;
  projectId?: string;
  projectName?: string;
  section: string;
  severity: AdminImportIssueSeverity;
  suggestion?: string;
  value?: string;
}

export interface AdminImportReviewSummaryItem {
  added: string[];
  changed: string[];
  removed: string[];
  title: string;
}

export interface AdminImportReview {
  additionsCount: number;
  changes: ReturnType<typeof adminChangeSummary>;
  errors: AdminImportIssue[];
  removalsCount: number;
  summary: AdminImportReviewSummaryItem[];
  warnings: AdminImportIssue[];
}

interface ImportedReferenceOptions {
  clients: string[];
  clientTypeMap: Record<string, string>;
  clientTypes: string[];
  costCenters: string[];
  managers: string[];
  statuses: string[];
}

const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"] as const;
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"] as const;
const PERSIAN_DATE_PATTERN = /^\d{4}\/\d{2}\/\d{2}$/;
const PROJECT_MASTER_FIELDS = [
  "id",
  "name",
  "status",
  "clientType",
  "client",
  "manager",
  "costCenterCode",
  "contractFinancialType",
  "currencyType",
] as const;

const RequiredText = z.string().trim().min(1);
const ProjectImportSchema = z.object({
  client: RequiredText,
  clientType: RequiredText,
  contractFinancialType: RequiredText,
  costCenterCode: RequiredText,
  id: RequiredText,
  manager: RequiredText,
  name: RequiredText,
  status: RequiredText,
});

function normalizedText(value: unknown) {
  return String(value ?? "").trim();
}

function toEnglishDigits(value: unknown) {
  const map: Record<string, string> = {
    "۰": "0",
    "۱": "1",
    "۲": "2",
    "۳": "3",
    "۴": "4",
    "۵": "5",
    "۶": "6",
    "۷": "7",
    "۸": "8",
    "۹": "9",
    "٠": "0",
    "١": "1",
    "٢": "2",
    "٣": "3",
    "٤": "4",
    "٥": "5",
    "٦": "6",
    "٧": "7",
    "٨": "8",
    "٩": "9",
  };

  return normalizedText(value).replace(/[۰-۹٠-٩]/g, (digit) => map[digit] ?? digit);
}

function isBlank(value: unknown) {
  return value === null || value === undefined || normalizedText(value) === "";
}

function isNumericLike(value: unknown) {
  if (isBlank(value)) return true;
  if (typeof value === "number") return Number.isFinite(value);
  const text = toEnglishDigits(value).replace(/,/g, "");
  return text !== "" && Number.isFinite(Number(text));
}

function projectMasterSignature(project: ProjectRecord) {
  return JSON.stringify(
    Object.fromEntries(
      PROJECT_MASTER_FIELDS.map((field) => [field, normalizedText((project as any)[field])]),
    ),
  );
}

function duplicateIds(data: DashboardData) {
  const counts = new Map<string, number>();
  data.projects.forEach((project) => {
    const id = normalizedText(project.id);
    if (!id) return;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  });
  return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id));
}

function isUnchangedExistingProject(beforeData: DashboardData, project: ProjectRecord) {
  if (!project.id) return false;
  const beforeProject = beforeData.projects.find((item) => item.id === project.id);
  return Boolean(beforeProject && projectMasterSignature(beforeProject) === projectMasterSignature(project));
}

function explicitReferences(data: DashboardData): ImportedReferenceOptions {
  const imported = (data as any).__importReferenceOptions as ImportedReferenceOptions | undefined;
  if (imported) return imported;

  return {
    clients: getFilterOptions(data, "client"),
    clientTypeMap: getClientTypeMap(data),
    clientTypes: getFilterOptions(data, "clientType"),
    costCenters: data.filters.costCenterCodes ?? [],
    managers: data.filters.projectManagers ?? [],
    statuses: getFilterOptions(data, "status"),
  };
}

function toSet(values: string[]) {
  return new Set(values.map(normalizedText).filter(Boolean));
}

function nearestOption(value: string, options: string[]) {
  const normalized = normalizedText(value);
  if (!normalized || !options.length) return undefined;
  const exact = options.find((option) => normalizedText(option) === normalized);
  if (exact) return exact;
  const lower = normalized.toLowerCase();
  return options.find((option) => {
    const candidate = normalizedText(option).toLowerCase();
    return candidate.includes(lower) || lower.includes(candidate);
  });
}

function suggestProjectId(data: DashboardData) {
  const ids = data.projects.map((project) => normalizedText(project.id)).filter(Boolean);
  const parsed = ids
    .map((id) => {
      const match = toEnglishDigits(id).match(/^(.*?)(\d+)$/);
      if (!match) return null;
      return { number: Number(match[2]), padding: match[2].length, prefix: match[1] };
    })
    .filter(Boolean) as Array<{ number: number; padding: number; prefix: string }>;

  if (!parsed.length) return `PRJ-${String(data.projects.length + 1).padStart(3, "0")}`;
  const latest = parsed.reduce((best, item) => (item.number > best.number ? item : best), parsed[0]);
  return `${latest.prefix}${String(latest.number + 1).padStart(latest.padding, "0")}`;
}

function diffList(title: string, before: string[], after: string[]) {
  const beforeSet = toSet(before);
  const afterSet = toSet(after);
  return {
    added: [...afterSet].filter((value) => !beforeSet.has(value)),
    changed: [],
    removed: [...beforeSet].filter((value) => !afterSet.has(value)),
    title,
  };
}

function projectSummary(beforeData: DashboardData, afterData: DashboardData) {
  const duplicated = duplicateIds(afterData);
  const beforeById = new Map(beforeData.projects.map((project) => [project.id, project]));
  const afterById = new Map(afterData.projects.map((project) => [project.id, project]));
  const added = afterData.projects
    .filter((project) => project.id && !duplicated.has(project.id) && !beforeById.has(project.id))
    .map((project) => `${project.name || "بدون نام"} (${project.id})`);
  const removed = beforeData.projects
    .filter((project) => project.id && !duplicated.has(project.id) && !afterById.has(project.id))
    .map((project) => `${project.name || "بدون نام"} (${project.id})`);
  const changed = afterData.projects
    .filter((project) => {
      if (!project.id || duplicated.has(project.id)) return false;
      const beforeProject = beforeById.get(project.id);
      return beforeProject && projectMasterSignature(beforeProject) !== projectMasterSignature(project);
    })
    .map((project) => `${project.name || "بدون نام"} (${project.id})`);
  const newWithoutCode = afterData.projects
    .filter((project) => !project.id && project.name)
    .map((project) => `${project.name} (بدون کد پروژه)`);

  return { added: [...added, ...newWithoutCode], changed, removed, title: "پروژه‌ها" };
}

function pushIssue(issues: AdminImportIssue[], issue: Omit<AdminImportIssue, "id">) {
  issues.push({
    ...issue,
    id: `${issue.severity}-${issue.section}-${issue.projectId ?? "global"}-${issue.field ?? "field"}-${issues.length}`,
  });
}

function projectHasBlockingFieldIssue(issues: AdminImportIssue[], project: ProjectRecord) {
  const issueProjectKey = project.id || project.name;
  return issues.some((issue) => {
    if (issue.section !== "projects" || issue.severity !== "error") return false;
    if (issue.projectId && issue.projectId === project.id) return true;
    if (issue.projectName && issue.projectName === project.name) return true;
    return Boolean(issueProjectKey && issue.message.includes(issueProjectKey));
  });
}

function validateUniqueRequiredList(
  issues: AdminImportIssue[],
  section: string,
  title: string,
  values: string[],
) {
  const seen = new Map<string, number>();
  values.forEach((value, index) => {
    const text = normalizedText(value);
    if (!text) {
      pushIssue(issues, {
        field: title,
        message: `${title} در ردیف ${index + 1} خالی است.`,
        section,
        severity: "error",
        suggestion: "این مقدار را تکمیل کنید یا ردیف خالی را حذف کنید.",
      });
      return;
    }
    seen.set(text, (seen.get(text) ?? 0) + 1);
  });

  [...seen.entries()].forEach(([value, count]) => {
    if (count > 1) {
      pushIssue(issues, {
        field: title,
        message: `${title} «${value}» ${count} بار تکرار شده است.`,
        section,
        severity: "error",
        suggestion: "مقادیر تکراری را یکی کنید یا عنوان متفاوت بگذارید.",
        value,
      });
    }
  });
}

function warnNewReferenceValues(
  issues: AdminImportIssue[],
  section: string,
  title: string,
  beforeValues: string[],
  afterValues: string[],
) {
  const beforeSet = toSet(beforeValues);
  afterValues
    .map(normalizedText)
    .filter(Boolean)
    .filter((value) => !beforeSet.has(value))
    .forEach((value) => {
      pushIssue(issues, {
        field: title,
        message: `${title} جدید «${value}» از فایل اکسل اضافه شده است.`,
        section,
        severity: "warning",
        suggestion: "اگر این مقدار واقعاً باید به لیست مرجع اضافه شود، پس از بررسی ثبت نهایی را انجام دهید.",
        value,
      });
    });
}

function zodIssueToPersian(field: string, label: string, projectLabel: string) {
  if (field === "id") return `کد پروژه برای پروژه «${projectLabel}» خالی است.`;
  return `${label} برای پروژه «${projectLabel}» خالی است.`;
}

function validateProjectRequiredFields(
  issues: AdminImportIssue[],
  project: ProjectRecord,
  index: number,
  beforeData: DashboardData,
) {
  const label = project.name || project.id || `ردیف ${index + 1}`;
  const result = ProjectImportSchema.safeParse({
    client: normalizedText(project.client),
    clientType: normalizedText(project.clientType),
    contractFinancialType: normalizedText(project.contractFinancialType),
    costCenterCode: normalizedText(project.costCenterCode),
    id: normalizedText(project.id),
    manager: normalizedText(project.manager),
    name: normalizedText(project.name),
    status: normalizedText(project.status),
  });

  const fieldLabels: Record<string, string> = {
    client: "کارفرما",
    clientType: "نوع کارفرما",
    contractFinancialType: "نوع مالی قرارداد",
    costCenterCode: "کد مرکز هزینه",
    currencyType: "نوع ارز",
    id: "کد پروژه",
    manager: "مدیر پروژه",
    name: "نام پروژه",
    status: "وضعیت پروژه",
  };

  if (!result.success) {
    result.error.issues.forEach((issue) => {
      const field = String(issue.path[0] ?? "");
      const fieldLabel = fieldLabels[field] ?? field;
      pushIssue(issues, {
        field,
        message: zodIssueToPersian(field, fieldLabel, label),
        projectId: project.id,
        projectName: project.name,
        section: "projects",
        severity: "error",
        suggestion: field === "id" ? `کد پیشنهادی: ${suggestProjectId(beforeData)}` : `${fieldLabel} را در تب پروژه‌ها تکمیل کنید.`,
        value: normalizedText((project as any)[field]),
      });
    });
  }

  if ((project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && !normalizedText(project.currencyType)) {
    pushIssue(issues, {
      field: "currencyType",
      message: `نوع ارز برای پروژه «${label}» خالی است.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: "برای قرارداد ارزی یا ریالی، ارزی باید نوع ارز انتخاب شود.",
    });
  }
}

function validateProjectReferences(
  issues: AdminImportIssue[],
  project: ProjectRecord,
  beforeData: DashboardData,
  reference: ImportedReferenceOptions,
) {
  const label = project.name || project.id || "پروژه بدون نام";
  const referenceChecks: Array<[keyof ProjectRecord, string, string[]]> = [
    ["status", "وضعیت پروژه", reference.statuses],
    ["clientType", "نوع کارفرما", reference.clientTypes],
    ["client", "کارفرما", reference.clients],
    ["manager", "مدیر پروژه", reference.managers],
    ["costCenterCode", "کد مرکز هزینه", reference.costCenters],
  ];

  referenceChecks.forEach(([field, title, options]) => {
    const value = normalizedText(project[field]);
    if (!value || options.includes(value)) return;
    pushIssue(issues, {
      field,
      message: `${title} «${value}» برای پروژه «${label}» در لیست مرجع وجود ندارد.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: nearestOption(value, options)
        ? `مقدار پیشنهادی: ${nearestOption(value, options)}`
        : `ابتدا ${title} را در شیت مرجع اضافه کنید یا مقدار پروژه را اصلاح کنید.`,
      value,
    });
  });

  const expectedClientType = reference.clientTypeMap[project.client];
  if (
    !projectHasBlockingFieldIssue(issues, project) &&
    !isUnchangedExistingProject(beforeData, project) &&
    project.client &&
    project.clientType &&
    expectedClientType &&
    project.clientType !== expectedClientType
  ) {
    pushIssue(issues, {
      field: "client",
      message: `کارفرمای پروژه «${label}» با نوع کارفرمای انتخاب‌شده هم‌خوان نیست.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "warning",
      suggestion: `نوع ثبت‌شده برای این کارفرما در شیت کارفرماها «${expectedClientType}» است. کارفرما را تغییر دهید یا نوع کارفرما را مطابق شیت کارفرماها اصلاح کنید.`,
      value: project.client,
    });
  }
}

function validateProjectEnumsAndTypes(issues: AdminImportIssue[], project: ProjectRecord) {
  const label = project.name || project.id || "پروژه بدون نام";

  if (project.contractFinancialType && !CONTRACT_TYPES.includes(project.contractFinancialType as any)) {
    pushIssue(issues, {
      field: "contractFinancialType",
      message: `نوع مالی قرارداد «${project.contractFinancialType}» برای پروژه «${label}» معتبر نیست.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: `یکی از این مقادیر را انتخاب کنید: ${CONTRACT_TYPES.join("، ")}`,
      value: project.contractFinancialType,
    });
  }

  if (project.currencyType && !CURRENCY_TYPES.includes(project.currencyType as any)) {
    pushIssue(issues, {
      field: "currencyType",
      message: `نوع ارز «${project.currencyType}» برای پروژه «${label}» معتبر نیست.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: `یکی از این مقادیر را انتخاب کنید: ${CURRENCY_TYPES.join("، ")}`,
      value: project.currencyType,
    });
  }

  const startDate = normalizedText(project.dashboard.projectInfo[4]?.[1]);
  const finishDate = normalizedText(project.dashboard.projectInfo[3]?.[1]);
  [
    [startDate, "تاریخ شروع"],
    [finishDate, "تاریخ پایان"],
  ].forEach(([value, title]) => {
    if (value && !PERSIAN_DATE_PATTERN.test(toEnglishDigits(value))) {
      pushIssue(issues, {
        field: title,
        message: `${title} پروژه «${label}» باید با قالب 1403/01/01 وارد شود.`,
        projectId: project.id,
        projectName: project.name,
        section: "projects",
        severity: "warning",
        suggestion: "قالب پیشنهادی: 1403/01/01",
        value,
      });
    }
  });
}

function validateProjectNumericFields(issues: AdminImportIssue[], project: ProjectRecord) {
  const label = project.name || project.id || "پروژه بدون نام";
  const numericChecks: Array<[string, unknown]> = [["پیشرفت کل", project.dashboard.progress.percent]];

  project.dashboard.sCurveChart.datasets.forEach((dataset) => {
    dataset.data.forEach((value, index) => {
      numericChecks.push([`S-Curve - ${dataset.label} - ${project.dashboard.sCurveChart.labels[index] ?? index + 1}`, value]);
    });
  });

  numericChecks.forEach(([field, value]) => {
    if (isNumericLike(value)) return;
    pushIssue(issues, {
      field,
      message: `${field} برای پروژه «${label}» باید عددی باشد.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: "مقدار را به عدد معتبر تبدیل کنید یا سلول را خالی بگذارید.",
      value: normalizedText(value),
    });
  });
}

export function reviewAdminImport(beforeData: DashboardData, afterData: DashboardData): AdminImportReview {
  const allIssues: AdminImportIssue[] = [];
  const importedReferences = explicitReferences(afterData);
  const beforeReferences = explicitReferences(beforeData);
  const clientTypes = importedReferences.clientTypes;
  const clients = importedReferences.clients;
  const statuses = importedReferences.statuses;
  const managers = importedReferences.managers;
  const costCenters = importedReferences.costCenters;

  validateUniqueRequiredList(allIssues, "clientTypes", "نوع کارفرما", clientTypes);
  validateUniqueRequiredList(allIssues, "clients", "کارفرما", clients);
  validateUniqueRequiredList(allIssues, "statuses", "وضعیت پروژه", statuses);
  validateUniqueRequiredList(allIssues, "managers", "مدیر پروژه", managers);
  validateUniqueRequiredList(allIssues, "costCenters", "کد مرکز هزینه", costCenters);

  warnNewReferenceValues(allIssues, "clients", "کارفرما", beforeReferences.clients, clients);
  warnNewReferenceValues(allIssues, "clientTypes", "نوع کارفرما", beforeReferences.clientTypes, clientTypes);
  warnNewReferenceValues(allIssues, "statuses", "وضعیت پروژه", beforeReferences.statuses, statuses);
  warnNewReferenceValues(allIssues, "managers", "مدیر پروژه", beforeReferences.managers, managers);
  warnNewReferenceValues(allIssues, "costCenters", "کد مرکز هزینه", beforeReferences.costCenters, costCenters);

  clients.forEach((client) => {
    const type = importedReferences.clientTypeMap[client];
    if (!type) {
      pushIssue(allIssues, {
        field: "clientType",
        message: `نوع کارفرما برای «${client}» مشخص نشده است.`,
        section: "clients",
        severity: "error",
        suggestion: "در تب کارفرماها، نوع کارفرما را از لیست انتخاب کنید.",
        value: client,
      });
      return;
    }

    if (!clientTypes.includes(type)) {
      pushIssue(allIssues, {
        field: "clientType",
        message: `نوع کارفرمای «${type}» برای کارفرمای «${client}» در لیست نوع کارفرما وجود ندارد.`,
        section: "clients",
        severity: "error",
        suggestion: nearestOption(type, clientTypes)
          ? `مقدار پیشنهادی: ${nearestOption(type, clientTypes)}`
          : "این نوع کارفرما را به شیت نوع کارفرما اضافه کنید یا مقدار را اصلاح کنید.",
        value: client,
      });
    }
  });

  const projectIds = new Map<string, number>();
  afterData.projects.forEach((project, index) => {
    const id = normalizedText(project.id);
    if (id) projectIds.set(id, (projectIds.get(id) ?? 0) + 1);

    validateProjectRequiredFields(allIssues, project, index, beforeData);
    validateProjectReferences(allIssues, project, beforeData, importedReferences);
    validateProjectEnumsAndTypes(allIssues, project);
    validateProjectNumericFields(allIssues, project);
  });

  [...projectIds.entries()].forEach(([id, count]) => {
    if (count > 1) {
      pushIssue(allIssues, {
        field: "id",
        message: `کد پروژه «${id}» ${count} بار تکرار شده است.`,
        section: "projects",
        severity: "error",
        suggestion: "کد پروژه باید یکتا باشد.",
        value: id,
      });
    }
  });

  const summary = [
    projectSummary(beforeData, afterData),
    diffList("کارفرماها", beforeReferences.clients, clients),
    diffList("نوع کارفرما", beforeReferences.clientTypes, clientTypes),
    diffList("وضعیت‌های پروژه", beforeReferences.statuses, statuses),
    diffList("مدیران پروژه", beforeReferences.managers, managers),
    diffList("مراکز هزینه", beforeReferences.costCenters, costCenters),
  ].filter((item) => item.added.length || item.changed.length || item.removed.length);

  const errors = allIssues.filter((issue) => issue.severity === "error");
  const warnings = allIssues.filter((issue) => issue.severity === "warning");

  return {
    additionsCount: summary.reduce((total, item) => total + item.added.length, 0),
    changes: adminChangeSummary(beforeData, afterData),
    errors,
    removalsCount: summary.reduce((total, item) => total + item.removed.length, 0),
    summary,
    warnings,
  };
}
