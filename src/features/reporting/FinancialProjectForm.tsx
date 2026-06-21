import { FormGrid, NumberField } from "../../components/forms/Fields";
import { FormulaTooltip } from "../../components/ui/FormulaTooltip";
import type { ReportingValidationResult } from "../../services/formValidation";
import { FINANCIAL_KPI_TITLE, FINANCIAL_REALIZATION_FORMULA, FINANCIAL_REALIZATION_SOURCE } from "../../services/financialRealizationService";
import type { PairRow, ProjectRecord } from "../../types/dashboard";
import { parseNumber } from "../../utils/common";

type PatchDraft = (updater: (project: ProjectRecord) => void) => void;

interface FinancialProjectFormProps {
  calculatedDraft: ProjectRecord;
  draft: ProjectRecord;
  patchDraft: PatchDraft;
  validation: ReportingValidationResult["financial"];
}

function formatNumericText(value: string) {
  return parseNumber(value).toLocaleString("en-US");
}

function FinancialRealizationReadOnly({ value }: { value: number }) {
  return (
    <div className="relative min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs font-bold text-slate-500 dark:text-slate-400">{FINANCIAL_KPI_TITLE}</span>
        <FormulaTooltip formula={FINANCIAL_REALIZATION_FORMULA} source={FINANCIAL_REALIZATION_SOURCE} title={FINANCIAL_KPI_TITLE} tone="emerald" />
      </div>
      <div className="text-sm font-black text-slate-900 dark:text-slate-100">{Math.round(value)}٪</div>
      <div className="mt-1 text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400">
        این مقدار از تقسیم مبلغ دریافتی تا کنون بر برنامه مالی تا کنون محاسبه می‌شود.
      </div>
    </div>
  );
}

function NumericPairEditor({ getError, getLabel, getUnit, onChange, rows, title }: { getError?: (index: number) => string | undefined; getLabel?: (label: string, index: number) => string; getUnit?: (label: string, index: number) => string; onChange: (rows: PairRow[]) => void; rows: PairRow[]; title: string }) {
  function updateValue(index: number, value: string) {
    const [label] = rows[index];
    const unit = getUnit ? getUnit(label, index) : "";
    const formattedValue = value ? formatNumericText(value) : "";
    const nextStoredValue = formattedValue && unit ? `${formattedValue} ${unit}` : formattedValue;
    onChange(rows.map((row, rowIndex) => rowIndex === index ? [row[0], nextStoredValue] : row));
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">{title}</h3>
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

export function FinancialProjectForm({ calculatedDraft, draft, patchDraft, validation }: FinancialProjectFormProps) {
  const currencyType = draft.currencyType ?? "";
  const budgetCurrencyLabel = draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی" ? `بودجه ارزی${currencyType ? ` (${currencyType})` : ""}` : "بودجه ارزی";
  const financialRealizationValue = calculatedDraft.dashboard.budgetUsageChart.data[0] ?? 0;

  return (
    <div className="grid gap-5">
      <NumericPairEditor getError={(index) => validation.pairErrors[`budgetRows.${index}`]} getLabel={(label, index) => (index === 1 ? budgetCurrencyLabel : label)} getUnit={(label, index) => { if (index === 0) return "ریال"; if (index === 1) return currencyType; if (index === 2) return "ریال"; return ""; }} onChange={(rows) => patchDraft((next) => { next.dashboard.budgetRows = rows; })} rows={draft.dashboard.budgetRows} title="اطلاعات بودجه" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`definedCosts.${index}`]} getUnit={(label, index) => (index === 0 ? "" : "ریال")} onChange={(rows) => patchDraft((next) => { next.dashboard.definedCosts = rows; })} rows={draft.dashboard.definedCosts} title="بودجه تعریف شده" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`actualCosts.${index}`]} getUnit={(label, index) => (index === 0 ? "" : "ریال")} onChange={(rows) => patchDraft((next) => { next.dashboard.actualCosts = rows; })} rows={draft.dashboard.actualCosts} title="هزینه انجام شده" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`costRows.${index}`]} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.costRows = rows; })} rows={draft.dashboard.costRows} title="هزینه‌ها و صورت وضعیت‌ها" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`contractRows.${index}`]} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.contractRows = rows; })} rows={draft.dashboard.contractRows} title="اطلاعات قرارداد" />
      <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" data-report-title data-reportable-card="true">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">مقادیر محاسباتی بودجه و نمودارها</h3>
        <FormGrid>
          <NumberField label="معادل ریالی کل بودجه" onChange={(value) => patchDraft((next) => { next.dashboard.budgetEquivalent[1] = value ? `${formatNumericText(value)} ریال` : ""; })} unit="ریال" value={draft.dashboard.budgetEquivalent[1]} />
          <NumberField label="باقی‌مانده بودجه" onChange={(value) => patchDraft((next) => { next.dashboard.budgetRemaining[1] = value ? `${formatNumericText(value)} ریال` : ""; })} unit="ریال" value={draft.dashboard.budgetRemaining[1]} />
          <NumberField error={validation.fieldErrors.costSpent} label="مقدار هزینه شده در نمودار هزینه/بودجه" onChange={(value) => patchDraft((next) => { next.dashboard.costToBudgetChart.data[0] = parseNumber(value); })} value={draft.dashboard.costToBudgetChart.data[0]} />
          <NumberField error={validation.fieldErrors.costRemaining} label="مقدار باقی‌مانده در نمودار هزینه/بودجه" onChange={(value) => patchDraft((next) => { next.dashboard.costToBudgetChart.data[1] = parseNumber(value); })} value={draft.dashboard.costToBudgetChart.data[1]} />
          <FinancialRealizationReadOnly value={financialRealizationValue} />
        </FormGrid>
      </div>
    </div>
  );
}
