import type { ReactNode } from "react";
import {
  FormGrid,
  NumberField,
  ReadOnlyField,
  SelectField,
  TextField,
  ValidatedPersianDateField,
} from "../../components/forms/Fields";
import type { ReportingValidationResult } from "../../services/formValidation";
import type { PairRow, ProjectRecord } from "../../types/dashboard";
import { parseNumber } from "../../utils/common";
import { isValidPersianDateInput } from "../../utils/persianDate";

type PatchDraft = (updater: (project: ProjectRecord) => void) => void;

const PERFORMANCE_FORMULAS: Record<string, string> = {
  CPI: "CPI = آخرین مقدار «صرف شده» در S-Curve ÷ آخرین مقدار «برنامه» در S-Curve × 100",
  SPI: "SPI = آخرین مقدار «واقعی» در S-Curve ÷ آخرین مقدار «برنامه» در S-Curve × 100",
  مالی: "شاخص مالی = دریافتی ÷ کل هزینه × 100",
  "پیشرفت کل": "پیشرفت کل = آخرین مقدار معتبر دیتاست «واقعی» در جدول S-Curve",
  مدارک: "مدارک = آخرین مقدار معتبر دیتاست «مدارک» در جدول S-Curve",
  "صرف شده": "صرف شده = آخرین مقدار معتبر دیتاست «صرف شده» در جدول S-Curve",
  برنامه: "برنامه = آخرین مقدار معتبر دیتاست «برنامه» در جدول S-Curve",
};

interface GeneralFormProps {
  clientOptions: string[];
  clientTypeMap: Record<string, string>;
  contractFinancialType: string;
  currencyType: string;
  draft: ProjectRecord;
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
  patchDraft: PatchDraft;
}

function FormulaTooltip({ formula, title }: { formula: string; title: string }) {
  return (
    <span className="group relative inline-flex items-center align-middle">
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-black text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">؟</span>
      <span className="pointer-events-none absolute bottom-[calc(100%+0.7rem)] right-0 z-50 w-72 rounded-2xl border border-emerald-200 bg-white p-3 text-right text-[11px] font-bold leading-6 text-slate-700 opacity-0 shadow-2xl shadow-slate-950/15 transition duration-200 group-hover:opacity-100 dark:border-emerald-400/30 dark:bg-[#101c2d] dark:text-slate-200">
        <span className="mb-1 block text-xs font-black text-emerald-700 dark:text-emerald-300">فرمول محاسبه {title}</span>
        <span>{formula}</span>
        <span className="mt-2 block text-slate-500 dark:text-slate-400">این مقدار به‌صورت درصدی نمایش داده می‌شود و با تغییر جدول S-Curve به‌روزرسانی می‌شود.</span>
        <span className="absolute -bottom-2 right-5 h-4 w-4 rotate-45 border-b border-r border-emerald-200 bg-white dark:border-emerald-400/30 dark:bg-[#101c2d]" />
      </span>
    </span>
  );
}

function FormulaReadOnlyField({ label, value }: { label: string; value: string | number }) {
  const formula = PERFORMANCE_FORMULAS[label];

  return (
    <div className="relative rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</span>
        {formula ? <FormulaTooltip formula={formula} title={label} /> : null}
      </div>
      <div className="text-sm font-black text-slate-900 dark:text-slate-100">{value}</div>
    </div>
  );
}

export function ProjectGeneralForm({
  clientOptions,
  clientTypeMap,
  contractFinancialType,
  currencyType,
  draft,
  errors,
  isEditing,
  onCancel,
  onEdit,
  onSave,
  patchDraft,
  statusOptions,
}: GeneralFormProps) {
  const startDateValidation = isValidPersianDateInput(
    draft.dashboard.projectInfo[4][1],
  );
  const finishDateValidation = isValidPersianDateInput(
    draft.dashboard.projectInfo[3][1],
  );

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
    value,
  }: {
    children: ReactNode;
    label: string;
    value: string;
  }) {
    return isEditing ? children : <ReadOnlyField label={label} value={value} />;
  }

  return (
    <div className="grid gap-4">
      <FormGrid>
        <EditableField label="نام پروژه" value={draft.name}>
          <TextField
            error={isEditing ? errors.name : ""}
            label="نام پروژه"
            onChange={(value) =>
              patchDraft((next) => {
                next.name = value;
              })
            }
            value={draft.name}
          />
        </EditableField>
        <ReadOnlyField label="کد پروژه" value={draft.id} />
        <EditableField label="وضعیت پروژه" value={draft.status}>
          <SelectField
            error={isEditing ? errors.status : ""}
            label="وضعیت پروژه"
            onChange={(value) =>
              patchDraft((next) => {
                next.status = value;
                next.dashboard.projectStatus = value;
              })
            }
            options={statusOptions}
            value={draft.status}
          />
        </EditableField>
        <EditableField label="کارفرما" value={draft.client}>
          <SelectField
            label="کارفرما"
            onChange={updateClient}
            options={clientOptions}
            value={draft.client}
          />
        </EditableField>
        <ReadOnlyField label="نوع کارفرما" value={draft.clientType} />
        <ReadOnlyField label="مدیر پروژه" value={draft.manager} />
        <ReadOnlyField label="کد مرکز هزینه" value={draft.costCenterCode} />
        <ReadOnlyField
          label="نوع مالی قرارداد"
          value={contractFinancialType}
        />
        {(contractFinancialType === "ارزی" ||
          contractFinancialType === "ریالی، ارزی") && (
          <ReadOnlyField label="نوع ارز" value={currencyType} />
        )}
        <EditableField
          label="تاریخ شروع"
          value={draft.dashboard.projectInfo[4][1]}
        >
          <ValidatedPersianDateField
            error={isEditing ? errors.startDate || startDateValidation.error : ""}
            label="تاریخ شروع"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[4][1] = value;
              })
            }
            value={draft.dashboard.projectInfo[4][1]}
          />
        </EditableField>
        <EditableField
          label="تاریخ پایان برنامه‌ای"
          value={draft.dashboard.projectInfo[3][1]}
        >
          <ValidatedPersianDateField
            error={isEditing ? errors.finishDate || finishDateValidation.error : ""}
            label="تاریخ پایان برنامه‌ای"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[3][1] = value;
              })
            }
            value={draft.dashboard.projectInfo[3][1]}
          />
        </EditableField>
      </FormGrid>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
        {isEditing ? (
          <>
            <button
              className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
              onClick={onCancel}
              type="button"
            >
              لغو
            </button>
            <button
              className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950"
              disabled={
                Boolean(errors.name) ||
                Boolean(errors.status) ||
                !startDateValidation.isValid ||
                !finishDateValidation.isValid
              }
              onClick={onSave}
              type="button"
            >
              ذخیره اطلاعات
            </button>
          </>
        ) : (
          <button
            className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
            onClick={onEdit}
            type="button"
          >
            ویرایش اطلاعات
          </button>
        )}
      </div>
    </div>
  );
}

export function ProgressProjectForm({
  calculatedDraft,
  draft,
  patchDraft,
  validation,
}: ProjectFormProps & {
  calculatedDraft: ProjectRecord;
  validation: ReportingValidationResult["progress"];
}) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-3">
        {calculatedDraft.dashboard.kpis.map((kpi) => (
          <div
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]"
            key={kpi.title}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>{kpi.title}</span>
              {PERFORMANCE_FORMULAS[kpi.title] ? <FormulaTooltip formula={PERFORMANCE_FORMULAS[kpi.title]} title={kpi.title} /> : null}
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 dark:text-white">
              {kpi.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              خودکار از داده‌های واردشده محاسبه می‌شود.
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
          شاخص‌های پایین کارت پیشرفت
        </h3>
        <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-bold leading-6 text-slate-500 dark:bg-[#132136] dark:text-slate-400">
          این شاخص‌ها فقط خواندنی هستند و از آخرین عدد ثبت‌شده در جدول S-Curve محاسبه می‌شوند.
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <FormulaReadOnlyField
            label="پیشرفت کل"
            value={`${calculatedDraft.dashboard.progress.percent}٪`}
          />
          {calculatedDraft.dashboard.progress.stats.map((item, index) => (
            <FormulaReadOnlyField
              key={`${item.label}-${index}`}
              label={item.label}
              value={item.value}
            />
          ))}
        </div>
      </div>

      <SCurveEditor
        draft={draft}
        errors={validation.sCurveErrors}
        patchDraft={patchDraft}
      />
    </div>
  );
}

export function FinancialProjectForm({
  draft,
  patchDraft,
  validation,
}: ProjectFormProps & { validation: ReportingValidationResult["financial"] }) {
  const currencyType = draft.currencyType ?? "";
  const budgetCurrencyLabel =
    draft.contractFinancialType === "ارزی" ||
    draft.contractFinancialType === "ریالی، ارزی"
      ? `بودجه ارزی${currencyType ? ` (${currencyType})` : ""}`
      : "بودجه ارزی";

  return (
    <div className="grid gap-5">
      <NumericPairEditor
        getError={(index) => validation.pairErrors[`budgetRows.${index}`]}
        getLabel={(label, index) => (index === 1 ? budgetCurrencyLabel : label)}
        getUnit={(label, index) => {
          if (index === 0) return "ریال";
          if (index === 1) return currencyType;
          if (index === 2) return "ریال";
          return "";
        }}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.budgetRows = rows;
          })
        }
        rows={draft.dashboard.budgetRows}
        title="اطلاعات بودجه"
      />
      <NumericPairEditor
        getError={(index) => validation.pairErrors[`definedCosts.${index}`]}
        getUnit={(label, index) => (index === 0 ? "" : "ریال")}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.definedCosts = rows;
          })
        }
        rows={draft.dashboard.definedCosts}
        title="بودجه تعریف شده"
      />
      <NumericPairEditor
        getError={(index) => validation.pairErrors[`actualCosts.${index}`]}
        getUnit={(label, index) => (index === 0 ? "" : "ریال")}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.actualCosts = rows;
          })
        }
        rows={draft.dashboard.actualCosts}
        title="هزینه انجام شده"
      />
      <NumericPairEditor
        getError={(index) => validation.pairErrors[`costRows.${index}`]}
        getUnit={() => "ریال"}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.costRows = rows;
          })
        }
        rows={draft.dashboard.costRows}
        title="هزینه‌ها و صورت وضعیت‌ها"
      />
      <NumericPairEditor
        getError={(index) => validation.pairErrors[`contractRows.${index}`]}
        getUnit={() => "ریال"}
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.contractRows = rows;
          })
        }
        rows={draft.dashboard.contractRows}
        title="اطلاعات قرارداد"
      />
      <div
        className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
        data-report-title
        data-reportable-card="true"
      >
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
          مقادیر محاسباتی بودجه و نمودارها
        </h3>
        <FormGrid>
          <NumberField
            label="معادل ریالی کل بودجه"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.budgetEquivalent[1] = value
                  ? `${formatNumericText(value)} ریال`
                  : "";
              })
            }
            unit="ریال"
            value={draft.dashboard.budgetEquivalent[1]}
          />
          <NumberField
            label="باقی‌مانده بودجه"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.budgetRemaining[1] = value
                  ? `${formatNumericText(value)} ریال`
                  : "";
              })
            }
            unit="ریال"
            value={draft.dashboard.budgetRemaining[1]}
          />
          <NumberField
            error={validation.fieldErrors.costSpent}
            label="مقدار هزینه شده در نمودار هزینه/بودجه"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.costToBudgetChart.data[0] = parseNumber(value);
              })
            }
            value={draft.dashboard.costToBudgetChart.data[0]}
          />
          <NumberField
            error={validation.fieldErrors.costRemaining}
            label="مقدار باقی‌مانده در نمودار هزینه/بودجه"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.costToBudgetChart.data[1] = parseNumber(value);
              })
            }
            value={draft.dashboard.costToBudgetChart.data[1]}
          />
          <NumberField
            error={validation.fieldErrors.budgetUsage}
            label="درصد بودجه مصرف شده"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.budgetUsageChart.data[0] = parseNumber(value);
                next.dashboard.budgetUsageChart.data[1] = Math.max(
                  0,
                  100 - parseNumber(value),
                );
              })
            }
            value={draft.dashboard.budgetUsageChart.data[0]}
          />
        </FormGrid>
      </div>
    </div>
  );
}

function SCurveEditor({
  draft,
  errors,
  patchDraft,
}: ProjectFormProps & {
  errors: Record<string, string>;
}) {
  const labels = draft.dashboard.sCurveChart.labels;

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        نمودار S-Curve
      </h3>
      <div className="grid gap-3">
        {draft.dashboard.sCurveChart.datasets.map((dataset, datasetIndex) => (
          <div
            className="rounded-lg bg-slate-50 p-3 dark:bg-[#132136]"
            key={dataset.label}
          >
            <div className="mb-2">
              <div className="text-xs font-black text-slate-600 dark:text-slate-300">
                {dataset.label}
              </div>
              <div className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                مقادیر این بخش باید به صورت درصد تجمعی بین 0 تا 100 وارد شوند.
              </div>
            </div>
            <div className="grid min-w-0 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {labels.map((month, monthIndex) => (
                <NumberField
                  error={errors[`${datasetIndex}-${monthIndex}`]}
                  key={month}
                  label={month}
                  onChange={(value) =>
                    patchDraft((next) => {
                      next.dashboard.sCurveChart.datasets[datasetIndex].data[
                        monthIndex
                      ] = value === "" ? null : parseNumber(value);
                    })
                  }
                  value={dataset.data[monthIndex] ?? ""}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatNumericText(value: string) {
  return parseNumber(value).toLocaleString("en-US");
}

function PairEditor({
  getError,
  onChange,
  rows,
  title,
}: {
  getError?: (index: number) => string | undefined;
  onChange: (rows: PairRow[]) => void;
  rows: PairRow[];
  title: string;
}) {
  function updateValue(index: number, value: string) {
    onChange(
      rows.map((row, rowIndex) => (rowIndex === index ? [row[0], value] : row)),
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(([label, value], index) => (
          <TextField
            error={getError?.(index)}
            key={`${label}-${index}`}
            label={label}
            onChange={(nextValue) => updateValue(index, nextValue)}
            value={value}
          />
        ))}
      </div>
    </div>
  );
}

function NumericPairEditor({
  getError,
  getLabel,
  getUnit,
  onChange,
  rows,
  title,
}: {
  getError?: (index: number) => string | undefined;
  getLabel?: (label: string, index: number) => string;
  getUnit?: (label: string, index: number) => string;
  onChange: (rows: PairRow[]) => void;
  rows: PairRow[];
  title: string;
}) {
  function updateValue(index: number, value: string) {
    const [label] = rows[index];
    const unit = getUnit ? getUnit(label, index) : "";
    const formattedValue = value ? formatNumericText(value) : "";
    const nextStoredValue =
      formattedValue && unit ? `${formattedValue} ${unit}` : formattedValue;

    onChange(
      rows.map((row, rowIndex) =>
        rowIndex === index ? [row[0], nextStoredValue] : row,
      ),
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(([label, value], index) => (
          <NumberField
            error={getError?.(index)}
            key={`${label}-${index}`}
            label={getLabel ? getLabel(label, index) : label}
            onChange={(nextValue) => updateValue(index, nextValue)}
            unit={getUnit ? getUnit(label, index) : ""}
            value={value}
          />
        ))}
      </div>
    </div>
  );
}
