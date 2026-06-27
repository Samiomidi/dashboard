import { type ReactNode, useState } from "react";
import { NumberField } from "../../components/forms/Fields";
import { FormulaTooltip } from "../../components/ui/FormulaTooltip";
import type { ReportingValidationResult } from "../../services/formValidation";
import { FINANCIAL_KPI_TITLE, FINANCIAL_REALIZATION_FORMULA, FINANCIAL_REALIZATION_SOURCE, plannedFinancialAmountToDate, receivedAmount } from "../../services/financialRealizationService";
import { COST_TO_BUDGET_FORMULA, COST_TO_BUDGET_SOURCE, COST_TO_BUDGET_TITLE, isRialOnlyProject, projectBudget } from "../../services/dashboardDataService";
import type { PairRow, ProjectRecord } from "../../types/dashboard";
import { formatGroupedInputNumber, parseNumber } from "../../utils/common";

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

function formatRialText(value: number) {
  return `${value.toLocaleString("en-US")} ریال`;
}

function formatOperand(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

function applyPaymentRemaining(rows: PairRow[]) {
  const nextRows = rows.map((row) => [...row] as PairRow);
  if (nextRows[5]) {
    nextRows[5][1] = formatRialText(parseNumber(nextRows[2]?.[1]) - parseNumber(nextRows[3]?.[1]));
  }
  return nextRows;
}

function applyReceivedAmount(costRows: PairRow[], contractRows: PairRow[]) {
  const nextRows = contractRows.map((row) => [...row] as PairRow);
  nextRows[2][1] = formatRialText(parseNumber(costRows[3]?.[1]) + parseNumber(costRows[4]?.[1]));
  return applyContractRemaining(nextRows);
}

function applyContractRemaining(rows: PairRow[]) {
  const nextRows = rows.map((row) => [...row] as PairRow);
  if (nextRows[3]) {
    nextRows[3][1] = formatRialText(parseNumber(nextRows[0]?.[1]) - parseNumber(nextRows[2]?.[1]));
  }
  return nextRows;
}

type CalculatorOperator = "+" | "-" | "*" | "/";
type CalculatorOption = { key: string; label: string; value: string };

function calculateFinancialValue(left: number, operator: CalculatorOperator, right: number) {
  if (operator === "+") return { result: left + right };
  if (operator === "-") return { result: left - right };
  if (operator === "*") return { result: left * right };
  if (right === 0) return { error: "تقسیم بر صفر امکان‌پذیر نیست" };
  return { result: left / right };
}

function FinancialCalculator({ options }: { options: CalculatorOption[] }) {
  const [leftKey, setLeftKey] = useState(() => options[1]?.key ?? options[0]?.key ?? "");
  const [operator, setOperator] = useState<CalculatorOperator>("-");
  const [rightKey, setRightKey] = useState(() => options[2]?.key ?? options[0]?.key ?? "");
  const left = options.find((option) => option.key === leftKey) ?? options[0];
  const right = options.find((option) => option.key === rightKey) ?? options[0];
  const output = calculateFinancialValue(parseNumber(left?.value), operator, parseNumber(right?.value));

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">ماشین‌حساب مالی</h3>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_1fr]">
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" onChange={(event) => setLeftKey(event.target.value)} value={left?.key ?? ""}>
          {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" onChange={(event) => setOperator(event.target.value as CalculatorOperator)} value={operator}>
          {(["+", "-", "*", "/"] as CalculatorOperator[]).map((nextOperator) => <option key={nextOperator} value={nextOperator}>{nextOperator}</option>)}
        </select>
        <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" onChange={(event) => setRightKey(event.target.value)} value={right?.key ?? ""}>
          {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-black text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100" dir="ltr">
          {output.error ?? formatRialText(output.result ?? 0)}
        </div>
      </div>
    </div>
  );
}

function ComputedFinancialMetric({ detail, formula, source, title, value }: { detail?: string; formula: string; source: string; title: string; value: number }) {
  return (
    <div className="relative flex min-h-32 min-w-0 flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs font-bold text-slate-500 dark:text-slate-400">{title}</span>
        <FormulaTooltip formula={formula} source={source} title={title} tone="emerald" />
      </div>
      <div className="flex flex-wrap items-baseline gap-2 text-xl font-black text-slate-900 dark:text-slate-100" dir="ltr">
        <span>{Math.round(value)}%</span>
        {detail ? <span className="text-xs font-bold text-slate-500 dark:text-slate-400">({detail})</span> : null}
      </div>
      <div className="text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400">محاسباتی و فقط‌خواندنی</div>
    </div>
  );
}

function NumericPairEditor({ getError, getFormula, getLabel, getReadOnly, getUnit, onChange, renderAddon, rows, title }: { getError?: (index: number) => string | undefined; getFormula?: (index: number) => string | undefined; getLabel?: (label: string, index: number) => string; getReadOnly?: (index: number) => boolean; getUnit?: (label: string, index: number) => string; onChange: (rows: PairRow[]) => void; renderAddon?: (index: number) => ReactNode; rows: PairRow[]; title: string }) {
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
        {rows.map(([label, value], index) => {
          const displayLabel = getLabel ? getLabel(label, index) : label;
          const formula = getFormula?.(index);
          const addon = renderAddon?.(index);
          if (getReadOnly?.(index)) {
            return (
              <div className="space-y-2" key={`${label}-${index}`}>
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>{displayLabel}</span>
                  {formula ? <FormulaTooltip formula={formula} source={title} title={displayLabel} tone="emerald" /> : null}
                </div>
                <div className="flex flex-wrap items-baseline gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200" dir="ltr">
                  <span>{value || "0"}</span>
                  {addon}
                </div>
              </div>
            );
          }
          if (addon) {
            const unit = getUnit ? getUnit(label, index) : "";
            const error = getError?.(index);
            return (
              <div className="grid min-w-0 flex-1 gap-1 text-right" key={`${label}-${index}`}>
                <div className="flex min-h-4 items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{displayLabel}</span>
                  {addon}
                </div>
                {error ? <span className="text-xs font-bold text-rose-500">{error}</span> : null}
                <div className="relative">
                  <input
                    className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${
                      unit ? "pl-16" : ""
                    } ${
                      error
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500"
                        : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"
                    }`}
                    inputMode="numeric"
                    onChange={(event) => {
                      const rawValue = String(event.target.value ?? "")
                        .replace(/[^\d\u06F0-\u06F9\u0660-\u0669]/g, "");
                      const parsed = parseNumber(rawValue);
                      updateValue(index, rawValue ? String(parsed) : "");
                    }}
                    value={formatGroupedInputNumber(value)}
                  />
                  {unit ? (
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-bold text-slate-500 dark:text-slate-400">
                      {unit}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          }
          return (
            <NumberField
              error={getError?.(index)}
              key={`${label}-${index}`}
              label={displayLabel}
              onChange={(nextValue) => updateValue(index, nextValue)}
              unit={getUnit ? getUnit(label, index) : ""}
              value={value}
            />
          );
        })}
      </div>
    </div>
  );
}

export function FinancialProjectForm({ calculatedDraft, draft, patchDraft, validation }: FinancialProjectFormProps) {
  const financialRealizationValue = calculatedDraft.dashboard.budgetUsageChart.data[0] ?? 0;
  const costToBudgetValue = calculatedDraft.dashboard.costToBudgetChart.data[0] ?? 0;
  const actualCost = parseNumber(calculatedDraft.dashboard.costRows?.[0]?.[1]);
  const budget = projectBudget(calculatedDraft);
  const received = receivedAmount(calculatedDraft);
  const plannedFinancial = plannedFinancialAmountToDate(calculatedDraft);
  const paidStatementsValue = draft.dashboard.costRows?.[3]?.[1] ?? "";
  const advancePaymentValue = draft.dashboard.costRows?.[4]?.[1] ?? "";
  const receivedValue = draft.dashboard.contractRows?.[2]?.[1] ?? "";
  const [syncReceivedWithPaid, setSyncReceivedWithPaid] = useState(() => parseNumber(advancePaymentValue) === 0 && parseNumber(receivedValue) === parseNumber(paidStatementsValue));
  const paymentRemainingOperandText = `${formatOperand(parseNumber(draft.dashboard.costRows?.[2]?.[1]))} − ${formatOperand(parseNumber(draft.dashboard.costRows?.[3]?.[1]))}`;
  const contractRemainingOperandText = `${formatOperand(parseNumber(draft.dashboard.contractRows?.[0]?.[1]))} − ${formatOperand(parseNumber(draft.dashboard.contractRows?.[2]?.[1]))}`;
  const financialCalculatorOptions = [
    ...draft.dashboard.costRows.map(([label, value], index) => ({ key: `costRows.${index}`, label, value })),
    ...draft.dashboard.contractRows.map(([label, value], index) => ({ key: `contractRows.${index}`, label, value })),
  ].filter((option) => option.label);

  return (
    <div className="grid gap-5">
      <FinancialCalculator options={financialCalculatorOptions} />
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-400/25 dark:bg-emerald-500/5" data-report-title data-reportable-card="true">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">شاخص‌های مالی محاسباتی</h3>
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <ComputedFinancialMetric detail={`${formatOperand(actualCost)} / ${formatOperand(budget)}`} formula={COST_TO_BUDGET_FORMULA} source={COST_TO_BUDGET_SOURCE} title={COST_TO_BUDGET_TITLE} value={costToBudgetValue} />
          <ComputedFinancialMetric detail={`${formatOperand(received)} / ${formatOperand(plannedFinancial)}`} formula={FINANCIAL_REALIZATION_FORMULA} source={FINANCIAL_REALIZATION_SOURCE} title={FINANCIAL_KPI_TITLE} value={financialRealizationValue} />
        </div>
      </div>
      <NumericPairEditor getError={(index) => validation.pairErrors[`costRows.${index + 1}`]} getFormula={(index) => index === 4 ? "مانده پرداخت = صورت وضعیت‌های تایید شده - صورت وضعیت‌های پرداخت شده" : undefined} getReadOnly={(index) => index === 4 || (index === 3 && syncReceivedWithPaid)} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { const costRows = applyPaymentRemaining([next.dashboard.costRows[0], ...rows]); if (syncReceivedWithPaid) costRows[4][1] = "0 ریال"; next.dashboard.costRows = costRows; next.dashboard.contractRows = applyReceivedAmount(costRows, next.dashboard.contractRows); })} renderAddon={(index) => index === 4 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({paymentRemainingOperandText})</div> : null} rows={draft.dashboard.costRows.slice(1)} title="صورت وضعیت‌ها" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`contractRows.${index}`]} getFormula={(index) => index === 2 ? syncReceivedWithPaid ? "مبلغ کل دریافتی تا کنون = صورت وضعیت‌های پرداخت شده" : "مبلغ کل دریافتی تا کنون = صورت وضعیت‌های پرداخت شده + پیش دریافت" : index === 3 ? "مبلغ باقی‌مانده قرارداد = مبلغ کل قرارداد/متمم/الحاقیه‌ها - مبلغ کل دریافتی تا کنون" : undefined} getReadOnly={(index) => index === 2 || index === 3} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.contractRows = applyReceivedAmount(next.dashboard.costRows, rows); })} renderAddon={(index) => index === 2 ? (
        <label className="flex h-4 items-center gap-2 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300" dir="rtl">
          <input checked={syncReceivedWithPaid} className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" onChange={(event) => { setSyncReceivedWithPaid(event.target.checked); patchDraft((next) => { if (event.target.checked) next.dashboard.costRows[4][1] = "0 ریال"; next.dashboard.contractRows = applyReceivedAmount(next.dashboard.costRows, next.dashboard.contractRows); }); }} type="checkbox" />
          برابر با صورت وضعیت‌های پرداخت شده
        </label>
      ) : index === 3 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({contractRemainingOperandText})</div> : null} rows={draft.dashboard.contractRows} title="اطلاعات قرارداد" />
    </div>
  );
}

export function BudgetingProjectForm({ draft, patchDraft, validation }: BudgetingProjectFormProps) {
  const currencyType = draft.currencyType ?? "";
  const isRialOnly = isRialOnlyProject(draft);
  const budgetCurrencyLabel = draft.contractFinancialType === "ارزی" || draft.contractFinancialType === "ریالی، ارزی" ? `بودجه ارزی${currencyType ? ` (${currencyType})` : ""}` : "بودجه ارزی";
  const budgetTotal = projectBudget(draft);
  const actualCostTotal = parseNumber(draft.dashboard.costRows[0]?.[1]);
  const budgetRemaining = budgetTotal - actualCostTotal;
  const budgetOperandText = isRialOnly
    ? formatOperand(parseNumber(draft.dashboard.budgetRows[0]?.[1]))
    : `${formatOperand(parseNumber(draft.dashboard.budgetRows[0]?.[1]))} + (${formatOperand(parseNumber(draft.dashboard.budgetRows[1]?.[1]))} * ${formatOperand(parseNumber(draft.dashboard.budgetRows[2]?.[1]))})`;
  const budgetRemainingOperandText = `${formatOperand(budgetTotal)} − ${formatOperand(actualCostTotal)}`;
  const visibleBudgetRows = isRialOnly ? draft.dashboard.budgetRows.slice(0, 1) : draft.dashboard.budgetRows;
  const budgetInfoRows: PairRow[] = [
    [draft.dashboard.budgetEquivalent[0], formatRialText(budgetTotal)],
    ...visibleBudgetRows,
    [draft.dashboard.budgetRemaining[0], formatRialText(budgetRemaining)],
  ];
  const budgetConsumedRows = [
    ...draft.dashboard.actualCosts,
    draft.dashboard.costRows[0] ?? ["هزینه انجام شده کل", ""],
  ];
  const budgetingCalculatorOptions = [
    { key: "budgetEquivalent", label: draft.dashboard.budgetEquivalent[0], value: formatRialText(budgetTotal) },
    { key: "budgetRemaining", label: draft.dashboard.budgetRemaining[0], value: formatRialText(budgetRemaining) },
    ...visibleBudgetRows.map(([label, value], index) => ({ key: `budgetRows.${index}`, label: index === 1 ? budgetCurrencyLabel : label, value })),
    ...draft.dashboard.definedCosts.map(([label, value], index) => ({ key: `definedCosts.${index}`, label, value })),
    ...budgetConsumedRows.map(([label, value], index) => ({ key: `budgetConsumed.${index}`, label, value })),
  ].filter((option) => option.label);

  return (
    <div className="grid gap-5">
      <FinancialCalculator options={budgetingCalculatorOptions} />
      <NumericPairEditor getError={(index) => index > 0 && index <= visibleBudgetRows.length ? validation.pairErrors[`budgetRows.${index - 1}`] : undefined} getFormula={(index) => index === 0 ? (isRialOnly ? "معادل ریالی کل بودجه = بودجه ریالی" : "معادل ریالی کل بودجه = بودجه ریالی + (بودجه ارزی × نرخ تبدیل)") : index === visibleBudgetRows.length + 1 ? "باقی‌مانده بودجه = معادل ریالی کل بودجه - هزینه انجام شده کل" : undefined} getLabel={(label, index) => (index === 2 && !isRialOnly ? budgetCurrencyLabel : label)} getReadOnly={(index) => index === 0 || index === visibleBudgetRows.length + 1} getUnit={(label, index) => { if (index === 0 || index === visibleBudgetRows.length + 1) return ""; if (index === 2 && !isRialOnly) return currencyType; return "ریال"; }} onChange={(rows) => patchDraft((next) => { const nextBudgetRows = [...next.dashboard.budgetRows]; rows.slice(1, 1 + visibleBudgetRows.length).forEach((row, index) => { nextBudgetRows[index] = row; }); next.dashboard.budgetRows = nextBudgetRows; if (isRialOnlyProject(next)) { if (next.dashboard.budgetRows[1]) next.dashboard.budgetRows[1][1] = "0"; if (next.dashboard.budgetRows[2]) next.dashboard.budgetRows[2][1] = "0"; } const nextBudgetTotal = projectBudget(next); next.dashboard.budgetEquivalent[1] = formatRialText(nextBudgetTotal); next.dashboard.budgetRemaining[1] = formatRialText(nextBudgetTotal - parseNumber(next.dashboard.costRows[0]?.[1])); })} renderAddon={(index) => index === 0 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({budgetOperandText})</div> : index === visibleBudgetRows.length + 1 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({budgetRemainingOperandText})</div> : null} rows={budgetInfoRows} title="اطلاعات بودجه" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`definedCosts.${index}`]} getUnit={(label, index) => (index === 0 ? "" : "ریال")} onChange={(rows) => patchDraft((next) => { next.dashboard.definedCosts = rows; })} rows={draft.dashboard.definedCosts} title="بودجه تعریف شده" />
      <NumericPairEditor getError={(index) => index < draft.dashboard.actualCosts.length ? validation.pairErrors[`actualCosts.${index}`] : validation.pairErrors["costRows.0"]} getUnit={(label, index) => (index === 0 ? "" : "ریال")} onChange={(rows) => patchDraft((next) => { next.dashboard.actualCosts = rows.slice(0, draft.dashboard.actualCosts.length); next.dashboard.costRows = [rows[draft.dashboard.actualCosts.length], ...next.dashboard.costRows.slice(1)]; })} rows={budgetConsumedRows} title="بودجه مصرف شده" />
    </div>
  );
}
