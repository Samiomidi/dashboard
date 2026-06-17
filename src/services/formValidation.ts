import { parseNumber } from "../utils/common";
import { isValidPersianDateInput } from "../utils/persianDate";
import type { PairRow, ProjectRecord } from "../types/dashboard";

export interface ReportingValidationResult {
  financial: {
    fieldErrors: Record<string, string>;
    pairErrors: Record<string, string>;
  };
  general: {
    finishDate?: string;
    name?: string;
    startDate?: string;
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

function validateDate(value: string, fieldLabel: string) {
  const result = isValidPersianDateInput(value);
  if (result.isValid) return "";
  return result.error || `فرمت ${fieldLabel} اشتباه است. از الگوی 1404/03/26 استفاده کن.`;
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
      const error = validateNumberRange(value, label, { min: 0, max: 100 });
      if (error) errors[key] = `${error} مقدار را به صورت درصد وارد کن.`;
      return;
    }

    const error = validateNumberRange(value, label, { min: 0 });
    if (error) errors[key] = error;
  });

  return errors;
}

export function validateReportingProject(project: ProjectRecord): ReportingValidationResult {
  const general = {
    finishDate: validateDate(project.dashboard.projectInfo[3]?.[1] ?? "", "تاریخ پایان برنامه‌ای"),
    name: validateRequiredText(project.name, "نام پروژه"),
    startDate: validateDate(project.dashboard.projectInfo[4]?.[1] ?? "", "تاریخ شروع"),
    status: validateRequiredText(project.status, "وضعیت پروژه"),
  };

  const progressFieldErrors: Record<string, string> = {};
  const progressPairErrors = validatePairRows(
    project.dashboard.progress.stats.map((item) => [item.label, item.value]),
    {
      percentLabels: new Set(project.dashboard.progress.stats.map((item) => item.label)),
      requireValue: true,
    },
  );
  const progressPercentError = validateNumberRange(
    project.dashboard.progress.percent,
    "درصد پیشرفت فیزیکی",
    { min: 0, max: 100 },
  );
  if (progressPercentError) {
    progressFieldErrors.progressPercent = `${progressPercentError} مقدار را به صورت عدد بین 0 تا 100 وارد کن.`;
  }

  const sCurveErrors: Record<string, string> = {};
  project.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    dataset.data.forEach((value, monthIndex) => {
      if (value === null || value === undefined) return;
      const error = validateNumberRange(
        value,
        `${dataset.label} - ${project.dashboard.sCurveChart.labels[monthIndex]}`,
        { min: 0, max: 100 },
      );
      if (error) {
        sCurveErrors[`${datasetIndex}-${monthIndex}`] =
          `${error} مقدار را به صورت درصد تجمعی وارد کن.`;
      }
    });
  });

  const financialFieldErrors: Record<string, string> = {};
  const percentUsageError = validateNumberRange(
    project.dashboard.budgetUsageChart.data[0],
    "درصد بودجه مصرف شده",
    { min: 0, max: 100 },
  );
  if (percentUsageError) {
    financialFieldErrors.budgetUsage = `${percentUsageError} مقدار را بین 0 تا 100 وارد کن.`;
  }

  const chartFieldKeys = [
    {
      key: "costSpent",
      label: "مقدار هزینه شده در نمودار هزینه/بودجه",
      value: project.dashboard.costToBudgetChart.data[0],
    },
    {
      key: "costRemaining",
      label: "مقدار باقی‌مانده در نمودار هزینه/بودجه",
      value: project.dashboard.costToBudgetChart.data[1],
    },
  ];
  chartFieldKeys.forEach((item) => {
    const error = validateNumberRange(item.value, item.label, { min: 0 });
    if (error) financialFieldErrors[item.key] = error;
  });

  const financialPairErrors = {
    ...prefixErrors("budgetRows", validatePairRows(project.dashboard.budgetRows, { requireValue: true })),
    ...prefixErrors("definedCosts", validatePairRows(project.dashboard.definedCosts, { requireValue: true })),
    ...prefixErrors("actualCosts", validatePairRows(project.dashboard.actualCosts, { requireValue: true })),
    ...prefixErrors("costRows", validatePairRows(project.dashboard.costRows, { requireValue: true })),
    ...prefixErrors("contractRows", validatePairRows(project.dashboard.contractRows, { requireValue: true })),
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
