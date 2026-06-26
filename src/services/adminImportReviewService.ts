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

interface ImportMode {
  mode: "full" | "section";
  section?: string;
}

type ApprovedBaseAdditions = Record<string, string[]>;

const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"] as const;
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"] as const;
const PERSIAN_DATE_PATTERN = /^\d{4}\/\d{2}\/\d{2}$/;
const PROJECT_MASTER_FIELDS = ["id", "name", "status", "clientType", "client", "manager", "costCenterCode", "contractFinancialType", "currencyType"] as const;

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
  const map: Record<string, string> = { "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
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

function numericValue(value: unknown) {
  if (isBlank(value)) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  const text = toEnglishDigits(value).replace(/[,\s]/g, "");
  return text !== "" ? Number(text) : null;
}

function isProgressDecimal(value: unknown) {
  if (isBlank(value)) return true;
  const text = toEnglishDigits(value).replace(/[,\s]/g, "").replace(/[٪%]/g, "");
  return /^\d+(?:\.\d{1,2})?$/.test(text);
}

function projectMasterSignature(project: ProjectRecord) {
  return JSON.stringify(Object.fromEntries(PROJECT_MASTER_FIELDS.map((field) => [field, normalizedText((project as any)[field])])));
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

function importMode(data: DashboardData): ImportMode {
  return ((data as any).__importMode as ImportMode | undefined) ?? { mode: "full" };
}

function approvedBaseAdditions(data: DashboardData): ApprovedBaseAdditions {
  return ((data as any).__approvedBaseAdditions as ApprovedBaseAdditions | undefined) ?? {};
}

function isApproved(data: DashboardData, section: string, value: string) {
  return Boolean(value && (approvedBaseAdditions(data)[section] ?? []).includes(value));
}

function toSet(values: string[]) {
  return new Set(values.map(normalizedText).filter(Boolean));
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
  const added = afterData.projects.filter((project) => project.id && !duplicated.has(project.id) && !beforeById.has(project.id)).map((project) => `${project.name || "بدون نام"} (${project.id})`);
  const removed = beforeData.projects.filter((project) => project.id && !duplicated.has(project.id) && !afterById.has(project.id)).map((project) => `${project.name || "بدون نام"} (${project.id})`);
  const changed = afterData.projects.filter((project) => {
    if (!project.id || duplicated.has(project.id)) return false;
    const beforeProject = beforeById.get(project.id);
    return beforeProject && projectMasterSignature(beforeProject) !== projectMasterSignature(project);
  }).map((project) => `${project.name || "بدون نام"} (${project.id})`);
  const newWithoutCode = afterData.projects.filter((project) => !project.id && project.name).map((project) => `${project.name} (بدون کد پروژه)`);
  return { added: [...added, ...newWithoutCode], changed, removed, title: "پروژه‌ها" };
}

function pushIssue(issues: AdminImportIssue[], issue: Omit<AdminImportIssue, "id">) {
  issues.push({ ...issue, id: `${issue.severity}-${issue.section}-${issue.projectId ?? "global"}-${issue.field ?? "field"}-${issues.length}` });
}

function sectionLabel(section: string) {
  return ({ clients: "کارفرماها", clientTypes: "نوع کارفرما", statuses: "وضعیت‌ها", managers: "مدیران پروژه", costCenters: "مراکز هزینه", projects: "پروژه‌ها و تخصیص‌ها" } as Record<string, string>)[section] ?? section;
}

function validateUniqueRequiredList(issues: AdminImportIssue[], section: string, title: string, values: string[]) {
  const seen = new Map<string, number>();
  values.forEach((value, index) => {
    const text = normalizedText(value);
    if (!text) {
      pushIssue(issues, { field: title, message: `${title} در ردیف ${index + 1} خالی است.`, section, severity: "error", suggestion: "این مقدار را در فایل اکسل همین تب تکمیل کنید یا ردیف خالی را حذف کنید." });
      return;
    }
    seen.set(text, (seen.get(text) ?? 0) + 1);
  });

  [...seen.entries()].forEach(([value, count]) => {
    if (count > 1) pushIssue(issues, { field: title, message: `${title} «${value}» ${count} بار تکرار شده است.`, section, severity: "error", suggestion: "مقادیر تکراری را در اکسل همین تب یکی کنید یا عنوان متفاوت بگذارید.", value });
  });
}

function blockUnexpectedAdditions(issues: AdminImportIssue[], afterData: DashboardData, section: string, title: string, beforeValues: string[], afterValues: string[], currentMode: ImportMode) {
  const beforeSet = toSet(beforeValues);
  afterValues.map(normalizedText).filter(Boolean).filter((value) => !beforeSet.has(value)).forEach((value) => {
    const allowedSection = currentMode.mode === "section" && currentMode.section === section;
    if (allowedSection || isApproved(afterData, section, value)) return;
    pushIssue(issues, {
      field: `base:${section}`,
      message: `${title} جدید «${value}» در این نوع import مجاز نیست.`,
      section,
      severity: "error",
      suggestion: currentMode.mode === "full"
        ? `این مورد در تب «${sectionLabel(section)}» پایین صفحه با کادر زرد نمایش داده شده است. اگر درست است، دکمه «تأیید و ثبت» همان ردیف را بزنید؛ سپس فایل اطلاعات کامل را دوباره import کنید.`
        : `این مقدار باید قبل از import این بخش، از تب «${sectionLabel(section)}» در سیستم ثبت شده باشد.`,
      value,
    });
  });
}

function pushMissingBaseProjectReference(issues: AdminImportIssue[], afterData: DashboardData, project: ProjectRecord, field: keyof ProjectRecord, title: string, tab: string, section: string, validOptions: string[]) {
  const value = normalizedText(project[field]);
  if (!value || validOptions.includes(value) || isApproved(afterData, section, value)) return;
  pushIssue(issues, {
    field: `base:${String(field)}`,
    message: `${title} «${value}» برای پروژه «${project.name || project.id || "بدون نام"}» هنوز در سیستم ثبت نشده است.`,
    projectId: project.id,
    projectName: project.name,
    section: "projects",
    severity: "error",
    suggestion: `این مورد در تب «${tab}» پایین صفحه با کادر زرد نمایش داده شده است. اگر درست است، دکمه «تأیید و ثبت» همان ردیف را بزنید؛ سپس فایل اطلاعات کامل را دوباره import کنید.`,
    value,
  });
}

function validateFullImportBaseRecords(issues: AdminImportIssue[], beforeData: DashboardData, afterData: DashboardData, beforeReferences: ImportedReferenceOptions, importedReferences: ImportedReferenceOptions, currentMode: ImportMode) {
  blockUnexpectedAdditions(issues, afterData, "clients", "کارفرما", beforeReferences.clients, importedReferences.clients, currentMode);
  blockUnexpectedAdditions(issues, afterData, "clientTypes", "نوع کارفرما", beforeReferences.clientTypes, importedReferences.clientTypes, currentMode);
  blockUnexpectedAdditions(issues, afterData, "statuses", "وضعیت", beforeReferences.statuses, importedReferences.statuses, currentMode);
  blockUnexpectedAdditions(issues, afterData, "managers", "مدیر پروژه", beforeReferences.managers, importedReferences.managers, currentMode);
  blockUnexpectedAdditions(issues, afterData, "costCenters", "کد مرکز هزینه", beforeReferences.costCenters, importedReferences.costCenters, currentMode);

  const beforeIds = new Set(beforeData.projects.map((project) => project.id).filter(Boolean));
  afterData.projects.forEach((project) => {
    const projectKey = project.id || project.name;
    const isNew = project.id ? !beforeIds.has(project.id) : Boolean(project.name);
    if (isNew && !(currentMode.mode === "section" && currentMode.section === "projects") && !isApproved(afterData, "projects", projectKey)) {
      pushIssue(issues, {
        field: "projectAddition",
        message: `پروژه جدید «${project.name || project.id || "بدون نام"}» از طریق این import مجاز نیست.`,
        projectId: project.id,
        projectName: project.name,
        section: "projects",
        severity: "error",
        suggestion: "این پروژه در تب «پروژه‌ها و تخصیص‌ها» پایین صفحه با کادر زرد نمایش داده شده است. اگر درست است، دکمه «تأیید و ثبت» همان ردیف را بزنید؛ سپس فایل اطلاعات کامل را دوباره import کنید.",
        value: projectKey,
      });
      return;
    }

    pushMissingBaseProjectReference(issues, afterData, project, "status", "وضعیت", "وضعیت‌ها", "statuses", beforeReferences.statuses);
    pushMissingBaseProjectReference(issues, afterData, project, "client", "کارفرما", "کارفرماها", "clients", beforeReferences.clients);
    pushMissingBaseProjectReference(issues, afterData, project, "clientType", "نوع کارفرما", "نوع کارفرما", "clientTypes", beforeReferences.clientTypes);
    pushMissingBaseProjectReference(issues, afterData, project, "manager", "مدیر پروژه", "مدیران پروژه", "managers", beforeReferences.managers);
    pushMissingBaseProjectReference(issues, afterData, project, "costCenterCode", "کد مرکز هزینه", "مراکز هزینه", "costCenters", beforeReferences.costCenters);
  });

  importedReferences.clients.forEach((client) => {
    const type = importedReferences.clientTypeMap[client];
    if (!type && !isApproved(afterData, "clients", client)) pushIssue(issues, { field: "base:clientType", message: `نوع کارفرما برای «${client}» مشخص نشده است.`, section: "clients", severity: "error", suggestion: "ابتدا نوع کارفرمای این کارفرما را از تب «کارفرماها» مشخص کنید؛ سپس فایل اطلاعات کامل را دوباره import کنید.", value: client });
    else if (type && !beforeReferences.clientTypes.includes(type) && !(currentMode.mode === "section" && currentMode.section === "clientTypes") && !isApproved(afterData, "clientTypes", type)) pushIssue(issues, { field: "base:clientType", message: `نوع کارفرمای «${type}» برای کارفرمای «${client}» هنوز در سیستم ثبت نشده است.`, section: "clients", severity: "error", suggestion: "این نوع کارفرما در تب «نوع کارفرما» پایین صفحه با کادر زرد نمایش داده شده است. اگر درست است، دکمه «تأیید و ثبت» همان ردیف را بزنید؛ سپس فایل اطلاعات کامل را دوباره import کنید.", value: type });
  });
}

function zodIssueToPersian(field: string, label: string, projectLabel: string) {
  if (field === "id") return `کد پروژه برای پروژه «${projectLabel}» خالی است.`;
  return `${label} برای پروژه «${projectLabel}» خالی است.`;
}

function validateProjectRequiredFields(issues: AdminImportIssue[], project: ProjectRecord, index: number) {
  const label = project.name || project.id || `ردیف ${index + 1}`;
  const result = ProjectImportSchema.safeParse({ client: normalizedText(project.client), clientType: normalizedText(project.clientType), contractFinancialType: normalizedText(project.contractFinancialType), costCenterCode: normalizedText(project.costCenterCode), id: normalizedText(project.id), manager: normalizedText(project.manager), name: normalizedText(project.name), status: normalizedText(project.status) });
  const fieldLabels: Record<string, string> = { client: "کارفرما", clientType: "نوع کارفرما", contractFinancialType: "نوع مالی قرارداد", costCenterCode: "کد مرکز هزینه", currencyType: "نوع ارز", id: "کد پروژه", manager: "مدیر پروژه", name: "نام پروژه", status: "وضعیت پروژه" };
  if (!result.success) {
    result.error.issues.forEach((issue) => {
      const field = String(issue.path[0] ?? "");
      const fieldLabel = fieldLabels[field] ?? field;
      pushIssue(issues, { field, message: zodIssueToPersian(field, fieldLabel, label), projectId: project.id, projectName: project.name, section: "projects", severity: "error", suggestion: `${fieldLabel} را در اکسل همین تب تکمیل کنید. اگر مقدار هنوز در سیستم نیست، ابتدا از تب مربوطه آن را اضافه کنید.`, value: normalizedText((project as any)[field]) });
    });
  }
  if ((project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && !normalizedText(project.currencyType)) pushIssue(issues, { field: "currencyType", message: `نوع ارز برای پروژه «${label}» خالی است.`, projectId: project.id, projectName: project.name, section: "projects", severity: "error", suggestion: "برای قرارداد ارزی یا ریالی، ارزی باید نوع ارز از مقادیر مجاز سیستم انتخاب شود." });
}

function validateProjectReferences(issues: AdminImportIssue[], project: ProjectRecord, reference: ImportedReferenceOptions) {
  const label = project.name || project.id || "پروژه بدون نام";
  const checks: Array<[keyof ProjectRecord, string, string[], string]> = [["status", "وضعیت پروژه", reference.statuses, "وضعیت‌ها"], ["clientType", "نوع کارفرما", reference.clientTypes, "نوع کارفرما"], ["client", "کارفرما", reference.clients, "کارفرماها"], ["manager", "مدیر پروژه", reference.managers, "مدیران پروژه"], ["costCenterCode", "کد مرکز هزینه", reference.costCenters, "مراکز هزینه"]];
  checks.forEach(([field, title, opts, tab]) => {
    const value = normalizedText(project[field]);
    if (!value || opts.includes(value)) return;
    pushIssue(issues, { field, message: `${title} «${value}» برای پروژه «${label}» در سیستم ثبت نشده است.`, projectId: project.id, projectName: project.name, section: "projects", severity: "error", suggestion: `ابتدا این مقدار را از تب «${tab}» همین صفحه اضافه کنید.`, value });
  });
}

function validateProjectEnumsAndTypes(issues: AdminImportIssue[], project: ProjectRecord) {
  const label = project.name || project.id || "پروژه بدون نام";
  if (project.contractFinancialType && !CONTRACT_TYPES.includes(project.contractFinancialType as any)) pushIssue(issues, { field: "contractFinancialType", message: `نوع مالی قرارداد «${project.contractFinancialType}» برای پروژه «${label}» معتبر نیست.`, projectId: project.id, projectName: project.name, section: "projects", severity: "error", suggestion: `نوع مالی قرارداد باید یکی از این مقادیر مجاز باشد: ${CONTRACT_TYPES.join("، ")}`, value: project.contractFinancialType });
  if (project.currencyType && !CURRENCY_TYPES.includes(project.currencyType as any)) pushIssue(issues, { field: "currencyType", message: `نوع ارز «${project.currencyType}» برای پروژه «${label}» معتبر نیست.`, projectId: project.id, projectName: project.name, section: "projects", severity: "error", suggestion: `نوع ارز باید یکی از این مقادیر مجاز باشد: ${CURRENCY_TYPES.join("، ")}`, value: project.currencyType });
  const startDate = normalizedText(project.dashboard.projectInfo[4]?.[1]);
  const finishDate = normalizedText(project.dashboard.projectInfo[3]?.[1]);
  [[startDate, "تاریخ شروع"], [finishDate, "تاریخ پایان"]].forEach(([value, title]) => {
    if (value && !PERSIAN_DATE_PATTERN.test(toEnglishDigits(value))) pushIssue(issues, { field: title, message: `${title} پروژه «${label}» باید با قالب 1403/01/01 وارد شود.`, projectId: project.id, projectName: project.name, section: "projects", severity: "warning", suggestion: "قالب پیشنهادی: 1403/01/01", value });
  });
}

function validateProjectNumericFields(issues: AdminImportIssue[], project: ProjectRecord) {
  const label = project.name || project.id || "پروژه بدون نام";
  const progressValue = numericValue(project.dashboard.progress.percent);

  if (progressValue !== null && (!Number.isFinite(progressValue) || progressValue < 0 || progressValue > 100 || !isProgressDecimal(project.dashboard.progress.percent))) {
    pushIssue(issues, {
      field: "progressPercent",
      message: `پیشرفت کل برای پروژه «${label}» باید عددی بین 0 تا 100 باشد. مقدار واردشده: «${normalizedText(project.dashboard.progress.percent)}»`,
      projectId: project.id,
      projectName: project.name,
      section: "projects",
      severity: "error",
      suggestion: "مقدار را به صورت عدد درصدی تجمعی بین 0 تا 100 وارد کنید.",
      value: normalizedText(project.dashboard.progress.percent),
    });
  }

  project.dashboard.sCurveChart.datasets.forEach((dataset) => {
    project.dashboard.sCurveChart.labels.forEach((month, index) => {
      const percentField = `S-Curve - ${dataset.label} - ${month ?? index + 1}`;
      const amountField = `S-Curve - ${dataset.label} - مبلغ ریالی - ${month ?? index + 1}`;
      const amountValue = dataset.amountData ? numericValue(dataset.amountData[index]) : null;
      const percentValue = numericValue(dataset.data[index]);

      if (dataset.amountData) {
        if (amountValue !== null && (!Number.isFinite(amountValue) || amountValue < 0 || !Number.isInteger(amountValue))) {
          pushIssue(issues, {
            field: amountField,
            message: `${amountField} برای پروژه «${label}» باید فقط عدد صحیح ریالی و غیرمنفی باشد. مقدار واردشده: «${normalizedText(dataset.amountData[index])}»`,
            projectId: project.id,
            projectName: project.name,
            section: "projects",
            severity: "error",
            suggestion: "مبلغ هزینه واقعی را بدون متن و فقط به صورت عدد ریالی وارد کنید؛ نمایش ریالی با فرمت اکسل انجام می‌شود.",
            value: normalizedText(dataset.amountData[index]),
          });
        }
        return;
      }

      if (percentValue !== null && (!Number.isFinite(percentValue) || percentValue < 0 || percentValue > 100 || !isProgressDecimal(dataset.data[index]))) {
        pushIssue(issues, {
          field: percentField,
          message: `${percentField} برای پروژه «${label}» باید عددی تجمعی بین 0 تا 100 باشد. مقدار واردشده: «${normalizedText(dataset.data[index])}»`,
          projectId: project.id,
          projectName: project.name,
          section: "projects",
          severity: "error",
          suggestion: "مقدار درصدی را به صورت عدد تجمعی از 0 تا 100 وارد کنید یا سلول را خالی بگذارید.",
          value: normalizedText(dataset.data[index]),
        });
      }
    });
  });
}
function buildReview(issues: AdminImportIssue[], beforeData: DashboardData, afterData: DashboardData, beforeReferences: ImportedReferenceOptions, importedReferences: ImportedReferenceOptions, hideSummary = false): AdminImportReview {
  const summary = hideSummary ? [] : [projectSummary(beforeData, afterData), diffList("کارفرماها", beforeReferences.clients, importedReferences.clients), diffList("نوع کارفرما", beforeReferences.clientTypes, importedReferences.clientTypes), diffList("وضعیت‌های پروژه", beforeReferences.statuses, importedReferences.statuses), diffList("مدیران پروژه", beforeReferences.managers, importedReferences.managers), diffList("مراکز هزینه", beforeReferences.costCenters, importedReferences.costCenters)].filter((item) => item.added.length || item.changed.length || item.removed.length);
  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");
  return { additionsCount: summary.reduce((total, item) => total + item.added.length, 0), changes: adminChangeSummary(beforeData, afterData), errors, removalsCount: summary.reduce((total, item) => total + item.removed.length, 0), summary, warnings };
}

export function reviewAdminImport(beforeData: DashboardData, afterData: DashboardData): AdminImportReview {
  const allIssues: AdminImportIssue[] = [];
  const currentMode = importMode(afterData);
  const importedReferences = explicitReferences(afterData);
  const beforeReferences = explicitReferences(beforeData);
  const projectReference = currentMode.mode === "full" || currentMode.section === "projects" ? beforeReferences : importedReferences;

  validateUniqueRequiredList(allIssues, "clientTypes", "نوع کارفرما", importedReferences.clientTypes);
  validateUniqueRequiredList(allIssues, "clients", "کارفرما", importedReferences.clients);
  validateUniqueRequiredList(allIssues, "statuses", "وضعیت پروژه", importedReferences.statuses);
  validateUniqueRequiredList(allIssues, "managers", "مدیر پروژه", importedReferences.managers);
  validateUniqueRequiredList(allIssues, "costCenters", "کد مرکز هزینه", importedReferences.costCenters);

  validateFullImportBaseRecords(allIssues, beforeData, afterData, beforeReferences, importedReferences, currentMode);

  const hasBlockingBaseErrors = currentMode.mode === "full" && allIssues.some((issue) => issue.severity === "error" && (issue.field?.startsWith("base:") || issue.field === "projectAddition"));
  if (hasBlockingBaseErrors) {
    return buildReview(allIssues.filter((issue) => issue.severity === "error" && (issue.field?.startsWith("base:") || issue.field === "projectAddition")), beforeData, afterData, beforeReferences, importedReferences, true);
  }

  const projectIds = new Map<string, number>();
  afterData.projects.forEach((project, index) => {
    const id = normalizedText(project.id);
    if (id) projectIds.set(id, (projectIds.get(id) ?? 0) + 1);
    validateProjectRequiredFields(allIssues, project, index);
    validateProjectReferences(allIssues, project, projectReference);
    validateProjectEnumsAndTypes(allIssues, project);
    validateProjectNumericFields(allIssues, project);
  });

  [...projectIds.entries()].forEach(([id, count]) => {
    if (count > 1) pushIssue(allIssues, { field: "id", message: `کد پروژه «${id}» ${count} بار تکرار شده است.`, section: "projects", severity: "error", suggestion: "کد پروژه باید یکتا باشد. اگر پروژه جدید است، آن را فقط از تب «پروژه‌ها و تخصیص‌ها» اضافه کنید.", value: id });
  });

  return buildReview(allIssues, beforeData, afterData, beforeReferences, importedReferences, currentMode.mode === "full");
}
