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

const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"];
const PERSIAN_DATE_PATTERN = /^\d{4}\/\d{2}\/\d{2}$/;

function normalizedText(value: unknown) {
  return String(value ?? "").trim();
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

function diffList(title: string, before: string[], after: string[]) {
  const beforeSet = toSet(before);
  const afterSet = toSet(after);
  const added = [...afterSet].filter((value) => !beforeSet.has(value));
  const removed = [...beforeSet].filter((value) => !afterSet.has(value));

  return {
    added,
    changed: [],
    removed,
    title,
  };
}

function projectSummary(beforeData: DashboardData, afterData: DashboardData) {
  const beforeById = new Map(beforeData.projects.map((project) => [project.id, project]));
  const afterById = new Map(afterData.projects.map((project) => [project.id, project]));

  const added = afterData.projects
    .filter((project) => !beforeById.has(project.id))
    .map((project) => `${project.name} (${project.id})`);
  const removed = beforeData.projects
    .filter((project) => !afterById.has(project.id))
    .map((project) => `${project.name} (${project.id})`);
  const changed = afterData.projects
    .filter((project) => {
      const beforeProject = beforeById.get(project.id);
      return beforeProject && JSON.stringify(beforeProject) !== JSON.stringify(project);
    })
    .map((project) => `${project.name} (${project.id})`);

  return { added, changed, removed, title: "پروژه‌ها" };
}

function pushIssue(
  issues: AdminImportIssue[],
  issue: Omit<AdminImportIssue, "id">,
) {
  issues.push({
    ...issue,
    id: `${issue.severity}-${issue.section}-${issue.projectId ?? "global"}-${issue.field ?? "field"}-${issues.length}`,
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

function validateProject(
  issues: AdminImportIssue[],
  project: ProjectRecord,
  index: number,
  reference: {
    clients: string[];
    clientTypes: string[];
    costCenters: string[];
    managers: string[];
    statuses: string[];
    clientTypeMap: Record<string, string>;
  },
) {
  const label = project.name || project.id || `ردیف ${index + 1}`;
  const requiredFields: Array<[keyof ProjectRecord, string]> = [
    ["id", "کد پروژه"],
    ["name", "نام پروژه"],
    ["status", "وضعیت کلان"],
    ["client", "کارفرما"],
    ["manager", "مدیر پروژه"],
    ["costCenterCode", "کد مرکز هزینه"],
  ];

  requiredFields.forEach(([field, title]) => {
    if (!normalizedText(project[field])) {
      pushIssue(issues, {
        field,
        message: `${title} برای پروژه «${label}» خالی است.`,
        projectId: project.id,
        projectName: project.name,
        section: "projects",
        severity: "error",
        suggestion: `${title} را در تب پروژه‌ها تکمیل کنید.`,
      });
    }
  });

  const referenceChecks: Array<[keyof ProjectRecord, string, string[]]> = [
    ["status", "وضعیت کلان", reference.statuses],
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
  if (project.client && expectedClientType && project.clientType !== expectedClientType) {
    pushIssue(issues, {
      field: "clientType",
      message: `نوع کارفرمای پروژه «${label}» با شیت کارفرماها هم‌خوان نیست.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "warning",
      suggestion: `مقدار پیشنهادی: ${expectedClientType}`,
      value: project.clientType,
    });
  }

  if (project.contractFinancialType && !CONTRACT_TYPES.includes(project.contractFinancialType)) {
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

  if ((project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && !project.currencyType) {
    pushIssue(issues, {
      field: "currencyType",
      message: `نوع ارز برای پروژه ارزی «${label}» خالی است.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: `یکی از این مقادیر را انتخاب کنید: ${CURRENCY_TYPES.join("، ")}`,
    });
  }

  if (project.currencyType && !CURRENCY_TYPES.includes(project.currencyType)) {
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
    if (value && !PERSIAN_DATE_PATTERN.test(value)) {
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

  if (Number.isNaN(Number(project.dashboard.progress.percent))) {
    pushIssue(issues, {
      field: "progressPercent",
      message: `درصد پیشرفت پروژه «${label}» عددی نیست.`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: "یک عدد بین 0 تا 100 وارد کنید.",
      value: String(project.dashboard.progress.percent),
    });
  }
}

export function reviewAdminImport(beforeData: DashboardData, afterData: DashboardData): AdminImportReview {
  const allIssues: AdminImportIssue[] = [];
  const clientTypes = getFilterOptions(afterData, "clientType");
  const clients = getFilterOptions(afterData, "client");
  const statuses = getFilterOptions(afterData, "status");
  const managers = afterData.filters.projectManagers ?? [];
  const costCenters = afterData.filters.costCenterCodes ?? [];
  const clientTypeMap = getClientTypeMap(afterData);

  validateUniqueRequiredList(allIssues, "clientTypes", "نوع کارفرما", clientTypes);
  validateUniqueRequiredList(allIssues, "clients", "کارفرما", clients);
  validateUniqueRequiredList(allIssues, "statuses", "وضعیت کلان", statuses);
  validateUniqueRequiredList(allIssues, "managers", "مدیر پروژه", managers);
  validateUniqueRequiredList(allIssues, "costCenters", "کد مرکز هزینه", costCenters);

  clients.forEach((client) => {
    const type = clientTypeMap[client];
    if (!type) {
      pushIssue(allIssues, {
        field: "clientType",
        message: `نوع کارفرما برای «${client}» مشخص نشده است.`,
        section: "clients",
        severity: "error",
        suggestion: "در تب کارفرماها، نوع کارفرما را از لیست انتخاب کنید.",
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
        value: type,
      });
    }
  });

  const projectIds = new Map<string, number>();
  afterData.projects.forEach((project, index) => {
    const id = normalizedText(project.id);
    if (id) projectIds.set(id, (projectIds.get(id) ?? 0) + 1);
    validateProject(allIssues, project, index, {
      clients,
      clientTypeMap,
      clientTypes,
      costCenters,
      managers,
      statuses,
    });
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
    diffList("کارفرماها", getFilterOptions(beforeData, "client"), clients),
    diffList("نوع کارفرما", getFilterOptions(beforeData, "clientType"), clientTypes),
    diffList("وضعیت‌های کلان", getFilterOptions(beforeData, "status"), statuses),
    diffList("مدیران پروژه", beforeData.filters.projectManagers ?? [], managers),
    diffList("مراکز هزینه", beforeData.filters.costCenterCodes ?? [], costCenters),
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
