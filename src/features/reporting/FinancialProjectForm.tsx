import { useState, type ReactNode } from "react";
import { NumberField } from "../../components/forms/Fields";
import { FormulaTooltip } from "../../components/ui/FormulaTooltip";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { closeModalAnimated } from "../../utils/modalAnimation";
import type { ReportingValidationResult } from "../../services/formValidation";
import { FINANCIAL_KPI_TITLE, FINANCIAL_REALIZATION_FORMULA, FINANCIAL_REALIZATION_SOURCE, plannedFinancialAmountToDate, receivedAmount } from "../../services/financialRealizationService";
import { COST_TO_BUDGET_FORMULA, COST_TO_BUDGET_SOURCE, COST_TO_BUDGET_TITLE, isRialOnlyProject, projectBudget } from "../../services/dashboardDataService";
import { PROJECT_BUDGET_YEARS, type AnnualBudgetRow, type ConstructionContractorBudget, type EngineeringBudgetRow, type MonthlyBudgetDetail, type OtherBudgetCost, type PairRow, type ProjectBudgetBreakdown, type ProjectRecord } from "../../types/dashboard";
import { formatGroupedInputNumber, parseNumber } from "../../utils/common";

type PatchDraft = (updater: (project: ProjectRecord) => void) => void;
type RequestDelete = (description: string, onConfirm: () => void) => void;

interface FinancialProjectFormProps {
  calculatorState: CalculatorState | null;
  calculatedDraft: ProjectRecord;
  draft: ProjectRecord;
  finalizedProject: ProjectRecord;
  onCalculatorStateChange: (state: CalculatorState) => void;
  patchDraft: PatchDraft;
  validation: ReportingValidationResult["financial"];
}

interface BudgetingProjectFormProps {
  calculatorState: CalculatorState | null;
  draft: ProjectRecord;
  finalizedProject: ProjectRecord;
  engineeringHourlyRates: Record<string, string>;
  onCalculatorStateChange: (state: CalculatorState) => void;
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

const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

function emptyBreakdown(): ProjectBudgetBreakdown {
  return { constructionContractors: [], engineering: [], managementConsulting: [], otherCosts: [], procurement: [], years: [] };
}

function breakdownYears(breakdown: ProjectBudgetBreakdown) {
  return [...new Set([
    ...(breakdown.years ?? []),
    ...breakdown.engineering.map((row) => row.year),
    ...breakdown.managementConsulting.map((row) => row.year),
    ...breakdown.procurement.map((row) => row.year),
    ...breakdown.constructionContractors.flatMap((contractor) => contractor.years.map((row) => row.year)),
    ...breakdown.otherCosts.map((row) => row.year),
  ].filter(Boolean))].sort((first, second) => Number(second) - Number(first));
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createAnnualBudgetRow(year: string): AnnualBudgetRow {
  return { annualAmount: "", id: createId(), monthlyAmounts: Array(12).fill(""), monthlyDetails: Array.from({ length: 12 }, () => []), year };
}

function ensureBreakdownYearRows(breakdown: ProjectBudgetBreakdown, projectType: string, hourlyRates: Record<string, string>) {
  const years = breakdownYears(breakdown);
  const hasE = ["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType);
  const hasMC = ["MC", "E+MC"].includes(projectType);
  const hasP = ["P", "EP", "PC", "EPC", "EPCF"].includes(projectType);
  years.forEach((year) => {
    if (hasE && !breakdown.engineering.some((row) => row.year === year)) breakdown.engineering.push({ hourlyRate: hourlyRates[year] ?? "", id: createId(), personHours: "", year });
    if (hasMC && !breakdown.managementConsulting.some((row) => row.year === year)) breakdown.managementConsulting.push({ hourlyRate: hourlyRates[year] ?? "", id: createId(), personHours: "", year });
    if (hasP && !breakdown.procurement.some((row) => row.year === year)) breakdown.procurement.push(createAnnualBudgetRow(year));
    breakdown.constructionContractors.forEach((contractor) => {
      if (!contractor.years.some((row) => row.year === year)) contractor.years.push(createAnnualBudgetRow(year));
    });
  });
}

function engineeringTotal(rows: EngineeringBudgetRow[]) {
  return rows.reduce((sum, row) => sum + parseNumber(row.personHours) * parseNumber(row.hourlyRate), 0);
}

function annualTotal(rows: AnnualBudgetRow[]) {
  return rows.reduce((sum, row) => sum + row.monthlyAmounts.reduce((monthlySum, amount) => monthlySum + parseNumber(amount), 0), 0);
}

function breakdownTotal(breakdown: ProjectBudgetBreakdown, projectType: string) {
  const hasE = ["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType);
  const hasMC = ["MC", "E+MC"].includes(projectType);
  const hasP = ["P", "EP", "PC", "EPC", "EPCF"].includes(projectType);
  const hasC = ["C", "PC", "EC", "EPC", "EPCF"].includes(projectType);
  return (hasE ? engineeringTotal(breakdown.engineering) : 0)
    + (hasMC ? engineeringTotal(breakdown.managementConsulting) : 0)
    + (hasP ? annualTotal(breakdown.procurement) : 0)
    + (hasC ? breakdown.constructionContractors.reduce((sum, contractor) => sum + annualTotal(contractor.years), 0) : 0)
    + (breakdown.otherCosts ?? []).reduce((sum, cost) => sum + parseNumber(cost.amount), 0);
}

function breakdownYearTotal(breakdown: ProjectBudgetBreakdown, projectType: string, year: string) {
  const hasE = ["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType);
  const hasMC = ["MC", "E+MC"].includes(projectType);
  const hasP = ["P", "EP", "PC", "EPC", "EPCF"].includes(projectType);
  const hasC = ["C", "PC", "EC", "EPC", "EPCF"].includes(projectType);
  return (hasE ? engineeringTotal(breakdown.engineering.filter((row) => row.year === year)) : 0)
    + (hasMC ? engineeringTotal(breakdown.managementConsulting.filter((row) => row.year === year)) : 0)
    + (hasP ? annualTotal(breakdown.procurement.filter((row) => row.year === year)) : 0)
    + (hasC ? breakdown.constructionContractors.reduce((sum, contractor) => sum + annualTotal(contractor.years.filter((row) => row.year === year)), 0) : 0)
    + breakdown.otherCosts.filter((row) => row.year === year).reduce((sum, cost) => sum + parseNumber(cost.amount), 0);
}

function breakdownPersonHours(breakdown: ProjectBudgetBreakdown, projectType: string) {
  const hasE = ["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType);
  const hasMC = ["MC", "E+MC"].includes(projectType);
  return (hasE ? breakdown.engineering.reduce((sum, row) => sum + parseNumber(row.personHours), 0) : 0)
    + (hasMC ? breakdown.managementConsulting.reduce((sum, row) => sum + parseNumber(row.personHours), 0) : 0);
}

function projectBreakdownPersonHours(project: ProjectRecord) {
  return ([project.dashboard.budgetBreakdowns?.rial, project.dashboard.budgetBreakdowns?.foreign] as Array<ProjectBudgetBreakdown | undefined>)
    .reduce((sum, breakdown) => sum + (breakdown ? breakdownPersonHours(breakdown, project.projectType ?? "") : 0), 0);
}

function constructionBudgetTotal(breakdown?: ProjectBudgetBreakdown) {
  return breakdown?.constructionContractors.reduce((sum, contractor) => sum + annualTotal(contractor.years), 0) ?? 0;
}

function procurementAndOtherBudgetTotal(breakdown?: ProjectBudgetBreakdown) {
  return (breakdown ? annualTotal(breakdown.procurement) : 0) + (breakdown?.otherCosts ?? []).reduce((sum, cost) => sum + parseNumber(cost.amount), 0);
}

function applyDefinedBudgetSummary(project: ProjectRecord) {
  const exchangeRate = parseNumber(project.dashboard.budgetRows[2]?.[1]);
  const rial = project.dashboard.budgetBreakdowns?.rial;
  const foreign = project.dashboard.budgetBreakdowns?.foreign;
  if (project.dashboard.definedCosts[0]) project.dashboard.definedCosts[0][1] = String(projectBreakdownPersonHours(project));
  if (project.dashboard.definedCosts[1]) project.dashboard.definedCosts[1][1] = formatRialText(constructionBudgetTotal(rial) + constructionBudgetTotal(foreign) * exchangeRate);
  if (project.dashboard.definedCosts[2]) project.dashboard.definedCosts[2][1] = formatRialText(procurementAndOtherBudgetTotal(rial) + procurementAndOtherBudgetTotal(foreign) * exchangeRate);
}

function applyPaymentRemaining(rows: PairRow[]) {
  const nextRows = rows.map((row) => [...row] as PairRow);
  if (nextRows[5]) {
    nextRows[5][1] = formatRialText(parseNumber(nextRows[2]?.[1]) - parseNumber(nextRows[3]?.[1]) - parseNumber(nextRows[4]?.[1]));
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
export interface CalculatorState {
  firstOperator: CalculatorOperator;
  leftKey: string;
  rightKey: string;
  secondOperator: CalculatorOperator;
  thirdKey: string;
}

function applyCalculatorOperator(left: number, operator: CalculatorOperator, right: number) {
  if (operator === "+") return { result: left + right };
  if (operator === "-") return { result: left - right };
  if (operator === "*") return { result: left * right };
  if (right === 0) return { error: "تقسیم بر صفر امکان‌پذیر نیست" };
  return { result: left / right };
}

function calculateFinancialValue(first: number, firstOperator: CalculatorOperator, second: number, secondOperator: CalculatorOperator, third: number) {
  const firstHasPrecedence = firstOperator === "*" || firstOperator === "/";
  const secondHasPrecedence = secondOperator === "*" || secondOperator === "/";
  if (!firstHasPrecedence && secondHasPrecedence) {
    const right = applyCalculatorOperator(second, secondOperator, third);
    return right.error ? right : applyCalculatorOperator(first, firstOperator, right.result ?? 0);
  }
  const left = applyCalculatorOperator(first, firstOperator, second);
  return left.error ? left : applyCalculatorOperator(left.result ?? 0, secondOperator, third);
}

function CalculatorOperatorButtons({ compact = false, operator, onChange }: { compact?: boolean; operator: CalculatorOperator; onChange: (operator: CalculatorOperator) => void }) {
  return (
    <div className={`grid grid-cols-2 gap-1 self-center ${compact ? "h-9" : ""}`} dir="ltr">
      {(["+", "-", "*", "/"] as CalculatorOperator[]).map((nextOperator) => (
        <button
          aria-pressed={operator === nextOperator}
          className={`flex items-center justify-center rounded-md border font-black transition-colors ${compact ? "h-4 w-6 text-[10px] leading-none" : "h-7 w-7 text-sm"} ${operator === nextOperator ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-300"}`}
          key={nextOperator}
          onClick={() => onChange(nextOperator)}
          type="button"
        >
          {{ "+": "+", "-": "−", "*": "×", "/": "÷" }[nextOperator]}
        </button>
      ))}
    </div>
  );
}

function FinancialCalculator({ manualInput = false, options, state, onStateChange }: { manualInput?: boolean; options: CalculatorOption[]; state: CalculatorState | null; onStateChange: (state: CalculatorState) => void }) {
  const current: CalculatorState = state ?? {
    firstOperator: "-",
    leftKey: manualInput ? "" : options[1]?.key ?? options[0]?.key ?? "",
    rightKey: manualInput ? "" : options[2]?.key ?? options[0]?.key ?? "",
    secondOperator: "+",
    thirdKey: "",
  };
  const { firstOperator, leftKey, rightKey, secondOperator, thirdKey } = current;
  const updateState = (patch: Partial<CalculatorState>) => onStateChange({ ...current, ...patch });
  const left = options.find((option) => option.key === leftKey) ?? options[1] ?? options[0];
  const right = options.find((option) => option.key === rightKey) ?? options[2] ?? options[0];
  const third = options.find((option) => option.key === thirdKey);
  const hasLeft = manualInput ? leftKey.trim() !== "" : Boolean(left);
  const hasRight = manualInput ? rightKey.trim() !== "" : Boolean(right);
  const hasThird = manualInput ? thirdKey.trim() !== "" : Boolean(third);
  const leftValue = manualInput ? parseNumber(leftKey) : parseNumber(left?.value);
  const rightValue = manualInput ? parseNumber(rightKey) : parseNumber(right?.value);
  const thirdValue = manualInput ? parseNumber(thirdKey) : parseNumber(third?.value);
  const output = !hasLeft || !hasRight
    ? {}
    : hasThird
      ? calculateFinancialValue(leftValue, firstOperator, rightValue, secondOperator, thirdValue)
      : applyCalculatorOperator(leftValue, firstOperator, rightValue);

  return (
    <div className={`rounded-lg border border-slate-200 dark:border-slate-700 ${manualInput ? "p-1.5" : "p-3"}`}>
      <h3 className={`font-black text-slate-900 dark:text-slate-100 ${manualInput ? "mb-1.5 text-[11px]" : "mb-3 text-sm"}`}>ماشین‌حساب مالی</h3>
      <div className={`grid items-center md:grid-cols-[1fr_auto_1fr_auto_1fr_1fr] ${manualInput ? "gap-1.5" : "gap-3"}`}>
        {manualInput ? <input className="h-9 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" dir="ltr" inputMode="decimal" onChange={(event) => updateState({ leftKey: event.target.value })} placeholder="0" value={leftKey} /> : <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" onChange={(event) => updateState({ leftKey: event.target.value })} value={left?.key ?? ""}>
          <option value="">—</option>
          {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>}
        <CalculatorOperatorButtons compact={manualInput} onChange={(operator) => updateState({ firstOperator: operator })} operator={firstOperator} />
        {manualInput ? <input className="h-9 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" dir="ltr" inputMode="decimal" onChange={(event) => updateState({ rightKey: event.target.value })} placeholder="0" value={rightKey} /> : <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" onChange={(event) => updateState({ rightKey: event.target.value })} value={right?.key ?? ""}>
          <option value="">—</option>
          {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>}
        <CalculatorOperatorButtons compact={manualInput} onChange={(operator) => updateState({ secondOperator: operator })} operator={secondOperator} />
        {manualInput ? <input className="h-9 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" dir="ltr" inputMode="decimal" onChange={(event) => updateState({ thirdKey: event.target.value })} placeholder="اختیاری" value={thirdKey} /> : <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200" onChange={(event) => updateState({ thirdKey: event.target.value })} value={third?.key ?? ""}>
          <option value="">—</option>
          {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>}
        <div className={`flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-center font-black text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 ${manualInput ? "h-9 px-2 py-1 text-sm" : "min-h-12 px-3 py-2 text-xl"}`} dir="ltr">
          {output.error ?? (output.result === undefined ? "—" : output.result.toLocaleString("en-US"))}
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

function NumericPairEditor({ getError, getFormula, getLabel, getReadOnly, getUnit, onChange, previousRows, renderAddon, rows, title }: { getError?: (index: number) => string | undefined; getFormula?: (index: number) => string | undefined; getLabel?: (label: string, index: number) => string; getReadOnly?: (index: number) => boolean; getUnit?: (label: string, index: number) => string; onChange: (rows: PairRow[]) => void; previousRows?: PairRow[]; renderAddon?: (index: number) => ReactNode; rows: PairRow[]; title: string }) {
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
          const previousValue = previousRows?.[index]?.[1];
          const changed = previousValue !== undefined && String(previousValue ?? "") !== String(value ?? "");
          const displayLabel = getLabel ? getLabel(label, index) : label;
          const formula = getFormula?.(index);
          const addon = renderAddon?.(index);
          const unit = getUnit ? getUnit(label, index) : "";
          if (getReadOnly?.(index)) {
            return (
              <div className="space-y-2" key={`${label}-${index}`}>
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>{displayLabel}</span>
                  {formula ? <FormulaTooltip formula={formula} source={title} title={displayLabel} tone="emerald" /> : null}
                </div>
                {changed ? <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {previousValue || "-"}</div> : null}
                <div className={`flex flex-wrap items-baseline gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700 dark:bg-slate-800/60 dark:text-slate-200 ${changed ? "border-amber-400 dark:border-amber-400" : "border-slate-200 dark:border-slate-700"}`} dir="ltr">
                  <span>{unit ? `${parseNumber(value).toLocaleString("en-US")} ${unit}` : value || "0"}</span>
                  {addon}
                </div>
              </div>
            );
          }
          if (addon) {
            const error = getError?.(index);
            return (
              <div className="grid min-w-0 flex-1 gap-1 text-right" key={`${label}-${index}`}>
                <div className="flex min-h-4 items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{displayLabel}</span>
                  {addon}
                </div>
                {changed ? <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {previousValue || "-"}</span> : null}
                {error ? <span className="text-xs font-bold text-rose-500">{error}</span> : null}
                <div className="relative">
                  <input
                    className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${
                      unit ? "pl-16" : ""
                    } ${
                      error
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500"
                        : changed ? "border-amber-400 focus:border-amber-500 dark:border-amber-400" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"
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
              previousValue={previousValue}
              unit={getUnit ? getUnit(label, index) : ""}
              value={value}
            />
          );
        })}
      </div>
    </div>
  );
}

export function FinancialProjectForm({ calculatorState, calculatedDraft, draft, finalizedProject, onCalculatorStateChange, patchDraft, validation }: FinancialProjectFormProps) {
  const financialRealizationValue = calculatedDraft.dashboard.budgetUsageChart.data[0] ?? 0;
  const costToBudgetValue = calculatedDraft.dashboard.costToBudgetChart.data[0] ?? 0;
  const actualCost = parseNumber(calculatedDraft.dashboard.costRows?.[0]?.[1]);
  const budget = projectBudget(calculatedDraft);
  const received = receivedAmount(calculatedDraft);
  const plannedFinancial = plannedFinancialAmountToDate(calculatedDraft);
  const paymentRemainingOperandText = `${formatOperand(parseNumber(draft.dashboard.costRows?.[2]?.[1]))} − ${formatOperand(parseNumber(draft.dashboard.costRows?.[3]?.[1]))} − ${formatOperand(parseNumber(draft.dashboard.costRows?.[4]?.[1]))}`;
  const receivedOperandText = `${formatOperand(parseNumber(draft.dashboard.costRows?.[3]?.[1]))} + ${formatOperand(parseNumber(draft.dashboard.costRows?.[4]?.[1]))}`;
  const contractRemainingOperandText = `${formatOperand(parseNumber(draft.dashboard.contractRows?.[0]?.[1]))} − ${formatOperand(parseNumber(draft.dashboard.contractRows?.[2]?.[1]))}`;
  const financialCalculatorOptions = [
    ...draft.dashboard.costRows.map(([label, value], index) => ({ key: `costRows.${index}`, label, value })),
    ...draft.dashboard.contractRows.map(([label, value], index) => ({ key: `contractRows.${index}`, label, value })),
  ].filter((option) => option.label);

  return (
    <div className="grid gap-5">
      <FinancialCalculator manualInput onStateChange={onCalculatorStateChange} options={financialCalculatorOptions} state={calculatorState} />
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-400/25 dark:bg-emerald-500/5" data-report-title data-reportable-card="true">
        <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">شاخص‌های مالی محاسباتی</h3>
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <ComputedFinancialMetric detail={`${formatOperand(actualCost)} / ${formatOperand(budget)}`} formula={COST_TO_BUDGET_FORMULA} source={COST_TO_BUDGET_SOURCE} title={COST_TO_BUDGET_TITLE} value={costToBudgetValue} />
          <ComputedFinancialMetric detail={`${formatOperand(received)} / ${formatOperand(plannedFinancial)}`} formula={FINANCIAL_REALIZATION_FORMULA} source={FINANCIAL_REALIZATION_SOURCE} title={FINANCIAL_KPI_TITLE} value={financialRealizationValue} />
        </div>
      </div>
      <NumericPairEditor getError={(index) => validation.pairErrors[`costRows.${index + 1}`]} getFormula={(index) => index === 4 ? "مانده پرداخت = صورت وضعیت‌های تایید شده - صورت وضعیت‌های پرداخت شده - پیش دریافت" : undefined} getReadOnly={(index) => index === 4} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.costRows = applyPaymentRemaining([next.dashboard.costRows[0], ...rows]); next.dashboard.contractRows = applyReceivedAmount(next.dashboard.costRows, next.dashboard.contractRows); })} previousRows={finalizedProject.dashboard.costRows.slice(1)} renderAddon={(index) => index === 4 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({paymentRemainingOperandText})</div> : null} rows={draft.dashboard.costRows.slice(1)} title="صورت وضعیت‌ها" />
      <NumericPairEditor getError={(index) => validation.pairErrors[`contractRows.${index}`]} getFormula={(index) => index === 2 ? "مبلغ کل دریافتی تا کنون = صورت وضعیت‌های پرداخت شده + پیش دریافت" : index === 3 ? "مبلغ باقی‌مانده قرارداد = مبلغ کل قرارداد/متمم/الحاقیه‌ها - مبلغ کل دریافتی تا کنون" : undefined} getReadOnly={(index) => index === 2 || index === 3} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.contractRows = applyReceivedAmount(next.dashboard.costRows, rows); })} previousRows={finalizedProject.dashboard.contractRows} renderAddon={(index) => index === 2 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({receivedOperandText})</div> : index === 3 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({contractRemainingOperandText})</div> : null} rows={draft.dashboard.contractRows} title="اطلاعات قرارداد" />
    </div>
  );
}

function BreakdownNumberInput({ label, onChange, value, unit }: { label: string; onChange: (value: string) => void; value: string; unit?: string }) {
  return <NumberField label={label} onChange={onChange} unit={unit ?? ""} value={value} />;
}

function EngineeringYearsEditor({ onChange, rows, title, unit }: { onChange: (rows: EngineeringBudgetRow[]) => void; rows: EngineeringBudgetRow[]; title: string; unit: string }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-white">{title}</h3>
      <div className="grid gap-3">
        {rows.map((row, index) => {
          const amount = parseNumber(row.personHours) * parseNumber(row.hourlyRate);
          const update = (patch: Partial<EngineeringBudgetRow>) => onChange(rows.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
          return <div className="grid gap-2 rounded-lg bg-slate-50 p-3 md:grid-cols-3 dark:bg-slate-800/50" key={row.id}>
            <BreakdownNumberInput label="مجموع نفرساعت" onChange={(value) => update({ personHours: value })} unit="نفرساعت" value={row.personHours} />
            <div className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">نرخ هر نفرساعت</span><div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-black text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100" dir="ltr">{parseNumber(row.hourlyRate).toLocaleString("en-US")} {unit}</div></div>
            <div className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">مبلغ سال</span><div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-black text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" dir="ltr">{amount.toLocaleString("en-US")} {unit}</div></div>
          </div>;
        })}
        {!rows.length ? <div className="text-xs font-bold text-slate-500">هنوز سالی ثبت نشده است.</div> : null}
      </div>
    </section>
  );
}

function MonthlyBreakdownModal({ initialRows, month, onClose, onRequestDelete, onSave, unit }: { initialRows: MonthlyBudgetDetail[]; month: string; onClose: () => void; onRequestDelete: RequestDelete; onSave: (rows: MonthlyBudgetDetail[]) => void; unit: string }) {
  const [rows, setRows] = useState<MonthlyBudgetDetail[]>(() => structuredClone(initialRows));
  const total = rows.reduce((sum, row) => sum + parseNumber(row.amount), 0);
  return <div aria-modal="true" className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/70 p-3" dir="rtl" role="dialog"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#101c2d]"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-black text-slate-900 dark:text-white">شکست هزینه‌های {month}</h3><button className="text-sm font-black text-slate-500 dark:text-slate-300" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">بستن</button></div><div className="grid gap-3">{rows.map((row, index) => <div className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_auto] dark:bg-slate-800/50" key={row.id}><label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">عنوان هزینه یا فعالیت</span><input className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(event) => setRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} placeholder="مثلاً ساخت قالب X" value={row.title} /></label><BreakdownNumberInput label="مبلغ" onChange={(amount) => setRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, amount } : item))} unit={unit} value={row.amount} /><button className="self-end pb-3 text-xs font-black text-rose-600" onClick={() => onRequestDelete(`ردیف «${row.title || "بدون عنوان"}» از شکست هزینه‌های ${month} حذف شود؟`, () => setRows(rows.filter((_, itemIndex) => itemIndex !== index)))} type="button">حذف</button></div>)}{!rows.length ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400">هنوز ردیفی ثبت نشده است.</div> : null}</div><button className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => setRows([...rows, { amount: "", id: createId(), title: "" }])} type="button">افزودن ردیف</button><div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700"><span className="text-sm font-black text-emerald-700 dark:text-emerald-300">مجموع: {total.toLocaleString("en-US")} {unit}</span><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white" onClick={() => onSave(rows)} type="button">ثبت شکست ماه</button></div></div></div>;
}

function ActualMonthlyBreakdownModal({ budgets, initialRows, month, onClose, onSave }: { budgets: Record<string, number>; initialRows: MonthlyBudgetDetail[]; month: string; onClose: () => void; onSave: (rows: MonthlyBudgetDetail[]) => void }) {
  const titles = Object.keys(budgets);
  const [rows, setRows] = useState<MonthlyBudgetDetail[]>(() => structuredClone(initialRows));
  const total = rows.reduce((sum, row) => sum + parseNumber(row.amount), 0);
  return <div aria-modal="true" className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-3" dir="rtl" role="dialog"><div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#101c2d]"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-black text-slate-900 dark:text-white">هزینه‌های واقعی {month}</h3><button className="text-sm font-black text-slate-500 dark:text-slate-300" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">بستن</button></div><div className="grid gap-3">{rows.map((row, index) => <div className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1.2fr_0.8fr_0.8fr_auto] dark:bg-slate-800/50" key={row.id}><label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">عنوان CBS پروژه</span><select className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(event) => setRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} value={row.title}><option value="">انتخاب عنوان هزینه یا فعالیت</option>{titles.filter((title) => title === row.title || !rows.some((item, itemIndex) => itemIndex !== index && item.title === title)).map((title) => <option key={title} value={title}>{title}</option>)}</select></label><label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">بودجه مصوب</span><span className="flex h-10 items-center rounded-lg bg-slate-100 px-3 text-sm font-black text-slate-800 dark:bg-slate-700 dark:text-slate-100" dir="ltr">{(budgets[row.title] ?? 0).toLocaleString("fa-IR")} ریال</span></label><BreakdownNumberInput label="هزینه واقعی" onChange={(amount) => setRows(rows.map((item, itemIndex) => itemIndex === index ? { ...item, amount } : item))} unit="ریال" value={row.amount} /><button className="self-end pb-3 text-xs font-black text-rose-600" onClick={() => setRows(rows.filter((_, itemIndex) => itemIndex !== index))} type="button">حذف</button></div>)}{!rows.length ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400">هنوز هزینه واقعی ثبت نشده است.</div> : null}</div><button className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" disabled={!titles.some((title) => !rows.some((row) => row.title === title))} onClick={() => setRows([...rows, { amount: "", id: createId(), title: "" }])} type="button">افزودن ردیف</button><div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700"><span className="text-sm font-black text-rose-600 dark:text-rose-400">مجموع واقعی: {total.toLocaleString("fa-IR")} ریال</span><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white" onClick={() => onSave(rows.filter((row) => row.title))} type="button">ثبت هزینه‌های ماه</button></div></div></div>;
}

function AnnualCostsEditor({ rows, onChange, onRequestDelete, title, unit }: { rows: AnnualBudgetRow[]; onChange: (rows: AnnualBudgetRow[]) => void; onRequestDelete: RequestDelete; title: string; unit: string }) {
  const [activeMonth, setActiveMonth] = useState<{ monthIndex: number; rowIndex: number } | null>(null);
  return (
    <><section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="mb-3 flex items-center gap-2"><h3 className="text-sm font-black text-slate-900 dark:text-white">{title}</h3><FormulaTooltip formula="بودجه سالانه هر ردیف به‌صورت خودکار از جمع مقادیر دوره‌ای دوازده ماه همان سال محاسبه می‌شود." source="برنامه دوره‌ای ماهانه هزینه پروژه" title="راهنمای محاسبه بودجه سالانه" tone="emerald" /></div>
      <div className="grid gap-3">
        {rows.map((row, index) => {
          const monthlyTotal = row.monthlyAmounts.reduce((sum, value) => sum + parseNumber(value), 0);
          const update = (patch: Partial<AnnualBudgetRow>) => onChange(rows.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
          return <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={row.id}>
            <div className="grid gap-1"><div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">بودجه سالانه</span><FormulaTooltip formula="بودجه سالانه = جمع مقادیر دوره‌ای فروردین تا اسفند همین سال" source="برنامه دوره‌ای ماهانه" title="بودجه سالانه محاسباتی" tone="emerald" /></div><div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-black text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" dir="ltr">{monthlyTotal.toLocaleString("en-US")} {unit}</div></div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{MONTHS.map((month, monthIndex) => <label className="grid gap-1 text-right" key={month}><span className="text-xs font-bold text-slate-500 dark:text-slate-400">{month} (دوره‌ای)</span><button className="flex h-10 items-center justify-between rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-black text-slate-900 transition hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white" onClick={() => setActiveMonth({ monthIndex, rowIndex: index })} type="button"><span>{parseNumber(row.monthlyAmounts[monthIndex]).toLocaleString("en-US")}</span><span className="text-xs text-slate-500 dark:text-slate-400">{unit}</span></button></label>)}</div>
            <div className="mt-3 text-xs font-black text-slate-500 dark:text-slate-400">مجموع مقادیر دوره‌ای ماهانه: {monthlyTotal.toLocaleString("en-US")} {unit}</div>
          </div>;
        })}
      </div>
    </section>{activeMonth ? <MonthlyBreakdownModal initialRows={rows[activeMonth.rowIndex].monthlyDetails?.[activeMonth.monthIndex] ?? (parseNumber(rows[activeMonth.rowIndex].monthlyAmounts[activeMonth.monthIndex]) ? [{ amount: rows[activeMonth.rowIndex].monthlyAmounts[activeMonth.monthIndex], id: createId(), title: "مبلغ ثبت‌شده قبلی" }] : [])} month={MONTHS[activeMonth.monthIndex]} onClose={() => setActiveMonth(null)} onRequestDelete={onRequestDelete} onSave={(details) => { const target = rows[activeMonth.rowIndex]; const monthlyDetails = Array.from({ length: 12 }, (_, monthIndex) => target.monthlyDetails?.[monthIndex] ?? []); monthlyDetails[activeMonth.monthIndex] = details; const monthlyAmounts = target.monthlyAmounts.map((amount, monthIndex) => monthIndex === activeMonth.monthIndex ? String(details.reduce((sum, detail) => sum + parseNumber(detail.amount), 0)) : amount); onChange(rows.map((row, rowIndex) => rowIndex === activeMonth.rowIndex ? { ...row, annualAmount: String(monthlyAmounts.reduce((sum, amount) => sum + parseNumber(amount), 0)), monthlyAmounts, monthlyDetails } : row)); setActiveMonth(null); }} unit={unit} /> : null}</>
  );
}

function OtherCostsEditor({ rows, onChange, onRequestDelete, unit }: { rows: OtherBudgetCost[]; onChange: (rows: OtherBudgetCost[]) => void; onRequestDelete: RequestDelete; unit: string }) {
  return <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2"><h3 className="text-sm font-black text-slate-900 dark:text-white">سایر هزینه‌ها</h3><FormulaTooltip formula="این بخش مربوط به پیش‌بینی سایر هزینه‌ها مانند تست‌ها، ایاب و ذهاب، مأموریت، اسکان و سایر موارد مشابه است." source="پیش‌بینی سایر هزینه‌های پروژه" title="راهنمای سایر هزینه‌ها" tone="emerald" /></div>
      <button className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => onChange([...rows, { amount: "", id: createId(), month: "", title: "", year: "" }])} type="button">افزودن هزینه</button>
    </div>
    <div className="grid gap-3">{rows.map((row, index) => {
      const update = (patch: Partial<OtherBudgetCost>) => onChange(rows.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
      return <div className="grid gap-2 rounded-lg bg-slate-50 p-3 md:grid-cols-3 dark:bg-slate-800/50" key={row.id}>
        <label className="grid gap-1 text-right"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">عنوان هزینه</span><input className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(event) => update({ title: event.target.value })} placeholder="مثلاً هزینه تست" value={row.title} /></label>
        <BreakdownNumberInput label="مبلغ" onChange={(amount) => update({ amount })} unit={unit} value={row.amount} />
        <label className="grid gap-1 text-right"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">ماه</span><select className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(event) => update({ month: event.target.value })} value={row.month}><option value="">انتخاب ماه</option>{MONTHS.map((month) => <option key={month} value={month}>{month}</option>)}</select></label>
        <button className="w-fit text-xs font-black text-rose-600" onClick={() => onRequestDelete(`هزینه «${row.title || "بدون عنوان"}» حذف شود؟`, () => onChange(rows.filter((_, itemIndex) => itemIndex !== index)))} type="button">حذف هزینه</button>
      </div>;
    })}{!rows.length ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400">هنوز هزینه‌ای ثبت نشده است.</div> : null}</div>
  </section>;
}

function ConstructionContractorsEditor({ activeYear, definedYears, onChange, onRequestDelete, rows, unit }: { activeYear: string; definedYears: string[]; onChange: (rows: ConstructionContractorBudget[]) => void; onRequestDelete: RequestDelete; rows: ConstructionContractorBudget[]; unit: string }) {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) => setOpenIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
    <div className="mb-3 flex items-center justify-between gap-3"><h3 className="text-sm font-black text-slate-900 dark:text-white">پیمانکاران ساخت (C)</h3><button className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => onChange([...rows, { id: createId(), name: "", years: definedYears.map(createAnnualBudgetRow) }])} type="button">افزودن پیمانکار ساخت</button></div>
    <div className="grid gap-3">{rows.map((contractor, index) => {
      const isOpen = openIds.has(contractor.id);
      return <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40" key={contractor.id}>
        <div className="flex items-center gap-2 p-3"><button aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-right text-sm font-black text-slate-800 dark:text-slate-100" onClick={() => toggle(contractor.id)} type="button"><span className="truncate">{contractor.name || "پیمانکار بدون نام"}</span><span aria-hidden="true" className={`text-lg transition-transform ${isOpen ? "rotate-180" : ""}`}>⌄</span></button><button className="text-xs font-black text-rose-600 dark:text-rose-400" onClick={() => onRequestDelete(`پیمانکار «${contractor.name || "بدون نام"}» و تمام شکست هزینه‌های آن حذف شود؟`, () => onChange(rows.filter((_, itemIndex) => itemIndex !== index)))} type="button">حذف پیمانکار</button></div>
        {isOpen ? <div className="border-t border-slate-200 p-3 dark:border-slate-700"><label className="mb-3 grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">نام پیمانکار</span><input className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 placeholder:text-slate-400 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-500" onChange={(event) => onChange(rows.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} placeholder="نام پیمانکار ساخت" value={contractor.name} /></label><AnnualCostsEditor onChange={(years) => onChange(rows.map((item, itemIndex) => itemIndex === index ? { ...item, years: replaceYearRows(item.years, activeYear, years) } : item))} onRequestDelete={onRequestDelete} rows={contractor.years.filter((row) => row.year === activeYear)} title={contractor.name || "هزینه ساخت پیمانکار"} unit={unit} /></div> : null}
      </div>;
    })}{!rows.length ? <div className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-xs font-bold text-slate-500 dark:border-slate-700 dark:text-slate-400">هنوز پیمانکاری ثبت نشده است.</div> : null}</div>
  </section>;
}

type BreakdownSection = "projectTotal" | "engineering" | "managementConsulting" | "procurement" | "construction" | "otherCosts";

function replaceYearRows<T extends { year: string }>(rows: T[], year: string, nextRows: T[]) {
  return [...rows.filter((row) => row.year !== year), ...nextRows.map((row) => ({ ...row, year: row.year || year }))];
}

function sectionYearTotal(value: ProjectBudgetBreakdown, section: BreakdownSection, year: string) {
  if (section === "engineering") return engineeringTotal(value.engineering.filter((row) => row.year === year));
  if (section === "managementConsulting") return engineeringTotal(value.managementConsulting.filter((row) => row.year === year));
  if (section === "procurement") return annualTotal(value.procurement.filter((row) => row.year === year));
  if (section === "construction") return value.constructionContractors.reduce((sum, contractor) => sum + annualTotal(contractor.years.filter((row) => row.year === year)), 0);
  return value.otherCosts.filter((row) => row.year === year).reduce((sum, row) => sum + parseNumber(row.amount), 0);
}

function sectionYearHasData(value: ProjectBudgetBreakdown, section: BreakdownSection, year: string) {
  return sectionYearTotal(value, section, year) > 0;
}

function sectionTotal(value: ProjectBudgetBreakdown, section: BreakdownSection) {
  if (section === "engineering") return engineeringTotal(value.engineering);
  if (section === "managementConsulting") return engineeringTotal(value.managementConsulting);
  if (section === "procurement") return annualTotal(value.procurement);
  if (section === "construction") return value.constructionContractors.reduce((sum, contractor) => sum + annualTotal(contractor.years), 0);
  return value.otherCosts.reduce((sum, row) => sum + parseNumber(row.amount), 0);
}

function BudgetBreakdownModal({ currency, engineeringHourlyRates, initialValue, onClose, onSave, projectType }: { currency: "rial" | "foreign"; engineeringHourlyRates: Record<string, string>; initialValue?: ProjectBudgetBreakdown; onClose: () => void; onSave: (value: ProjectBudgetBreakdown) => void; projectType: string }) {
  const [deleteConfirm, setDeleteConfirm] = useState<{ description: string; onConfirm: () => void } | null>(null);
  const [value, setValue] = useState<ProjectBudgetBreakdown>(() => {
    const initial = structuredClone(initialValue ?? emptyBreakdown());
    initial.otherCosts = initial.otherCosts ?? [];
    initial.engineering = initial.engineering.map((row) => ({ ...row, hourlyRate: engineeringHourlyRates[row.year] ?? "" }));
    initial.managementConsulting = initial.managementConsulting.map((row) => ({ ...row, hourlyRate: engineeringHourlyRates[row.year] ?? "" }));
    initial.procurement = initial.procurement.map((row) => ({ ...row, annualAmount: String(row.monthlyAmounts.reduce((sum, amount) => sum + parseNumber(amount), 0)) }));
    initial.constructionContractors = initial.constructionContractors.map((contractor) => ({ ...contractor, years: contractor.years.map((row) => ({ ...row, annualAmount: String(row.monthlyAmounts.reduce((sum, amount) => sum + parseNumber(amount), 0)) })) }));
    initial.years = breakdownYears(initial);
    ensureBreakdownYearRows(initial, projectType, engineeringHourlyRates);
    return initial;
  });
  const unit = currency === "rial" ? "ریال" : "ارز قرارداد";
  const hasE = ["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType);
  const hasMC = ["MC", "E+MC"].includes(projectType);
  const hasP = ["P", "EP", "PC", "EPC", "EPCF"].includes(projectType);
  const hasC = ["C", "PC", "EC", "EPC", "EPCF"].includes(projectType);
  const sections = [
    { id: "projectTotal" as const, label: "کل پروژه" },
    ...(hasE ? [{ id: "engineering" as const, label: "مهندسی (E)" }] : []),
    ...(hasMC ? [{ id: "managementConsulting" as const, label: "مدیریت ساخت (MC)" }] : []),
    ...(hasP ? [{ id: "procurement" as const, label: "تدارکات و خرید (P)" }] : []),
    ...(hasC ? [{ id: "construction" as const, label: "پیمانکاران ساخت (C)" }] : []),
    { id: "otherCosts" as const, label: "سایر هزینه‌ها" },
  ];
  const summarySections = sections.filter((section) => section.id !== "projectTotal");
  const [activeSection, setActiveSection] = useState<BreakdownSection>(sections[0]?.id ?? "otherCosts");
  const [activeYear, setActiveYear] = useState(() => breakdownYears(value)[0] ?? "");
  const [yearToAdd, setYearToAdd] = useState("");
  const requestDelete: RequestDelete = (description, onConfirm) => setDeleteConfirm({ description, onConfirm });
  const definedYears = breakdownYears(value);
  const availableYears = PROJECT_BUDGET_YEARS.filter((year) => !definedYears.includes(year));
  const activeYearTotal = activeSection === "projectTotal" ? breakdownYearTotal(value, projectType, activeYear) : sectionYearTotal(value, activeSection, activeYear);

  return <div aria-modal="true" className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3" dir="rtl" role="dialog">
    <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#101c2d]">
      <div className="mb-4 grid grid-cols-[1fr_auto] items-start gap-3"><div><h2 className="text-lg font-black text-slate-900 dark:text-white">شکست {currency === "rial" ? "بودجه ریالی" : "بودجه ارزی"} پروژه</h2><p className="mt-1 text-xs font-bold text-slate-500">نوع پروژه: {projectType || "تعیین نشده"}</p></div><button className="justify-self-end text-sm font-black text-slate-500" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">بستن</button></div>
      <div className="mb-4 md:hidden">
        <label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">بخش</span><select className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-black text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-white" onChange={(event) => setActiveSection(event.target.value as BreakdownSection)} value={activeSection}>{sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}</select></label>
      </div>
      <div aria-label="بخش‌های شکست بودجه" className="mb-4 hidden gap-2 md:grid" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }} role="tablist">{sections.map((section) => <button aria-selected={activeSection === section.id} className={`grid min-h-[76px] min-w-0 content-center gap-1 rounded-xl border px-4 py-2.5 text-sm font-black transition ${activeSection === section.id ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-white"}`} key={section.id} onClick={() => setActiveSection(section.id)} role="tab" type="button"><span>{section.label}</span><span className="flex min-w-0 items-center justify-center gap-1 whitespace-nowrap text-[11px]" title={`${(section.id === "projectTotal" ? breakdownTotal(value, projectType) : sectionTotal(value, section.id)).toLocaleString("en-US")} ${unit}`}><span>مجموع:</span><span dir="ltr">{(section.id === "projectTotal" ? breakdownTotal(value, projectType) : sectionTotal(value, section.id)).toLocaleString("en-US")} {unit}</span></span></button>)}</div>
      {activeSection !== "projectTotal" ? <><div className="mb-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <div className="flex flex-wrap items-end gap-2"><label className="grid min-w-[180px] flex-1 gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">تعریف سال جدید</span><select className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-black text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-white" onChange={(event) => setYearToAdd(event.target.value)} value={yearToAdd}><option value="">انتخاب سال</option>{availableYears.map((year) => <option key={year} value={year}>{year}</option>)}</select></label><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={!yearToAdd} onClick={() => { const nextYears = [...definedYears, yearToAdd].sort((first, second) => Number(second) - Number(first)); const annualRow = (): AnnualBudgetRow => ({ annualAmount: "", id: createId(), monthlyAmounts: Array(12).fill(""), monthlyDetails: Array.from({ length: 12 }, () => []), year: yearToAdd }); setValue({ ...value, years: nextYears, engineering: hasE ? [...value.engineering, { hourlyRate: engineeringHourlyRates[yearToAdd] ?? "", id: createId(), personHours: "", year: yearToAdd }] : value.engineering, managementConsulting: hasMC ? [...value.managementConsulting, { hourlyRate: engineeringHourlyRates[yearToAdd] ?? "", id: createId(), personHours: "", year: yearToAdd }] : value.managementConsulting, procurement: hasP ? [...value.procurement, annualRow()] : value.procurement, constructionContractors: value.constructionContractors.map((contractor) => ({ ...contractor, years: [...contractor.years, annualRow()] })) }); setActiveYear(yearToAdd); setYearToAdd(""); }} type="button">افزودن سال</button></div>
      </div>
      {definedYears.length ? <><div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400" aria-label="راهنمای وضعیت سال‌ها"><span>راهنما:</span><span className="flex items-center gap-1"><i className="h-3 w-6 shrink-0 rounded-[2px] border border-emerald-500 bg-white dark:bg-[#132136]" />بودجه تعریف شده است</span><span className="flex items-center gap-1"><i className="h-3 w-6 shrink-0 rounded-[2px] border border-dashed border-amber-400 bg-amber-50 dark:bg-amber-500/10" />بودجه‌ای تعریف نشده است</span></div><div className="mb-4 md:hidden"><label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">سال</span><select className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-black text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-white" onChange={(event) => setActiveYear(event.target.value)} value={activeYear}>{definedYears.map((year) => <option key={year} value={year}>{year}{sectionYearHasData(value, activeSection, year) ? "" : " — بودجه‌ای تعریف نشده است"}</option>)}</select></label><div className="mt-2 whitespace-nowrap text-sm font-black text-emerald-700 dark:text-emerald-300">جمع سال: <span dir="ltr">{activeYearTotal.toLocaleString("en-US")} {unit}</span></div></div><div aria-label="انتخاب سال" className="mb-4 hidden flex-wrap items-center gap-2 pb-1 md:flex"><div className="order-last mr-auto min-w-fit whitespace-nowrap text-sm font-black text-emerald-700 dark:text-emerald-300">جمع سال: <span dir="ltr">{activeYearTotal.toLocaleString("en-US")} {unit}</span></div>{definedYears.map((year) => { const hasData = sectionYearHasData(value, activeSection, year); return <button aria-label={`${year}${hasData ? "" : "، بودجه‌ای تعریف نشده است"}`} aria-pressed={activeYear === year} className={`grid min-w-[92px] gap-0.5 rounded-lg border px-3 py-1.5 text-sm font-black transition ${activeYear === year ? (hasData ? "border-emerald-500 bg-emerald-600 text-white shadow-sm dark:bg-emerald-600 dark:text-white" : "border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300") : (hasData ? "border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50 dark:bg-[#132136] dark:text-emerald-300 dark:hover:bg-emerald-500/10" : "border-dashed border-amber-300 bg-amber-50/60 text-amber-700 hover:border-amber-400 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-300")}`} key={year} onClick={() => setActiveYear(year)} title={hasData ? `سال ${year}` : `برای سال ${year} بودجه‌ای تعریف نشده است`} type="button"><span>{year}</span></button>; })}<button className="min-w-fit px-2 text-xs font-black text-rose-600 dark:text-rose-400" onClick={() => requestDelete(`سال «${activeYear}» و تمام اطلاعات آن در همه بخش‌ها حذف شود؟`, () => { const nextYears = definedYears.filter((year) => year !== activeYear); setValue({ ...value, years: nextYears, engineering: value.engineering.filter((row) => row.year !== activeYear), managementConsulting: value.managementConsulting.filter((row) => row.year !== activeYear), procurement: value.procurement.filter((row) => row.year !== activeYear), constructionContractors: value.constructionContractors.map((contractor) => ({ ...contractor, years: contractor.years.filter((row) => row.year !== activeYear) })), otherCosts: value.otherCosts.filter((row) => row.year !== activeYear) }); setActiveYear(nextYears[0] ?? ""); })} type="button">حذف سال فعال</button></div></> : <div className="mb-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:text-slate-400">هنوز سالی برای این پروژه تعریف نشده است.</div>}</> : null}
      {activeSection === "projectTotal" || activeYear ? <>
      <div className="grid gap-4">
        {activeSection === "projectTotal" ? <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#132136]"><table className="w-full table-fixed border-collapse text-center text-[clamp(10px,0.85vw,14px)]"><thead className="bg-slate-100 text-xs font-black text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr><th className="w-[18%] border-l border-slate-200 px-1 py-3 sm:px-2 dark:border-slate-700">بخش / سال</th>{definedYears.map((year) => <th className="border-l border-slate-200 px-1 py-3 sm:px-2 dark:border-slate-700" key={year}>{year}</th>)}<th className="w-[18%] border-l border-slate-200 bg-slate-100 px-1 py-3 sm:px-2 text-sm font-black text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">مجموع بخش</th></tr></thead><tbody>{summarySections.map((section, index) => <tr className={`${index % 2 === 0 ? "bg-white dark:bg-[#132136]" : "bg-slate-50/70 dark:bg-slate-800/40"} text-sm font-black text-slate-800 dark:text-slate-100`} key={section.id}><th className="border-l border-t border-slate-200 px-1 py-3 sm:px-2 text-right dark:border-slate-700">{section.label}</th>{definedYears.map((year) => <td className="break-words border-l border-t border-slate-200 px-1 py-3 sm:px-2 dark:border-slate-700" dir="ltr" key={year}>{sectionYearTotal(value, section.id, year).toLocaleString("en-US")} {unit}</td>)}<td className="break-words border-t border-slate-200 bg-transparent px-1 py-3 sm:px-2 text-emerald-700 dark:border-slate-700 dark:text-emerald-300" dir="ltr">{sectionTotal(value, section.id).toLocaleString("en-US")} {unit}</td></tr>)}</tbody><tfoot><tr className="bg-white text-sm font-black text-slate-800 dark:bg-[#132136] dark:text-slate-100"><th className="border-l border-t border-slate-200 px-1 py-3 sm:px-2 text-right dark:border-slate-700">مجموع کل</th>{definedYears.map((year) => <td className="break-words border-l border-t border-slate-200 px-1 py-3 sm:px-2 text-emerald-700 dark:border-slate-700 dark:text-emerald-300" dir="ltr" key={year}>{breakdownYearTotal(value, projectType, year).toLocaleString("en-US")} {unit}</td>)}<td className="break-words border-t border-slate-200 bg-transparent px-1 py-3 sm:px-2 text-base text-emerald-700 dark:border-slate-700 dark:text-emerald-300" dir="ltr">{breakdownTotal(value, projectType).toLocaleString("en-US")} {unit}</td></tr></tfoot></table></div> : null}
        {activeSection === "engineering" ? <EngineeringYearsEditor onChange={(rows) => setValue({ ...value, engineering: replaceYearRows(value.engineering, activeYear, rows) })} rows={value.engineering.filter((row) => row.year === activeYear)} title="مهندسی (E)" unit={unit} /> : null}
        {activeSection === "managementConsulting" ? <EngineeringYearsEditor onChange={(rows) => setValue({ ...value, managementConsulting: replaceYearRows(value.managementConsulting, activeYear, rows) })} rows={value.managementConsulting.filter((row) => row.year === activeYear)} title="مدیریت ساخت (MC)" unit={unit} /> : null}
        {activeSection === "procurement" ? <AnnualCostsEditor onChange={(rows) => setValue({ ...value, procurement: replaceYearRows(value.procurement, activeYear, rows) })} onRequestDelete={requestDelete} rows={value.procurement.filter((row) => row.year === activeYear)} title="تدارکات و خرید (P)" unit={unit} /> : null}
        {activeSection === "construction" ? <ConstructionContractorsEditor activeYear={activeYear} definedYears={definedYears} onChange={(constructionContractors) => setValue({ ...value, constructionContractors })} onRequestDelete={requestDelete} rows={value.constructionContractors} unit={unit} /> : null}
        {activeSection === "otherCosts" ? <OtherCostsEditor onChange={(rows) => setValue({ ...value, otherCosts: replaceYearRows(value.otherCosts, activeYear, rows) })} onRequestDelete={requestDelete} rows={value.otherCosts.filter((row) => row.year === activeYear)} unit={unit} /> : null}
        {!hasE && !hasMC && !hasP && !hasC ? <div className="rounded-lg bg-amber-50 p-4 text-sm font-bold text-amber-800">برای این نوع پروژه شکست بودجه‌ای تعریف نشده است.</div> : null}
      </div></> : null}
      <div className="mt-4 flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700"><button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">انصراف</button><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white" onClick={() => onSave(value)} type="button">ثبت شکست بودجه</button></div>
      <ConfirmModal cancelLabel="انصراف" confirmLabel="حذف" description={deleteConfirm?.description} isDanger isOpen={Boolean(deleteConfirm)} onCancel={() => setDeleteConfirm(null)} onConfirm={deleteConfirm ? () => { const action = deleteConfirm.onConfirm; setDeleteConfirm(null); action(); } : undefined} title="از حذف این مورد اطمینان دارید؟" />
    </div>
  </div>;
}

function ActualBudgetBreakdownModal({ budget, initialCosts, onClose, onSave, projectType }: { budget: ProjectBudgetBreakdown; initialCosts?: Record<string, string>; onClose: () => void; onSave: (costs: Record<string, string>) => void; projectType: string }) {
  const sections = [
    { id: "projectTotal" as const, label: "کل پروژه" },
    ...(["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType) ? [{ id: "engineering" as const, label: "مهندسی (E)" }] : []),
    ...(["MC", "E+MC"].includes(projectType) ? [{ id: "managementConsulting" as const, label: "مدیریت ساخت (MC)" }] : []),
    ...(["P", "EP", "PC", "EPC", "EPCF"].includes(projectType) ? [{ id: "procurement" as const, label: "تدارکات و خرید (P)" }] : []),
    ...(["C", "PC", "EC", "EPC", "EPCF"].includes(projectType) ? [{ id: "construction" as const, label: "پیمانکاران ساخت (C)" }] : []),
    { id: "otherCosts" as const, label: "سایر هزینه‌ها" },
  ];
  const summarySections = sections.filter((section) => section.id !== "projectTotal");
  const years = breakdownYears(budget);
  const [activeSection, setActiveSection] = useState<BreakdownSection>("projectTotal");
  const [activeYear, setActiveYear] = useState(years[0] ?? "");
  const [costs, setCosts] = useState<Record<string, string>>(() => ({ ...initialCosts }));
  const [openContractors, setOpenContractors] = useState<Set<string>>(() => new Set());
  const [isUnbudgetedActualWarningOpen, setIsUnbudgetedActualWarningOpen] = useState(false);
  const [enabledUnbudgetedActualYears, setEnabledUnbudgetedActualYears] = useState<Set<string>>(() => new Set());

  const uniqueTitles = (rows: AnnualBudgetRow[]) => Array.from(new Set(rows.flatMap((row) => (row.monthlyDetails ?? []).flatMap((details) => details.map((detail) => detail.title.trim()).filter(Boolean)))));
  const cbsKey = (baseKey: string, title?: string) => title ? `${baseKey}::cbs::${encodeURIComponent(title)}` : baseKey;

  function getItems(section: Exclude<BreakdownSection, "projectTotal">, year: string) {
    const result: Array<{ baseKey?: string; budget: number; cbsBudgets?: Record<string, number>; cbsTitles?: string[]; key: string; label: string }> = [];
    if (section === "engineering" || section === "managementConsulting") {
      budget[section].filter((row) => row.year === year).forEach((row) => result.push({ budget: parseNumber(row.personHours) * parseNumber(row.hourlyRate), key: `${section}:${row.id}`, label: `هزینه واقعی سال ${year}` }));
    } else if (section === "procurement") {
      const definedTitles = uniqueTitles(budget.procurement);
      budget.procurement.filter((row) => row.year === year).forEach((row) => MONTHS.forEach((month, index) => { const baseKey = `procurement:${row.id}:${index}`; const details = row.monthlyDetails?.[index] ?? []; const titles = definedTitles.length ? definedTitles : ["هزینه واقعی خارج از بودجه"]; const cbsBudgets = Object.fromEntries(titles.map((title) => [title, definedTitles.length ? details.filter((detail) => detail.title.trim() === title).reduce((sum, detail) => sum + parseNumber(detail.amount), 0) : parseNumber(row.monthlyAmounts[index])])); result.push({ baseKey, budget: parseNumber(row.monthlyAmounts[index]), cbsBudgets, cbsTitles: titles, key: baseKey, label: month }); }));
      if (!result.length) MONTHS.forEach((month, index) => { const baseKey = `unbudgeted:procurement:${year}:${index}`; result.push({ baseKey, budget: 0, cbsBudgets: { "هزینه واقعی خارج از بودجه": 0 }, cbsTitles: ["هزینه واقعی خارج از بودجه"], key: baseKey, label: month }); });
    } else if (section === "construction") {
      budget.constructionContractors.forEach((contractor) => { const definedTitles = uniqueTitles(contractor.years); contractor.years.filter((row) => row.year === year).forEach((row) => MONTHS.forEach((month, index) => { const baseKey = `construction:${contractor.id}:${row.id}:${index}`; const details = row.monthlyDetails?.[index] ?? []; const titles = definedTitles.length ? definedTitles : ["هزینه واقعی خارج از بودجه"]; const cbsBudgets = Object.fromEntries(titles.map((title) => [title, definedTitles.length ? details.filter((detail) => detail.title.trim() === title).reduce((sum, detail) => sum + parseNumber(detail.amount), 0) : parseNumber(row.monthlyAmounts[index])])); result.push({ baseKey, budget: parseNumber(row.monthlyAmounts[index]), cbsBudgets, cbsTitles: titles, key: baseKey, label: `${contractor.name || "پیمانکار بدون نام"} ـ ${month}` }); })); });
    } else {
      budget.otherCosts.filter((row) => row.year === year).forEach((row) => result.push({ budget: parseNumber(row.amount), key: `other:${row.id}`, label: row.title || "سایر هزینه‌ها" }));
    }
    if (!result.length) MONTHS.forEach((month, index) => { const baseKey = `unbudgeted:${section}:${year}:${index}`; result.push({ baseKey, budget: 0, cbsBudgets: { "هزینه واقعی خارج از بودجه": 0 }, cbsTitles: ["هزینه واقعی خارج از بودجه"], key: baseKey, label: month }); });
    return result;
  }

  const [activeActualMonth, setActiveActualMonth] = useState<ReturnType<typeof getItems>[number] | null>(null);
  const itemActualTotal = (item: ReturnType<typeof getItems>[number]) => item.cbsTitles?.length && item.baseKey ? item.cbsTitles.reduce((sum, title) => sum + parseNumber(costs[cbsKey(item.baseKey!, title)]), parseNumber(costs[item.baseKey])) : parseNumber(costs[item.key]);
  const actualTotal = (section: Exclude<BreakdownSection, "projectTotal">, year?: string) => (year ? getItems(section, year) : years.flatMap((itemYear) => getItems(section, itemYear))).reduce((sum, item) => sum + itemActualTotal(item), 0);
  const budgetDeviation = (section: Exclude<BreakdownSection, "projectTotal">, year?: string) => Math.max(0, actualTotal(section, year) - (year ? sectionYearTotal(budget, section, year) : sectionTotal(budget, section)));
  const yearState = (section: Exclude<BreakdownSection, "projectTotal">, year: string) => {
    const budgetTotal = sectionYearTotal(budget, section, year);
    const spentTotal = actualTotal(section, year);
    return budgetDeviation(section, year) > 0 ? "deviation" : spentTotal > 0 ? "actual" : budgetTotal > 0 ? "pending" : "empty";
  };
  const items = activeSection === "projectTotal" ? [] : getItems(activeSection, activeYear);
  const validKeys = new Set(summarySections.flatMap((section) => years.flatMap((year) => getItems(section.id, year).flatMap((item) => item.cbsTitles?.length && item.baseKey ? [item.baseKey, ...item.cbsTitles.map((title) => cbsKey(item.baseKey!, title))] : [item.key]))));
  const validCosts = Object.fromEntries(Object.entries(costs).filter(([key]) => validKeys.has(key)));
  const totalActual = Object.values(validCosts).reduce((sum, value) => sum + parseNumber(value), 0);
  const actualMonthRows = (item: ReturnType<typeof getItems>[number]) => {
    const rows = (item.cbsTitles ?? []).filter((title) => parseNumber(costs[cbsKey(item.baseKey!, title)]) !== 0).map((title) => ({ amount: costs[cbsKey(item.baseKey!, title)], id: createId(), title }));
    if (!rows.length && item.baseKey && parseNumber(costs[item.baseKey]) !== 0 && item.cbsTitles?.[0]) rows.push({ amount: costs[item.baseKey], id: createId(), title: item.cbsTitles[0] });
    return rows;
  };

  return <div aria-modal="true" className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-3" dir="rtl" role="dialog"><div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#101c2d]">
    <div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="text-lg font-black text-slate-900 dark:text-white">ثبت هزینه واقعی بودجه ریالی</h2><p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">بودجه مصوب خواندنی است؛ هزینه واقعی را در ستون مقابل وارد کنید.</p></div><button className="text-sm font-black text-slate-500" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">بستن</button></div>
    <div className="mb-4 md:hidden"><label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">بخش</span><select className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-black text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-white" onChange={(event) => setActiveSection(event.target.value as BreakdownSection)} value={activeSection}>{sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}</select></label></div><div aria-label="بخش‌های هزینه واقعی" className="mb-4 hidden gap-2 md:grid" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }} role="tablist">{sections.map((section) => { const budgetAmount = section.id === "projectTotal" ? breakdownTotal(budget, projectType) : sectionTotal(budget, section.id); const actualAmount = section.id === "projectTotal" ? totalActual : actualTotal(section.id); const deviation = Math.max(0, actualAmount - budgetAmount); const remaining = Math.max(0, budgetAmount - actualAmount); return <button aria-selected={activeSection === section.id} className={`grid min-h-[104px] min-w-0 content-center gap-1 rounded-xl border px-3 py-2.5 text-sm font-black transition ${activeSection === section.id ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-white"}`} key={section.id} onClick={() => setActiveSection(section.id)} role="tab" type="button"><span>{section.label}</span><span className="min-w-0 whitespace-nowrap text-[10px] text-emerald-700 dark:text-emerald-300">بودجه: <bdi>{budgetAmount.toLocaleString("fa-IR")} ریال</bdi></span><span className="min-w-0 whitespace-nowrap text-[10px] text-slate-600 dark:text-slate-300">واقعی: <bdi>{actualAmount.toLocaleString("fa-IR")} ریال</bdi></span><span className={`min-w-0 whitespace-nowrap text-[10px] ${deviation > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-300"}`}>{deviation > 0 ? "انحراف از بودجه" : "باقیمانده بودجه"}: <bdi>{(deviation > 0 ? deviation : remaining).toLocaleString("fa-IR")} ریال</bdi></span></button>; })}</div>
    {activeSection !== "projectTotal" ? <><div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400" aria-label="راهنمای وضعیت سال‌ها"><span>راهنما:</span><span className="flex items-center gap-1"><i className="h-3 w-6 shrink-0 rounded-[2px] border border-dashed border-rose-500 bg-rose-50 dark:bg-rose-500/10" />انحراف از بودجه</span><span className="flex items-center gap-1"><i className="h-3 w-6 shrink-0 rounded-[2px] border border-emerald-500 bg-white dark:bg-[#132136]" />هزینه واقعی ثبت شده و انحراف ندارد</span><span className="flex items-center gap-1"><i className="h-3 w-6 shrink-0 rounded-[2px] border border-dashed border-amber-400 bg-amber-50 dark:bg-amber-500/10" />بودجه تعریف شده است، هزینه واقعی ثبت نشده است</span><span className="flex items-center gap-1"><i className="h-3 w-6 shrink-0 rounded-[2px] border border-dashed border-slate-400 bg-slate-100 dark:bg-slate-800" />بودجه‌ای تعریف نشده است</span></div><div className="mb-4 md:hidden"><label className="grid gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">سال</span><select className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-black text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-white" onChange={(event) => setActiveYear(event.target.value)} value={activeYear}>{years.map((year) => { const state = yearState(activeSection, year); return <option key={year} value={year}>{year} — {state === "deviation" ? "انحراف از بودجه" : state === "actual" ? "هزینه واقعی ثبت شده و انحراف ندارد" : state === "pending" ? "هزینه واقعی ثبت نشده است" : "بودجه‌ای تعریف نشده است"}</option>; })}</select></label><div className="mt-2 text-sm font-black text-rose-600 dark:text-rose-400">جمع واقعی سال: <span dir="ltr">{actualTotal(activeSection, activeYear).toLocaleString("fa-IR")} ریال</span></div></div><div className="mb-4 hidden flex-wrap gap-2 md:flex">{years.map((year) => { const state = yearState(activeSection, year); return <button aria-label={`${year}، ${state === "deviation" ? "انحراف از بودجه" : state === "actual" ? "هزینه واقعی ثبت شده و انحراف ندارد" : state === "pending" ? "بودجه تعریف شده است و هزینه واقعی ثبت نشده است" : "بودجه‌ای تعریف نشده است"}`} className={`grid min-w-[92px] gap-0.5 rounded-lg border px-3 py-1.5 text-sm font-black transition ${activeYear === year ? (state === "deviation" ? "border-dashed border-rose-500 bg-rose-50 text-rose-700 ring-1 ring-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300" : state === "actual" ? "border-emerald-500 bg-emerald-600 text-white" : state === "pending" ? "border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" : "border-slate-400 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300") : state === "deviation" ? "border-dashed border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" : state === "actual" ? "border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50 dark:bg-[#132136] dark:text-emerald-300 dark:hover:bg-emerald-500/10" : state === "pending" ? "border-dashed border-amber-300 bg-amber-50/60 text-amber-700 hover:border-amber-400 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-300" : "border-dashed border-slate-300 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-500"}`} key={year} onClick={() => setActiveYear(year)} title={state === "deviation" ? `مجموع هزینه واقعی سال ${year} از بودجه بیشتر است؛ انحراف ${budgetDeviation(activeSection, year).toLocaleString("fa-IR")} ریال` : state === "actual" ? `سال ${year} هزینه واقعی ثبت شده و انحراف ندارد` : state === "pending" ? `برای سال ${year} بودجه تعریف شده است اما هزینه واقعی ثبت نشده است` : `برای سال ${year} بودجه‌ای تعریف نشده است`} type="button"><span>{year}</span></button>; })}</div>{budgetDeviation(activeSection, activeYear) > 0 ? <div className="mb-4 text-sm font-black text-rose-600 dark:text-rose-400">انحراف از بودجه: <span dir="ltr">{budgetDeviation(activeSection, activeYear).toLocaleString("fa-IR")} ریال</span></div> : null}{(activeSection === "engineering" || activeSection === "procurement" || activeSection === "construction" || activeSection === "otherCosts") && sectionYearTotal(budget, activeSection, activeYear) === 0 ? <label className="mb-4 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-sm font-black text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-300"><input className="h-4 w-4 accent-emerald-600" checked={enabledUnbudgetedActualYears.has(`${activeSection}:${activeYear}`) || actualTotal(activeSection, activeYear) > 0} onChange={(event) => { if (!event.target.checked && actualTotal(activeSection, activeYear) > 0) { setIsUnbudgetedActualWarningOpen(true); return; } setEnabledUnbudgetedActualYears((current) => { const next = new Set(current); const key = `${activeSection}:${activeYear}`; if (event.target.checked) next.add(key); else next.delete(key); return next; }); }} type="checkbox" /><span>می‌خواهم برای این سال هزینه واقعی ثبت کنم</span></label> : null}</> : null}
    {activeSection === "projectTotal" ? <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#132136]"><table className="w-full table-fixed border-collapse text-center text-[clamp(11px,0.85vw,14px)]"><thead className="bg-slate-100 font-black text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr><th className="w-[15%] border-l border-slate-200 px-2 py-3 dark:border-slate-700">بخش</th><th className="w-[7%] border-l border-slate-200 px-1 py-3 dark:border-slate-700">نوع</th>{years.map((year) => <th className="border-l border-slate-200 px-1 py-3 dark:border-slate-700" key={year}>{year}</th>)}<th className="w-[16%] border-l border-slate-200 bg-slate-100 px-2 py-3 text-sm font-black text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">مجموع بخش</th></tr></thead><tbody>{summarySections.map((section, index) => [<tr className={`${index % 2 === 0 ? "bg-white dark:bg-[#132136]" : "bg-slate-50/70 dark:bg-slate-800/40"} font-black text-slate-700 dark:text-slate-200`} key={`${section.id}-budget`}><th className="border-l border-t border-slate-300 px-2 py-3 text-right text-sm text-slate-800 dark:border-slate-600 dark:text-slate-100" rowSpan={2}>{section.label}</th><th className="border-l border-t border-slate-300 px-1 py-2 text-slate-500 dark:border-slate-600 dark:text-slate-400">بودجه</th>{years.map((year) => <td className="break-all border-l border-t border-slate-300 px-1 py-2 text-xs font-black leading-5 dark:border-slate-600 md:text-sm" dir="ltr" key={year}>{sectionYearTotal(budget, section.id, year).toLocaleString("fa-IR")} ریال</td>)}<td className="break-all border-l border-t border-slate-300 bg-transparent px-2 py-2 text-sm font-black leading-5 text-emerald-700 dark:border-slate-600 dark:text-emerald-300 md:text-base" dir="ltr">{sectionTotal(budget, section.id).toLocaleString("fa-IR")} ریال</td></tr>,<tr className={`${index % 2 === 0 ? "bg-white dark:bg-[#132136]" : "bg-slate-50/70 dark:bg-slate-800/40"} font-black text-amber-700 dark:text-amber-300`} key={`${section.id}-actual`}><th className="border-l border-t border-slate-300 px-1 py-2 dark:border-slate-600">واقعی</th>{years.map((year) => <td className="break-all border-l border-t border-slate-300 px-1 py-2 text-xs font-black leading-5 dark:border-slate-600 md:text-sm" dir="ltr" key={year}>{actualTotal(section.id, year).toLocaleString("fa-IR")} ریال{budgetDeviation(section.id, year) > 0 ? <span className="mt-1 block text-[10px] text-rose-600 dark:text-rose-400">انحراف: {budgetDeviation(section.id, year).toLocaleString("fa-IR")} ریال</span> : null}</td>)}<td className="break-all border-l border-t border-slate-300 bg-transparent px-2 py-2 text-sm font-black leading-5 text-rose-600 dark:border-slate-600 dark:text-rose-400 md:text-base" dir="ltr">{actualTotal(section.id).toLocaleString("fa-IR")} ریال{budgetDeviation(section.id) > 0 ? <span className="mt-1 block text-[10px]">انحراف: {budgetDeviation(section.id).toLocaleString("fa-IR")} ریال</span> : null}</td></tr>])}</tbody><tfoot>{[<tr className="bg-white font-black text-slate-700 dark:bg-[#132136] dark:text-slate-200" key="total-budget"><th className="border-l border-t border-slate-300 px-2 py-3 text-right text-sm dark:border-slate-600" rowSpan={2}>مجموع کل</th><th className="border-l border-t border-slate-300 px-1 py-2 text-emerald-700 dark:border-slate-600 dark:text-emerald-300">بودجه</th>{years.map((year) => <td className="break-all border-l border-t border-slate-300 px-1 py-2 text-sm font-black leading-5 text-emerald-700 dark:border-slate-600 dark:text-emerald-300 md:text-base" dir="ltr" key={year}>{breakdownYearTotal(budget, projectType, year).toLocaleString("fa-IR")} ریال</td>)}<td className="break-all border-t border-slate-300 px-2 py-2 text-sm font-black leading-5 text-emerald-700 dark:border-slate-600 dark:text-emerald-300 md:text-base" dir="ltr">{breakdownTotal(budget, projectType).toLocaleString("fa-IR")} ریال</td></tr>,<tr className="bg-white font-black text-slate-700 dark:bg-[#132136] dark:text-slate-200" key="total-actual"><th className="border-l border-t border-slate-300 px-1 py-2 text-rose-600 dark:border-slate-600 dark:text-rose-400">واقعی</th>{years.map((year) => <td className="break-all border-l border-t border-slate-300 px-1 py-2 text-sm font-black leading-5 text-rose-600 dark:border-slate-600 dark:text-rose-400 md:text-base" dir="ltr" key={year}>{summarySections.reduce((sum, section) => sum + actualTotal(section.id, year), 0).toLocaleString("fa-IR")} ریال{Math.max(0, summarySections.reduce((sum, section) => sum + actualTotal(section.id, year), 0) - breakdownYearTotal(budget, projectType, year)) > 0 ? <span className="mt-1 block text-[10px]">انحراف: {Math.max(0, summarySections.reduce((sum, section) => sum + actualTotal(section.id, year), 0) - breakdownYearTotal(budget, projectType, year)).toLocaleString("fa-IR")} ریال</span> : null}</td>)}<td className="break-all border-t border-slate-300 px-2 py-2 text-base font-black leading-5 text-rose-600 dark:border-slate-600 dark:text-rose-400 md:text-lg" dir="ltr">{totalActual.toLocaleString("fa-IR")} ریال{Math.max(0, totalActual - breakdownTotal(budget, projectType)) > 0 ? <span className="mt-1 block text-[10px]">انحراف: {Math.max(0, totalActual - breakdownTotal(budget, projectType)).toLocaleString("fa-IR")} ریال</span> : null}</td></tr>]}</tfoot></table></div> : <>{(activeSection === "engineering" || activeSection === "procurement" || activeSection === "construction" || activeSection === "otherCosts") && sectionYearTotal(budget, activeSection, activeYear) === 0 && !enabledUnbudgetedActualYears.has(`${activeSection}:${activeYear}`) && actualTotal(activeSection, activeYear) === 0 ? <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:text-slate-400">برای فعال‌شدن فیلدهای هزینه، گزینه «می‌خواهم برای این سال هزینه واقعی ثبت کنم» را انتخاب کنید.</div> : activeSection === "construction" ? <div className="grid gap-3">{budget.constructionContractors.map((contractor) => { const contractorItems = getItems("construction", activeYear).filter((item) => item.key.startsWith(`construction:${contractor.id}:`)); const isOpen = openContractors.has(contractor.id); const contractorBudget = contractorItems.reduce((sum, item) => sum + item.budget, 0); const contractorActual = contractorItems.reduce((sum, item) => sum + itemActualTotal(item), 0); return <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700" key={contractor.id}><button aria-expanded={isOpen} className="flex w-full items-center justify-between gap-3 bg-slate-50 p-3 text-right dark:bg-slate-800/40" onClick={() => setOpenContractors((current) => { const next = new Set(current); if (next.has(contractor.id)) next.delete(contractor.id); else next.add(contractor.id); return next; })} type="button"><span className="min-w-0 text-sm font-black text-slate-800 dark:text-slate-100">{contractor.name || "پیمانکار بدون نام"}</span><span className="flex items-center gap-3 text-[11px] font-bold"><span className="text-emerald-700 dark:text-emerald-300">بودجه: <bdi>{contractorBudget.toLocaleString("fa-IR")} ریال</bdi></span><span className="text-rose-600 dark:text-rose-400">واقعی: <bdi>{contractorActual.toLocaleString("fa-IR")} ریال</bdi></span><span aria-hidden="true" className={`text-lg text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}>⌄</span></span></button>{isOpen ? <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4">{contractorItems.map((item) => <div className={item.baseKey ? "grid grid-cols-2 gap-3" : "grid items-start gap-3 rounded-xl border border-slate-200 p-3 md:grid-cols-2 dark:border-slate-700"} key={item.key}>{item.cbsTitles?.length && item.baseKey ? <><span className="col-span-2 text-xs font-bold text-slate-500 dark:text-slate-400">{item.label.split(" ـ ").at(-1)} (دوره‌ای)</span><button className="grid min-h-[84px] w-full gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-right transition hover:border-emerald-400 col-span-2 dark:border-slate-700 dark:bg-slate-800" onClick={() => setActiveActualMonth(item)} type="button"><span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">بودجه مصوب: <bdi>{item.budget.toLocaleString("fa-IR")} ریال</bdi></span><span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">هزینه واقعی: <bdi>{itemActualTotal(item).toLocaleString("fa-IR")} ریال</bdi></span></button></> : <>{item.baseKey ? <span className="col-span-2 text-xs font-bold text-slate-500 dark:text-slate-400">{item.label.split(" ـ ").at(-1)} (دوره‌ای)</span> : null}<div className="grid content-start gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">{item.baseKey ? "بودجه مصوب" : `${item.label.split(" ـ ").at(-1)} ـ بودجه مصوب`}</span><div className="flex h-10 items-center rounded-lg bg-slate-100 px-3 text-sm font-black text-slate-800 dark:bg-slate-800 dark:text-slate-100" dir="ltr">{item.budget.toLocaleString("fa-IR")} ریال</div></div><div className="grid content-start gap-1"><BreakdownNumberInput label="هزینه واقعی" onChange={(actual) => setCosts({ ...costs, [item.key]: actual })} unit="ریال" value={costs[item.key] ?? ""} />{parseNumber(costs[item.key]) > item.budget ? <span className="text-xs font-black text-rose-600 dark:text-rose-400">انحراف از بودجه: <bdi>{(parseNumber(costs[item.key]) - item.budget).toLocaleString("fa-IR")} ریال</bdi></span> : null}</div></>}</div>)}{!contractorItems.length ? <div className="text-sm font-bold text-slate-500 dark:text-slate-400">برای این پیمانکار در سال انتخاب‌شده بودجه‌ای تعریف نشده است.</div> : null}</div> : null}</div>; })}{items.filter((item) => item.key.startsWith("unbudgeted:")).map((item) => <div className="grid grid-cols-2 gap-3" key={item.key}><span className="col-span-2 text-xs font-bold text-slate-500 dark:text-slate-400">{item.label} (دوره‌ای)</span><div className="grid content-start gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">بودجه مصوب</span><div className="flex h-10 items-center rounded-lg bg-slate-100 px-3 text-sm font-black text-slate-800 dark:bg-slate-800 dark:text-slate-100" dir="ltr">۰ ریال</div></div><div className="grid content-start gap-1"><BreakdownNumberInput label="هزینه واقعی" onChange={(actual) => setCosts({ ...costs, [item.key]: actual })} unit="ریال" value={costs[item.key] ?? ""} />{parseNumber(costs[item.key]) > 0 ? <span className="text-xs font-black text-rose-600 dark:text-rose-400">انحراف از بودجه: <bdi>{parseNumber(costs[item.key]).toLocaleString("fa-IR")} ریال</bdi></span> : null}</div></div>)}{!budget.constructionContractors.length ? <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:text-slate-400">پیمانکاری تعریف نشده است.</div> : null}</div> : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{items.map((item) => <div className={item.baseKey ? "grid grid-cols-2 gap-3" : "grid items-start gap-3 rounded-xl border border-slate-200 p-3 md:grid-cols-2 dark:border-slate-700"} key={item.key}>{item.cbsTitles?.length && item.baseKey ? <><span className="col-span-2 text-xs font-bold text-slate-500 dark:text-slate-400">{item.label.split(" ـ ").at(-1)} (دوره‌ای)</span><button className="grid min-h-[84px] w-full gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-right transition hover:border-emerald-400 col-span-2 dark:border-slate-700 dark:bg-slate-800" onClick={() => setActiveActualMonth(item)} type="button"><span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">بودجه مصوب: <bdi>{item.budget.toLocaleString("fa-IR")} ریال</bdi></span><span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">هزینه واقعی: <bdi>{itemActualTotal(item).toLocaleString("fa-IR")} ریال</bdi></span></button></> : <>{item.baseKey ? <span className="col-span-2 text-xs font-bold text-slate-500 dark:text-slate-400">{item.label} (دوره‌ای)</span> : null}<div className="grid content-start gap-1"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">{item.baseKey ? "بودجه مصوب" : `${item.label} ـ بودجه مصوب`}</span><div className="flex h-10 items-center rounded-lg bg-slate-100 px-3 text-sm font-black text-slate-800 dark:bg-slate-800 dark:text-slate-100" dir="ltr">{item.budget.toLocaleString("fa-IR")} ریال</div></div><div className="grid content-start gap-1"><BreakdownNumberInput label="هزینه واقعی" onChange={(actual) => setCosts({ ...costs, [item.key]: actual })} unit="ریال" value={costs[item.key] ?? ""} />{parseNumber(costs[item.key]) > item.budget ? <span className="text-xs font-black text-rose-600 dark:text-rose-400">انحراف از بودجه: <bdi>{(parseNumber(costs[item.key]) - item.budget).toLocaleString("fa-IR")} ریال</bdi></span> : null}</div></>}</div>)}{!items.length ? <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:text-slate-400">برای این بخش و سال بودجه ریالی ثبت نشده است.</div> : null}</div>}</>}
    {activeActualMonth?.baseKey && activeActualMonth.cbsBudgets ? <ActualMonthlyBreakdownModal budgets={activeActualMonth.cbsBudgets} initialRows={actualMonthRows(activeActualMonth)} month={activeActualMonth.label.split(" ـ ").at(-1) ?? activeActualMonth.label} onClose={() => setActiveActualMonth(null)} onSave={(rows) => { const prefix = `${activeActualMonth.baseKey}::cbs::`; setCosts((current) => { const next = Object.fromEntries(Object.entries(current).filter(([key]) => key !== activeActualMonth.baseKey && !key.startsWith(prefix))); rows.forEach((row) => { next[cbsKey(activeActualMonth.baseKey!, row.title)] = row.amount; }); return next; }); setActiveActualMonth(null); }} /> : null}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700"><div className="text-base font-black text-emerald-700 dark:text-emerald-300">مجموع هزینه واقعی: <span dir="ltr">{totalActual.toLocaleString("en-US")} ریال</span></div><div className="flex gap-2"><button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">انصراف</button><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white" onClick={() => onSave(validCosts)} type="button">ثبت هزینه واقعی</button></div></div>
    <ConfirmModal cancelLabel="متوجه شدم" confirmLabel="" description="برای این سال هزینه ثبت شده و این گزینه قابل غیرفعال‌کردن نیست. لطفاً ابتدا هزینه‌های ثبت‌شده را حذف نمایید." isDanger isOpen={isUnbudgetedActualWarningOpen} onCancel={() => setIsUnbudgetedActualWarningOpen(false)} title="امکان غیرفعال‌کردن وجود ندارد" />
  </div></div>;
}

export function BudgetingProjectForm({ calculatorState, draft, engineeringHourlyRates, finalizedProject, onCalculatorStateChange, patchDraft, validation }: BudgetingProjectFormProps) {
  const [openBreakdown, setOpenBreakdown] = useState<"rial" | "foreign" | null>(null);
  const [isActualBreakdownOpen, setIsActualBreakdownOpen] = useState(false);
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
  const totalConsumedIndex = draft.dashboard.actualCosts.length;
  const finalizedVisibleBudgetRows = isRialOnly ? finalizedProject.dashboard.budgetRows.slice(0, 1) : finalizedProject.dashboard.budgetRows;
  const finalizedBudgetInfoRows: PairRow[] = [finalizedProject.dashboard.budgetEquivalent, ...finalizedVisibleBudgetRows, finalizedProject.dashboard.budgetRemaining];
  const finalizedBudgetConsumedRows = [...finalizedProject.dashboard.actualCosts, finalizedProject.dashboard.costRows[0]];
  const budgetingCalculatorOptions = [
    { key: "budgetEquivalent", label: draft.dashboard.budgetEquivalent[0], value: formatRialText(budgetTotal) },
    { key: "budgetRemaining", label: draft.dashboard.budgetRemaining[0], value: formatRialText(budgetRemaining) },
    ...visibleBudgetRows.map(([label, value], index) => ({ key: `budgetRows.${index}`, label: index === 1 ? budgetCurrencyLabel : label, value })),
    ...budgetConsumedRows.map(([label, value], index) => ({ key: `budgetConsumed.${index}`, label, value })),
  ].filter((option) => option.label);

  return (
    <div className="grid gap-5">
      <FinancialCalculator manualInput onStateChange={onCalculatorStateChange} options={budgetingCalculatorOptions} state={calculatorState} />
      <NumericPairEditor getError={(index) => index > 0 && index <= visibleBudgetRows.length ? validation.pairErrors[`budgetRows.${index - 1}`] : undefined} getFormula={(index) => index === 0 ? (isRialOnly ? "معادل ریالی کل بودجه = بودجه ریالی" : "معادل ریالی کل بودجه = بودجه ریالی + (بودجه ارزی × نرخ تبدیل)") : index === 1 ? "بودجه ریالی = مجموع بودجه سالانه بخش‌های فعال بر اساس نوع پروژه" : index === 2 && !isRialOnly ? "بودجه ارزی = مجموع بودجه سالانه بخش‌های فعال بر اساس نوع پروژه" : index === visibleBudgetRows.length + 1 ? "باقی‌مانده بودجه = معادل ریالی کل بودجه - هزینه انجام شده کل" : undefined} getLabel={(label, index) => (index === 2 && !isRialOnly ? budgetCurrencyLabel : label)} getReadOnly={(index) => index === 0 || index === 1 || (index === 2 && !isRialOnly) || index === visibleBudgetRows.length + 1} getUnit={(label, index) => { if (index === 0 || index === visibleBudgetRows.length + 1) return ""; if (index === 2 && !isRialOnly) return currencyType; return "ریال"; }} onChange={(rows) => patchDraft((next) => { const nextBudgetRows = [...next.dashboard.budgetRows]; rows.slice(1, 1 + visibleBudgetRows.length).forEach((row, index) => { nextBudgetRows[index] = row; }); next.dashboard.budgetRows = nextBudgetRows; if (isRialOnlyProject(next)) { if (next.dashboard.budgetRows[1]) next.dashboard.budgetRows[1][1] = "0"; if (next.dashboard.budgetRows[2]) next.dashboard.budgetRows[2][1] = "0"; } const nextBudgetTotal = projectBudget(next); next.dashboard.budgetEquivalent[1] = formatRialText(nextBudgetTotal); next.dashboard.budgetRemaining[1] = formatRialText(nextBudgetTotal - parseNumber(next.dashboard.costRows[0]?.[1])); })} previousRows={finalizedBudgetInfoRows} renderAddon={(index) => index === 0 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({budgetOperandText})</div> : index === 1 ? <button className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-black text-white" onClick={() => setOpenBreakdown("rial")} type="button">ثبت شکست بودجه</button> : index === 2 && !isRialOnly ? <button className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-black text-white" onClick={() => setOpenBreakdown("foreign")} type="button">ثبت شکست بودجه</button> : index === visibleBudgetRows.length + 1 ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400" dir="ltr">({budgetRemainingOperandText})</div> : null} rows={budgetInfoRows} title="اطلاعات بودجه" />
      <NumericPairEditor getError={(index) => index < totalConsumedIndex ? validation.pairErrors[`actualCosts.${index}`] : validation.pairErrors["costRows.0"]} getReadOnly={(index) => index === totalConsumedIndex} getUnit={() => "ریال"} onChange={(rows) => patchDraft((next) => { next.dashboard.actualCosts = rows.slice(0, totalConsumedIndex); })} previousRows={finalizedBudgetConsumedRows} renderAddon={(index) => index === totalConsumedIndex ? <button className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-black text-white" onClick={() => setIsActualBreakdownOpen(true)} type="button">ثبت هزینه واقعی</button> : null} rows={budgetConsumedRows} title="بودجه مصرف شده" />
      {openBreakdown ? <BudgetBreakdownModal currency={openBreakdown} engineeringHourlyRates={engineeringHourlyRates} initialValue={draft.dashboard.budgetBreakdowns?.[openBreakdown]} onClose={() => setOpenBreakdown(null)} onSave={(breakdown) => { patchDraft((next) => { next.dashboard.budgetBreakdowns = { ...next.dashboard.budgetBreakdowns, [openBreakdown]: breakdown }; const budgetIndex = openBreakdown === "rial" ? 0 : 1; const total = breakdownTotal(breakdown, next.projectType ?? ""); if (next.dashboard.budgetRows[budgetIndex]) next.dashboard.budgetRows[budgetIndex][1] = String(total); applyDefinedBudgetSummary(next); const nextBudgetTotal = projectBudget(next); next.dashboard.budgetEquivalent[1] = formatRialText(nextBudgetTotal); next.dashboard.budgetRemaining[1] = formatRialText(nextBudgetTotal - parseNumber(next.dashboard.costRows[0]?.[1])); }); setOpenBreakdown(null); }} projectType={draft.projectType ?? ""} /> : null}
      {isActualBreakdownOpen ? <ActualBudgetBreakdownModal budget={draft.dashboard.budgetBreakdowns?.rial ?? emptyBreakdown()} initialCosts={draft.dashboard.budgetActualCosts} onClose={() => setIsActualBreakdownOpen(false)} onSave={(costs) => { patchDraft((next) => { next.dashboard.budgetActualCosts = costs; const total = Object.values(costs).reduce((sum, value) => sum + parseNumber(value), 0); if (next.dashboard.costRows[0]) next.dashboard.costRows[0][1] = formatRialText(total); next.dashboard.budgetRemaining[1] = formatRialText(projectBudget(next) - total); }); setIsActualBreakdownOpen(false); }} projectType={draft.projectType ?? ""} /> : null}
    </div>
  );
}
