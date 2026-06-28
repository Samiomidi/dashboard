import { parseNumber } from "../utils/common";
import { isValidPersianDateInput, toEnglishDigits } from "../utils/persianDate";
import type { PairRow, ProjectRecord } from "../types/dashboard";
import { isRialOnlyProject } from "./dashboardDataService";

export interface ReportingValidationResult {
  financial: {
    fieldErrors: Record<string, string>;
    pairErrors: Record<string, string>;
  };
  general: {
    actualEndDate?: string;
    actualStartDate?: string;
    contractEndDate?: string;
    contractStartDate?: string;
    name?: string;
    status?: string;
  };
  progress: {
    fieldErrors: Record<string, string>;
    pairErrors: Record<string, string>;
    sCurveErrors: Record<string, string>;
  };
  isValid: boolean;
}

function validateRequiredText(value: string, fieldLabel: string) {
  if (String(value ?? "").trim()) return "";
  return `${fieldLabel} الزامی است.`;
}

function validateNumberRange(
  value: unknown,
  fieldLabel: string,
  options?: { max?: number; min?: number },
) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return `${fieldLabel} را وارد کن.`;

  const numericValue = parseNumber(trimmed);
  const min = options?.min ?? 0;
  const max = options?.max;

  if (numericValue < min) {
    return `${fieldLabel} نمی‌تواند کمتر از ${min} باشد.`;
  }

  if (typeof max === "number" && numericValue > max) {
    return `${fieldLabel} باید بین ${min} تا ${max} باشد.`;
  }

  return "";
}

function validateProgressPercent(value: unknown, fieldLabel: string) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return `${fieldLabel} را وارد کن.`;

  const normalized = trimmed
    .replace(/[\u066B]/g, ".")
    .replace(/[٫]/g, ".")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return `${fieldLabel} را به صورت عدد با حداکثر دو رقم اعشار وارد کن.`;
  }

  return validateNumberRange(normalized, fieldLabel, { min: 0, max: 100 });
}

function validateDate(value: string, fieldLabel: string) {
  const result = isValidPersianDateInput(value);
  if (result.isValid) return "";
  return result.error || `فرمت ${fieldLabel} اشتباه است. از الگوی 1404/03/26 استفاده کن.`;
}

function validateDateRange(start: string, end: string, endLabel: string) {
  if (!isValidPersianDateInput(start).isValid || !isValidPersianDateInput(end).isValid) return "";
  return toEnglishDigits(end) < toEnglishDigits(start)
    ? `${endLabel} نمی‌تواند قبل از تاریخ شروع باشد.`
    : "";
}

function validatePairRows(
  rows: PairRow[],
  options?: { percentLabels?: Set<string>; requireValue?: boolean },
) {
  const errors: Record<string, string> = {};

  rows.forEach(([label, value], index) => {
    const key = `${index}`;
    if (options?.requireValue && !String(value ?? "").trim()) {
      errors[key] = `${label} را وارد کن.`;
      return;
    }

    if (!String(value ?? "").trim()) return;

    if (options?.percentLabels?.has(label)) {
      const error = validateProgressPercent(value, label);
      if (error) errors[key] = `${error} مقدار را به صورت درصد وارد کن.`;
      return;
    }

    const error = validateNumberRange(value, label, { min: 0 });
    if (error) errors[key] = error;
  });

  return errors;
}

function validateIndexedPairRows(
  rows: Array<[number, PairRow | undefined]>,
  options?: { percentLabels?: Set<string>; requireValue?: boolean },
) {
  const errors: Record<string, string> = {};

  rows.forEach(([sourceIndex, row]) => {
    if (!row) return;
    const rowErrors = validatePairRows([row], options);
    if (rowErrors[0]) errors[sourceIndex] = rowErrors[0];
  });

  return errors;
}

export function validateReportingProject(project: ProjectRecord): ReportingValidationResult {
  const contractStartDate = project.dashboard.projectInfo[4]?.[1] ?? "";
  const contractEndDate = project.dashboard.projectInfo[3]?.[1] ?? "";
  const actualStartDate = project.dashboard.projectInfo[5]?.[1] ?? "";
  const actualEndDate = project.dashboard.projectInfo[6]?.[1] ?? "";
  const general = {
    actualEndDate: validateDate(actualEndDate, "تاریخ پایان واقعی") || validateDateRange(actualStartDate, actualEndDate, "تاریخ پایان واقعی"),
    actualStartDate: validateDate(actualStartDate, "تاریخ شروع واقعی"),
    contractEndDate: validateDate(contractEndDate, "تاریخ پایان قراردادی") || validateDateRange(contractStartDate, contractEndDate, "تاریخ پایان قراردادی"),
    contractStartDate: validateDate(contractStartDate, "تاریخ شروع قراردادی"),
    name: validateRequiredText(project.name, "نام پروژه"),
    status: validateRequiredText(project.status, "وضعیت پروژه"),
  };

  const progressFieldErrors: Record<string, string> = {};
  const progressPairErrors: Record<string, string> = {};

  const sCurveErrors: Record<string, string> = {};
  project.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    dataset.data.forEach((value, monthIndex) => {
      if (value === null || value === undefined) return;
      const error = validateProgressPercent(
        value,
        `${dataset.label} - ${project.dashboard.sCurveChart.labels[monthIndex]}`,
      );
      if (error) {
        sCurveErrors[`${datasetIndex}-${monthIndex}`] =
          `${error} مقدار را به صورت درصد تجمعی وارد کن.`;
      }
    });
  });

  const financialFieldErrors: Record<string, string> = {};
  const visibleBudgetRows = isRialOnlyProject(project)
    ? [[0, project.dashboard.budgetRows[0]] as [number, PairRow | undefined]]
    : project.dashboard.budgetRows.map((row, index) => [index, row] as [number, PairRow | undefined]);

  const financialPairErrors = {
    ...prefixErrors("budgetRows", validateIndexedPairRows(visibleBudgetRows, { requireValue: true })),
    ...prefixErrors("definedCosts", validatePairRows(project.dashboard.definedCosts, { requireValue: true })),
    ...prefixErrors("actualCosts", validatePairRows(project.dashboard.actualCosts, { requireValue: true })),
    ...prefixErrors("costRows", validateIndexedPairRows([[0, project.dashboard.costRows[0]], [1, project.dashboard.costRows[1]], [2, project.dashboard.costRows[2]]], { requireValue: true })),
    ...prefixErrors("contractRows", validateIndexedPairRows([[0, project.dashboard.contractRows[0]], [1, project.dashboard.contractRows[1]], [2, project.dashboard.contractRows[2]]], { requireValue: true })),
  };

  const isValid =
    !Object.values(general).some(Boolean) &&
    !Object.keys(progressFieldErrors).length &&
    !Object.keys(progressPairErrors).length &&
    !Object.keys(sCurveErrors).length &&
    !Object.keys(financialFieldErrors).length &&
    !Object.keys(financialPairErrors).length;

  return {
    financial: {
      fieldErrors: financialFieldErrors,
      pairErrors: financialPairErrors,
    },
    general,
    isValid,
    progress: {
      fieldErrors: progressFieldErrors,
      pairErrors: progressPairErrors,
      sCurveErrors,
    },
  };
}

function prefixErrors(prefix: string, errors: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(errors).map(([key, value]) => [`${prefix}.${key}`, value]),
  );
}
