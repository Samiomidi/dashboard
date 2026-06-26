import { FormGrid, NumberField } from "../../components/forms/Fields";
import { FormulaTooltip } from "../../components/ui/FormulaTooltip";
import type { ReportingValidationResult } from "../../services/formValidation";
import { FINANCIAL_KPI_TITLE, FINANCIAL_REALIZATION_FORMULA, FINANCIAL_REALIZATION_SOURCE } from "../../services/financialRealizationService";
import { COST_TO_BUDGET_FORMULA, COST_TO_BUDGET_SOURCE, COST_TO_BUDGET_TITLE } from "../../services/dashboardDataService";
import type { PairRow, ProjectRecord } from "../../types/dashboard";
import { parseNumber } from "../../utils/common";

type PatchDraft = (updater: (project: ProjectRecord) => void) => void;

interface FinancialProjectFormProps {
  calculatedDraft: ProjectRecord;
  draft: ProjectRecord;
  patchDraft: PatchDraft;
  validation: ReportingValidationResult["financial"];
}

interface BudgetingProjectFormProps {
  draft: ProjectRecord;
  patchDraft: PatchDraft;
  validation: ReportingValidationResult["financial"];
}

function formatNumericText(value: string) {
  return parseNumber(value).toLocaleString("en-US");
}

function ComputedFinancialMetric({ formula, source, title, value }: { formula: string; source: string; title: string; value: number }) {
  return (
    <div className="relative flex min-h-32 min-w-0 flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs font-bold text-slate-500 dark:text-slate-400">{title}</span>
        <FormulaTooltip formula={formula} source={source} title={title} tone="emerald" />
      </div>
      <div className="text-xl font-black text-slate-900 dark:text-slate-100" dir="ltr">{Math.round(value)}%</div>
      <div className="text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400">محاسباتی و فقط‌خواندنی</div>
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
  const financialRealizationValue = calculatedDraft.dashboard.budgetUsageChart.data[0] ?? 0;
  const costToBudgetValue = calculatedDraft.dashboard.costToBudgetChart.data[0] ?? 0;

  return (
    <div className="grid gap-5">
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-400/25 dark:bg-emerald-500/5" data-report-title data-reportable-card="true">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">شاخص‌های مالی محاسباتی</h3>
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <ComputedFinancialMetric formula={COST_TO_BUDGET_FORMULA} source={COST_TO_BUDGET_SOURCE} title={COST_TO_BUDGET_TITLE} value={costToBudgetValue} />
          <ComputedFinancialMetric formula={FINANCIAL_REALIZATION_FORMULA} source={FINANCIAL_REALIZATION_SOURCE} title={FINANCIAL_KPI_TITLE} value={financialRealizationValue} />
        </div>
      </div>
      <NumericPairEditor getError={(index) => validation.pairErrors[`costRows.${index + 1}`]} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.costRows = [next.dashboard.costRows[0], ...rows]; })} rows={draft.dashboard.costRows.slice(1)} title="صورت وضعیت‌ها" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`contractRows.${index}`]} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.contractRows = rows; })} rows={draft.dashboard.contractRows} title="اطلاعات قرارداد" />
      <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" data-report-title data-reportable-card="true">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">مقادیر محاسباتی بودجه و نمودارها</h3>
        <FormGrid>
          <NumberField label="معادل ریالی کل بودجه" onChange={(value) => patchDraft((next) => { next.dashboard.budgetEquivalent[1] = value ? `${formatNumericText(value)} ریال` : ""; })} unit="ریال" value={draft.dashboard.budgetEquivalent[1]} />
          <NumberField label="باقی‌مانده بودجه" onChange={(value) => patchDraft((next) => { next.dashboard.budgetRemaining[1] = value ? `${formatNumericText(value)} ریال` : ""; })} unit="ریال" value={draft.dashboard.budgetRemaining[1]} />
        </FormGrid>
      </div>
    </div>
  );
}

export function BudgetingProjectForm({ draft, patchDraft, validation }: BudgetingProjectFormProps) {
  const currencyType = draft.currencyType ?? "";
  const budgetCurrencyLabel = draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی" ? `بودجه ارزی${currencyType ? ` (${currencyType})` : ""}` : "بودجه ارزی";
  const budgetConsumedRows = [
    ...draft.dashboard.actualCosts,
    draft.dashboard.costRows[0] ?? ["هزینه انجام شده کل", ""],
  ];

  return (
    <div className="grid gap-5">
      <NumericPairEditor getError={(index) => validation.pairErrors[`budgetRows.${index}`]} getLabel={(label, index) => (index === 1 ? budgetCurrencyLabel : label)} getUnit={(label, index) => { if (index === 0) return "ریال"; if (index === 1) return currencyType; if (index === 2) return "ریال"; return ""; }} onChange={(rows) => patchDraft((next) => { next.dashboard.budgetRows = rows; })} rows={draft.dashboard.budgetRows} title="اطلاعات بودجه" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`definedCosts.${index}`]} getUnit={(label, index) => (index === 0 ? "" : "ریال")} onChange={(rows) => patchDraft((next) => { next.dashboard.definedCosts = rows; })} rows={draft.dashboard.definedCosts} title="بودجه تعریف شده" />
      <NumericPairEditor getError={(index) => index < draft.dashboard.actualCosts.length ? validation.pairErrors[`actualCosts.${index}`] : validation.pairErrors["costRows.0"]} getUnit={(label, index) => (index === 0 ? "" : "ریال")} onChange={(rows) => patchDraft((next) => { next.dashboard.actualCosts = rows.slice(0, draft.dashboard.actualCosts.length); next.dashboard.costRows = [rows[draft.dashboard.actualCosts.length], ...next.dashboard.costRows.slice(1)]; })} rows={budgetConsumedRows} title="بودجه مصرف شده" />
    </div>
  );
}
