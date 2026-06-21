import { BaseChart } from "./BaseChart";
import { FormulaTooltip } from "../ui/FormulaTooltip";
import { formatDashboardDisplayValue, parseNumber } from "../../utils/common";

const KPI_FORMULAS: Record<string, { formula: string; source: string }> = {
  CPI: {
    formula: "CPI = Actual / Spent * 100",
    source: "Actual is the latest valid value from the S-Curve actual dataset. Spent is the latest valid value from the S-Curve spent dataset.",
  },
  SPI: {
    formula: "SPI = Actual / Planned * 100",
    source: "Actual and Planned are read from the latest valid S-Curve values.",
  },
  "تحقق مالی": {
    formula: "Financial Realization = Received / Planned Financial Amount To Date * 100",
    source: "Planned Financial Amount To Date is calculated from the latest Financial Plan value in the S-Curve.",
  },
  مالی: {
    formula: "Financial Realization = Received / Planned Financial Amount To Date * 100",
    source: "Planned Financial Amount To Date is calculated from the latest Financial Plan value in the S-Curve.",
  },
};

function formatKpiPercentValue(value: unknown, percent: unknown) {
  const rawValue = String(value ?? "").trim();
  const hasPercentSign = rawValue.includes("%") || rawValue.includes("٪");
  let numericValue = rawValue ? parseNumber(rawValue) : parseNumber(percent);

  if (!hasPercentSign && Math.abs(numericValue) <= 2) {
    numericValue *= 100;
  }

  const roundedValue =
    Math.abs(numericValue % 1) < 0.01
      ? numericValue.toFixed(0)
      : numericValue.toFixed(1);

  return formatDashboardDisplayValue(`${roundedValue}٪`);
}

export function GaugeChart({ title, value, percent, color }) {
  const tooltip = KPI_FORMULAS[title];
  const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));
  const displayValue = formatKpiPercentValue(value, percent);
  const config = {
    type: "doughnut",
    data: {
      datasets: [{ data: [safePercent, 100 - safePercent], backgroundColor: [color, "#e5e7eb"], borderWidth: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "80%",
      plugins: { legend: { display: false } },
    },
  };

  return (
    <div className="relative flex min-w-0 flex-col items-center gap-2">
      <span className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
        {title}
        {tooltip ? <FormulaTooltip formula={tooltip.formula} source={tooltip.source} title={title} tone="emerald" /> : null}
      </span>
      <div className="relative h-18 w-18 sm:h-20 sm:w-20">
        <BaseChart className="h-full w-full" config={config} />
        <div className="absolute inset-0 flex items-center justify-center text-base font-black text-slate-900 sm:text-lg dark:text-slate-100">{displayValue}</div>
      </div>
    </div>
  );
}
