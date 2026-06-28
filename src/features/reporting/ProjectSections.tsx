import type { ReactNode } from "react";
import {
  FormGrid,
  ReadOnlyField,
  SelectField,
  TextField,
  ValidatedPersianDateField,
} from "../../components/forms/Fields";
import { FormulaTooltip } from "../../components/ui/FormulaTooltip";
import type { ReportingValidationResult } from "../../services/formValidation";
import {
  deriveProject,
  projectBudget,
} from "../../services/dashboardDataService";
import { BudgetingProjectForm, FinancialProjectForm as FinancialRealizationProjectForm } from "./FinancialProjectForm";
import type { CalculatorState } from "./FinancialProjectForm";
import type { ProjectRecord } from "../../types/dashboard";
import { parseNumber } from "../../utils/common";
import { isValidPersianDateInput, toEnglishDigits } from "../../utils/persianDate";

type PatchDraft = (updater: (project: ProjectRecord) => void) => void;

function sanitizeProgressDecimalInput(value: string) {
  const normalized = String(value ?? "")
    .replace(/[\u066B]/g, ".")
    .replace(/[٫]/g, ".")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  if (!/^\d*(?:\.\d{0,2})?$/.test(normalized)) return null;
  return normalized;
}

const LABELS = {
  name: "\u0646\u0627\u0645 \u067e\u0631\u0648\u0698\u0647",
  code: "\u06a9\u062f \u067e\u0631\u0648\u0698\u0647",
  status: "\u0648\u0636\u0639\u06cc\u062a \u067e\u0631\u0648\u0698\u0647",
  client: "\u06a9\u0627\u0631\u0641\u0631\u0645\u0627",
  clientType: "\u0646\u0648\u0639 \u06a9\u0627\u0631\u0641\u0631\u0645\u0627",
  manager: "\u0645\u062f\u06cc\u0631 \u067e\u0631\u0648\u0698\u0647",
  costCenter:
    "\u06a9\u062f \u0645\u0631\u06a9\u0632 \u0647\u0632\u06cc\u0646\u0647",
  contractType:
    "\u0646\u0648\u0639 \u0645\u0627\u0644\u06cc \u0642\u0631\u0627\u0631\u062f\u0627\u062f",
  currencyType: "\u0646\u0648\u0639 \u0627\u0631\u0632",
  contractStart: "تاریخ شروع قراردادی",
  contractEnd: "تاریخ پایان قراردادی",
  actualStart: "تاریخ شروع واقعی",
  actualEnd: "تاریخ پایان واقعی",
  cancel: "\u0644\u063a\u0648",
  save: "\u0630\u062e\u06cc\u0631\u0647 \u0627\u0637\u0644\u0627\u0639\u0627\u062a",
  edit: "\u0648\u06cc\u0631\u0627\u06cc\u0634 \u0627\u0637\u0644\u0627\u0639\u0627\u062a",
  currency: "\u0627\u0631\u0632\u06cc",
  rial: "\u0631\u06cc\u0627\u0644",
  rialCurrency: "\u0631\u06cc\u0627\u0644\u06cc\u060c \u0627\u0631\u0632\u06cc",
  totalProgress: "\u067e\u06cc\u0634\u0631\u0641\u062a \u06a9\u0644",
  lowerStats:
    "\u0634\u0627\u062e\u0635\u200c\u0647\u0627\u06cc \u067e\u0627\u06cc\u06cc\u0646 \u06a9\u0627\u0631\u062a \u067e\u06cc\u0634\u0631\u0641\u062a",
  sCurve: "\u0646\u0645\u0648\u062f\u0627\u0631 S-Curve",
  sCurveHelp:
    "\u0645\u0642\u0627\u062f\u06cc\u0631 \u0627\u06cc\u0646 \u0628\u062e\u0634 \u0628\u0627\u06cc\u062f \u0628\u0647 \u0635\u0648\u0631\u062a \u062f\u0631\u0635\u062f \u062a\u062c\u0645\u0639\u06cc \u0628\u06cc\u0646 0 \u062a\u0627 100 \u0648\u0627\u0631\u062f \u0634\u0648\u0646\u062f.",
  source:
    "\u0627\u06cc\u0646 \u0645\u0642\u062f\u0627\u0631 \u0628\u0647 \u0635\u0648\u0631\u062a \u062f\u0631\u0635\u062f\u06cc \u0648 \u0627\u0632 \u062f\u0627\u062f\u0647\u200c\u0647\u0627\u06cc \u06af\u0632\u0627\u0631\u0634\u200c\u062f\u0647\u06cc \u0645\u062d\u0627\u0633\u0628\u0647 \u0645\u06cc\u200c\u0634\u0648\u062f.",
  auto: "\u062e\u0648\u062f\u06a9\u0627\u0631 \u0627\u0632 \u062f\u0627\u062f\u0647\u200c\u0647\u0627\u06cc \u0648\u0627\u0631\u062f\u0634\u062f\u0647 \u0645\u062d\u0627\u0633\u0628\u0647 \u0645\u06cc\u200c\u0634\u0648\u062f.",
  percent: "\u066a",
  actualCostAmount:
    "\u0645\u0628\u0644\u063a \u0631\u06cc\u0627\u0644\u06cc \u0647\u0632\u06cc\u0646\u0647 \u0634\u062f\u0647",
  actualCostPercent:
    "\u062f\u0631\u0635\u062f \u0627\u0632 \u06a9\u0644 \u0628\u0648\u062f\u062c\u0647",
  financialPlan:
    "\u067e\u06cc\u0634\u0631\u0641\u062a \u0628\u0631\u0646\u0627\u0645\u0647 \u0627\u06cc \u0645\u0627\u0644\u06cc",
  syncFinancialPlan:
    "\u0628\u0631\u0627\u0628\u0631 \u067e\u06cc\u0634\u0631\u0641\u062a \u0628\u0631\u0646\u0627\u0645\u0647 \u0627\u06cc \u062f\u0631 \u0646\u0638\u0631 \u0628\u06af\u06cc\u0631",
};

const PERFORMANCE_FORMULAS: Record<string, string> = {
  CPI: "CPI = Actual / Spent * 100",
  SPI: "SPI = Actual / Planned * 100",
  "\u0645\u0627\u0644\u06cc":
    "Financial Realization = Received / Planned Financial Amount To Date * 100",
  "\u062a\u062d\u0642\u0642 \u0645\u0627\u0644\u06cc":
    "Financial Realization = Received / Planned Financial Amount To Date * 100",
  "\u067e\u06cc\u0634\u0631\u0641\u062a \u06a9\u0644":
    "Progress = latest valid Actual value in S-Curve",
  "\u0645\u062f\u0627\u0631\u06a9":
    "Documents = latest valid Documents value in S-Curve",
  "\u0647\u0632\u06cc\u0646\u0647 \u0648\u0627\u0642\u0639\u06cc":
    "Actual Cost % = Actual Cost Amount / Total Budget * 100",
  "\u0628\u0631\u0646\u0627\u0645\u0647":
    "Planned = latest valid Planned value in S-Curve",
};

function formatReportingKpiValue(value: unknown, percent: unknown) {
  const parsedValue = parseNumber(value);
  let numericValue = Number.isFinite(parsedValue)
    ? parsedValue
    : parseNumber(percent);
  if (Math.abs(numericValue) <= 2) numericValue *= 100;
  const rounded =
    Math.abs(numericValue % 1) < 0.01
      ? numericValue.toFixed(0)
      : numericValue.toFixed(1);
  return `${rounded}%`;
}

interface GeneralFormProps {
  clientOptions: string[];
  clientTypeMap: Record<string, string>;
  contractFinancialType: string;
  currencyType: string;
  draft: ProjectRecord;
  finalizedProject: ProjectRecord;
  errors: ReportingValidationResult["general"];
  isEditing: boolean;
  onCancel: () => void;
  onEdit: () => void;
  onSave: () => void;
  patchDraft: PatchDraft;
  statusOptions: string[];
}

interface ProjectFormProps {
  draft: ProjectRecord;
  finalizedProject: ProjectRecord;
  patchDraft: PatchDraft;
}

function FormulaReadOnlyField({
  label,
  previousValue,
  value,
}: {
  label: string;
  previousValue?: string | number;
  value: string | number;
}) {
  const formula = PERFORMANCE_FORMULAS[label];
  const changed = previousValue !== undefined && String(previousValue) !== String(value);

  return (
    <div className={`relative min-w-0 rounded-lg border bg-slate-50 p-3 dark:bg-[#132136] ${changed ? "border-amber-400 dark:border-amber-400" : "border-slate-200 dark:border-slate-700"}`}>
      <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs font-bold text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {formula ? (
          <FormulaTooltip
            formula={formula}
            source={LABELS.source}
            title={label}
            tone="emerald"
          />
        ) : null}
      </div>
      <div className="text-sm font-black text-slate-900 dark:text-slate-100">
        {value}
      </div>
    </div>
  );
}

function SCurveField({
  error,
  label,
  onChange,
  previousValue,
  readOnly = false,
  unit = "",
  value,
}: {
  error?: string;
  label: string;
  onChange: (value: string) => void;
  previousValue?: string | number | null;
  readOnly?: boolean;
  unit?: string;
  value: string | number | null | undefined;
}) {
  const changed = previousValue !== undefined && String(previousValue ?? "") !== String(value ?? "");
  return (
    <label className="grid min-w-0 gap-1 text-right">
      <span
        className="h-4 truncate text-[11px] font-bold leading-4 text-slate-500 dark:text-slate-400"
        title={label}
      >
        {label}
      </span>
      {changed ? <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {String(previousValue ?? "-")}</span> : null}
      {error ? (
        <span
          className="truncate text-[10px] font-bold text-rose-500"
          title={error}
        >
          {error}
        </span>
      ) : null}
      <div className="relative">
        <input
          className={`h-8 w-full min-w-0 rounded-md border px-6 text-center text-xs font-black outline-none focus:ring-2 ${unit ? "pl-11" : ""} ${readOnly ? "cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-[#07111f] dark:text-slate-300" : "bg-white text-slate-800 dark:bg-[#132136] dark:text-slate-100"} ${error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500" : changed ? "border-amber-400 focus:border-amber-500 dark:border-amber-400" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"}`}
          dir="ltr"
          inputMode="decimal"
          onChange={(event) => {
            const nextValue = sanitizeProgressDecimalInput(event.target.value);
            if (nextValue === null) return;
            onChange(nextValue);
          }}
          readOnly={readOnly}
          value={value === undefined || value === null ? "" : value}
        />
        <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
          {unit || LABELS.percent}
        </span>
      </div>
    </label>
  );
}

function SCurveActualCostField({
  amount,
  month,
  onAmountChange,
  previousAmount,
  percent,
}: {
  amount: string | number | null | undefined;
  month: string;
  onAmountChange: (value: string) => void;
  previousAmount?: string | number | null;
  percent: string | number | null | undefined;
}) {
  const changed = previousAmount !== undefined && String(previousAmount ?? "") !== String(amount ?? "");
  return (
    <label className="grid min-w-0 gap-1 text-right">
      <span
        className="h-4 truncate text-[11px] font-bold leading-4 text-slate-500 dark:text-slate-400"
        title={month}
      >
        {month}
      </span>
      {changed ? <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {String(previousAmount ?? "-")}</span> : null}
      <div className="relative">
        <input
          className={`h-8 w-full min-w-0 rounded-md border bg-white px-2 pl-11 text-left text-xs font-black text-slate-800 outline-none focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${changed ? "border-amber-400 focus:border-amber-500 dark:border-amber-400" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"}`}
          dir="ltr"
          inputMode="numeric"
          onChange={(event) => {
            const rawValue = String(event.target.value ?? "").replace(
              /[^\d\u06F0-\u06F9\u0660-\u0669]/g,
              "",
            );
            const parsed = parseNumber(rawValue);
            onAmountChange(rawValue ? String(parsed) : "");
          }}
          value={amount === undefined || amount === null ? "" : amount}
        />
        <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
          {LABELS.rial}
        </span>
      </div>
      {changed ? <div className="mb-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {previousValue}</div> : null}
      <div
        className="flex h-8 min-w-0 items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 text-[11px] font-black text-slate-600 dark:border-slate-700 dark:bg-[#07111f] dark:text-slate-300"
        dir="ltr"
      >
        <span>{percent === undefined || percent === null || percent === "" ? "-" : percent}</span>
        <span className="text-[10px] text-slate-400">{LABELS.percent}</span>
      </div>
    </label>
  );
}

function SCurveFieldRow({
  children,
  variant = "percent",
}: {
  children: ReactNode;
  variant?: "amount" | "percent";
}) {
  const gridClass =
    variant === "amount"
      ? "grid w-full grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7"
      : "grid w-full grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7 xl:grid-cols-13";

  if (variant === "amount") {
    return (
      <div className="pb-1">
        <div className={gridClass}>{children}</div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto pb-1">
      <div className={gridClass}>{children}</div>
    </div>
  );
}

export function ProjectGeneralForm({
  clientOptions,
  clientTypeMap,
  contractFinancialType,
  currencyType,
  draft,
  finalizedProject,
  errors,
  isEditing,
  onCancel,
  onEdit,
  onSave,
  patchDraft,
  statusOptions,
}: GeneralFormProps) {
  const contractStartDate = draft.dashboard.projectInfo[4]?.[1] ?? "";
  const contractEndDate = draft.dashboard.projectInfo[3]?.[1] ?? "";
  const actualStartDate = draft.dashboard.projectInfo[5]?.[1] ?? "";
  const actualEndDate = draft.dashboard.projectInfo[6]?.[1] ?? "";
  const contractStartValidation = isValidPersianDateInput(
    contractStartDate,
  );
  const contractEndValidation = isValidPersianDateInput(
    contractEndDate,
  );
  const actualStartValidation = isValidPersianDateInput(actualStartDate);
  const actualEndValidation = isValidPersianDateInput(actualEndDate);
  const contractRangeError = contractStartValidation.isValid && contractEndValidation.isValid && toEnglishDigits(contractEndDate) < toEnglishDigits(contractStartDate)
    ? "تاریخ پایان قراردادی نمی‌تواند قبل از تاریخ شروع قراردادی باشد."
    : "";
  const actualRangeError = actualStartValidation.isValid && actualEndValidation.isValid && toEnglishDigits(actualEndDate) < toEnglishDigits(actualStartDate)
    ? "تاریخ پایان واقعی نمی‌تواند قبل از تاریخ شروع واقعی باشد."
    : "";

  function updateClient(value: string) {
    patchDraft((next) => {
      next.client = value;
      next.dashboard.projectInfo[0][1] = value;
      next.clientType = clientTypeMap[value] ?? "";
    });
  }

  function EditableField({
    children,
    label,
    previousValue,
    value,
  }: {
    children: ReactNode;
    label: string;
    previousValue: string;
    value: string;
  }) {
    return isEditing ? children : <ReadOnlyField label={label} previousValue={previousValue} value={value} />;
  }

  return (
    <div className="grid gap-4">
      <FormGrid>
        <EditableField label={LABELS.name} previousValue={finalizedProject.name} value={draft.name}>
          <TextField
            error={isEditing ? errors.name : ""}
            label={LABELS.name}
            onChange={(value) =>
              patchDraft((next) => {
                next.name = value;
              })
            }
            previousValue={finalizedProject.name}
            value={draft.name}
          />
        </EditableField>
        <ReadOnlyField label={LABELS.code} previousValue={finalizedProject.id} value={draft.id} />
        <EditableField label={LABELS.status} previousValue={finalizedProject.status} value={draft.status}>
          <SelectField
            error={isEditing ? errors.status : ""}
            label={LABELS.status}
            onChange={(value) =>
              patchDraft((next) => {
                next.status = value;
                next.dashboard.projectStatus = value;
              })
            }
            options={statusOptions}
            previousValue={finalizedProject.status}
            value={draft.status}
          />
        </EditableField>
        <EditableField label={LABELS.client} previousValue={finalizedProject.client} value={draft.client}>
          <SelectField
            label={LABELS.client}
            onChange={updateClient}
            options={clientOptions}
            previousValue={finalizedProject.client}
            value={draft.client}
          />
        </EditableField>
        <ReadOnlyField label={LABELS.clientType} previousValue={finalizedProject.clientType} value={draft.clientType} />
        <ReadOnlyField label={LABELS.manager} previousValue={finalizedProject.manager} value={draft.manager} />
        <ReadOnlyField label={LABELS.costCenter} previousValue={finalizedProject.costCenterCode} value={draft.costCenterCode} />
        <ReadOnlyField
          label={LABELS.contractType}
          previousValue={finalizedProject.contractFinancialType}
          value={contractFinancialType}
        />
        {(contractFinancialType === LABELS.currency ||
          contractFinancialType === LABELS.rialCurrency) && (
          <ReadOnlyField label={LABELS.currencyType} previousValue={finalizedProject.currencyType} value={currencyType} />
        )}
      </FormGrid>
      <section className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <h3 className="text-sm font-black text-slate-900 dark:text-white">تاریخ‌های قراردادی</h3>
        <FormGrid>
          <EditableField label={LABELS.contractStart} previousValue={finalizedProject.dashboard.projectInfo[4]?.[1] ?? ""} value={contractStartDate}>
            <ValidatedPersianDateField error={isEditing ? errors.contractStartDate || contractStartValidation.error : ""} label={LABELS.contractStart} onChange={(value) => patchDraft((next) => { next.dashboard.projectInfo[4] = [LABELS.contractStart, value]; })} previousValue={finalizedProject.dashboard.projectInfo[4]?.[1] ?? ""} value={contractStartDate} />
          </EditableField>
          <EditableField label={LABELS.contractEnd} previousValue={finalizedProject.dashboard.projectInfo[3]?.[1] ?? ""} value={contractEndDate}>
            <ValidatedPersianDateField error={isEditing ? errors.contractEndDate || contractEndValidation.error || contractRangeError : ""} label={LABELS.contractEnd} onChange={(value) => patchDraft((next) => { next.dashboard.projectInfo[3] = [LABELS.contractEnd, value]; })} previousValue={finalizedProject.dashboard.projectInfo[3]?.[1] ?? ""} value={contractEndDate} />
          </EditableField>
        </FormGrid>
      </section>
      <section className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <h3 className="text-sm font-black text-slate-900 dark:text-white">تاریخ‌های واقعی</h3>
        <FormGrid>
          <EditableField label={LABELS.actualStart} previousValue={finalizedProject.dashboard.projectInfo[5]?.[1] ?? ""} value={actualStartDate}>
            <ValidatedPersianDateField error={isEditing ? errors.actualStartDate || actualStartValidation.error : ""} label={LABELS.actualStart} onChange={(value) => patchDraft((next) => { next.dashboard.projectInfo[5] = [LABELS.actualStart, value]; })} previousValue={finalizedProject.dashboard.projectInfo[5]?.[1] ?? ""} value={actualStartDate} />
          </EditableField>
          <EditableField label={LABELS.actualEnd} previousValue={finalizedProject.dashboard.projectInfo[6]?.[1] ?? ""} value={actualEndDate}>
            <ValidatedPersianDateField error={isEditing ? errors.actualEndDate || actualEndValidation.error || actualRangeError : ""} label={LABELS.actualEnd} onChange={(value) => patchDraft((next) => { next.dashboard.projectInfo[6] = [LABELS.actualEnd, value]; })} previousValue={finalizedProject.dashboard.projectInfo[6]?.[1] ?? ""} value={actualEndDate} />
          </EditableField>
        </FormGrid>
      </section>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
        {isEditing ? (
          <>
            <button
              className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700"
              onClick={onCancel}
              type="button"
            >
              {LABELS.cancel}
            </button>
            <button
              className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950"
              disabled={
                Boolean(errors.name) ||
                Boolean(errors.status) ||
                !contractStartValidation.isValid ||
                !contractEndValidation.isValid ||
                !actualStartValidation.isValid ||
                !actualEndValidation.isValid ||
                Boolean(contractRangeError) ||
                Boolean(actualRangeError) ||
                Boolean(errors.contractEndDate) ||
                Boolean(errors.actualEndDate)
              }
              onClick={onSave}
              type="button"
            >
              {LABELS.save}
            </button>
          </>
        ) : (
          <button
            className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
            onClick={onEdit}
            type="button"
          >
            {LABELS.edit}
          </button>
        )}
      </div>
    </div>
  );
}

export function ProgressProjectForm({
  calculatedDraft,
  draft,
  finalizedProject,
  patchDraft,
  validation,
}: ProjectFormProps & {
  calculatedDraft: ProjectRecord;
  validation: ReportingValidationResult["progress"];
}) {
  return (
    <div className="grid min-w-0 gap-5 overflow-x-hidden">
      <div className="min-w-0 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-400/25 dark:bg-emerald-500/5">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
          شاخص‌های کلیدی عملکرد
        </h3>
        <div className="grid min-w-0 gap-3 md:grid-cols-3">
          {calculatedDraft.dashboard.kpis.map((kpi) => (
            <div
              className={`flex min-h-32 min-w-0 flex-col justify-between rounded-lg border bg-slate-50 p-3 dark:bg-[#132136] ${String(finalizedProject.dashboard.kpis.find((item) => item.title === kpi.title)?.value ?? "") !== String(kpi.value) ? "border-amber-400 dark:border-amber-400" : "border-slate-200 dark:border-slate-700"}`}
              key={kpi.title}
            >
              <div className="flex min-w-0 items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <span className="min-w-0 truncate">{kpi.title}</span>
                {PERFORMANCE_FORMULAS[kpi.title] ? (
                  <FormulaTooltip
                    formula={PERFORMANCE_FORMULAS[kpi.title]}
                    source={LABELS.source}
                    title={kpi.title}
                    tone="emerald"
                  />
                ) : null}
              </div>
              {String(finalizedProject.dashboard.kpis.find((item) => item.title === kpi.title)?.value ?? "") !== String(kpi.value) ? <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {finalizedProject.dashboard.kpis.find((item) => item.title === kpi.title)?.value ?? "-"}</div> : null}
              <div
                className="text-xl font-black text-slate-900 dark:text-white"
                dir="ltr"
              >
                {formatReportingKpiValue(kpi.value, kpi.percent)}
              </div>
              <div className="text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400">
                {LABELS.auto}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
          {LABELS.lowerStats}
        </h3>
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <FormulaReadOnlyField
            label={LABELS.totalProgress}
            previousValue={`${finalizedProject.dashboard.progress.percent}${LABELS.percent}`}
            value={`${calculatedDraft.dashboard.progress.percent}${LABELS.percent}`}
          />
          {calculatedDraft.dashboard.progress.stats.map((item, index) => (
            <FormulaReadOnlyField
              key={`${item.label}-${index}`}
              label={item.label}
              previousValue={finalizedProject.dashboard.progress.stats[index]?.value}
              value={item.value}
            />
          ))}
        </div>
      </div>
      <SCurveEditor
        draft={draft}
        errors={validation.sCurveErrors}
        finalizedProject={finalizedProject}
        patchDraft={patchDraft}
      />
    </div>
  );
}

export function FinancialProjectForm({
  calculatorState,
  draft,
  finalizedProject,
  onCalculatorStateChange,
  patchDraft,
  validation,
}: ProjectFormProps & { calculatorState: CalculatorState | null; onCalculatorStateChange: (state: CalculatorState) => void; validation: ReportingValidationResult["financial"] }) {
  const calculatedDraft = deriveProject(draft);
  return (
    <FinancialRealizationProjectForm
      calculatorState={calculatorState}
      calculatedDraft={calculatedDraft}
      draft={draft}
      finalizedProject={finalizedProject}
      onCalculatorStateChange={onCalculatorStateChange}
      patchDraft={patchDraft}
      validation={validation}
    />
  );
}

export { BudgetingProjectForm };

function SCurveEditor({
  draft,
  errors,
  finalizedProject,
  patchDraft,
}: ProjectFormProps & { errors: Record<string, string> }) {
  const labels = draft.dashboard.sCurveChart.labels;
  const budget = projectBudget(draft);
  const plannedDataset = draft.dashboard.sCurveChart.datasets.find((dataset) =>
    dataset.label.includes("\u0628\u0631\u0646\u0627\u0645\u0647"),
  );
  const finalizedDatasets = finalizedProject.dashboard.sCurveChart.datasets;
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        {LABELS.sCurve}
      </h3>
      <div className="grid min-w-0 gap-3">
        {draft.dashboard.sCurveChart.datasets.map((dataset, datasetIndex) => {
          const isActualCost = dataset.label.includes("هزینه واقعی");
          const isPlannedDataset = dataset === plannedDataset;
          const isFinancialPlan = dataset.label === LABELS.financialPlan;
          const isLinkedToPlanned = Boolean(dataset.linkedToPlanned);
          return (
            <div
              className="min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-[#132136]"
              key={dataset.label}
            >
              <div className="mb-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs font-black text-slate-600 dark:text-slate-300">
                    {dataset.label}
                  </div>
                  {isFinancialPlan ? (
                    <button
                      className={`flex h-8 w-fit items-center gap-2 rounded-lg border px-3 text-[11px] font-black transition ${
                        isLinkedToPlanned
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                          : "border-slate-200 bg-white text-slate-500 hover:border-emerald-300 hover:text-emerald-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300"
                      }`}
                      onClick={() =>
                        patchDraft((next) => {
                          const chart = next.dashboard.sCurveChart;
                          const target = chart.datasets[datasetIndex];
                          const shouldLink = !target.linkedToPlanned;
                          target.linkedToPlanned = shouldLink;
                          if (shouldLink) {
                            target.data = Array.from(
                              { length: chart.labels.length },
                              (_, index) => plannedDataset?.data[index] ?? null,
                            );
                          }
                        })
                      }
                      type="button"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border text-[10px] ${
                          isLinkedToPlanned
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-300 bg-white text-transparent dark:border-slate-600 dark:bg-[#132136]"
                        }`}
                      >
                        ✓
                      </span>
                      {LABELS.syncFinancialPlan}
                    </button>
                  ) : null}
                </div>
                <div className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {isActualCost
                    ? "مبلغ ریالی هزینه شده را وارد کنید؛ درصد از کل بودجه به صورت خودکار محاسبه می‌شود."
                    : LABELS.sCurveHelp}
                </div>
              </div>
              {isActualCost ? (
                <SCurveFieldRow variant="amount">
                  {labels.map((month, monthIndex) => (
                    <SCurveActualCostField
                      amount={dataset.amountData?.[monthIndex] ?? ""}
                      key={`actual-cost-${month}`}
                      month={month}
                      onAmountChange={(value) =>
                        patchDraft((next) => {
                          const target =
                            next.dashboard.sCurveChart.datasets[datasetIndex];
                          target.amountData = Array.from(
                            { length: labels.length },
                            (_, index) => target.amountData?.[index] ?? null,
                          );
                          const amount = value === "" ? null : parseNumber(value);
                          target.amountData[monthIndex] = amount;
                          target.data[monthIndex] =
                            amount === null || !budget
                              ? null
                              : Math.round((amount / budget) * 10000) / 100;
                        })
                      }
                      previousAmount={finalizedDatasets[datasetIndex]?.amountData?.[monthIndex]}
                      percent={
                        dataset.data[monthIndex] === null ||
                        dataset.data[monthIndex] === undefined
                          ? ""
                          : dataset.data[monthIndex]
                      }
                    />
                  ))}
                </SCurveFieldRow>
              ) : (
                <SCurveFieldRow>
                  {labels.map((month, monthIndex) => (
                    <SCurveField
                      error={errors[`${datasetIndex}-${monthIndex}`]}
                      key={month}
                      label={month}
                      onChange={(value) =>
                        patchDraft((next) => {
                          const parsedValue = value === "" ? null : value;
                          next.dashboard.sCurveChart.datasets[
                            datasetIndex
                          ].data[monthIndex] = parsedValue as any;
                          if (isPlannedDataset) {
                            next.dashboard.sCurveChart.datasets.forEach((target) => {
                              if (target.linkedToPlanned) {
                                target.data[monthIndex] = parsedValue as any;
                              }
                            });
                          }
                        })
                      }
                      previousValue={finalizedDatasets[datasetIndex]?.data?.[monthIndex]}
                      readOnly={isFinancialPlan && isLinkedToPlanned}
                      value={dataset.data[monthIndex] ?? ""}
                    />
                  ))}
                </SCurveFieldRow>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
