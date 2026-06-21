import { BaseChart } from "./BaseChart";
import { FormulaTooltip } from "../ui/FormulaTooltip";
import { formatDashboardDisplayValue } from "../../utils/common";

const KPI_FORMULAS: Record<string, { formula: string; source: string }> = {
  CPI: {
    formula: "CPI = EV / AC * 100",
    source: "CPI مخفف Cost Performance Index است. EV برابر درصد پیشرفت واقعی ضربدر بودجه کل پروژه است. AC برابر کل هزینه انجام شده تا کنون است. پس CPI یعنی کل ارزش کسب شده تا کنون تقسیم بر کل هزینه تا کنون.",
  },
  SPI: {
    formula: "SPI = EV / PV * 100",
    source: "SPI مخفف Schedule Performance Index است. EV برابر درصد پیشرفت واقعی ضربدر بودجه کل پروژه است. PV برابر درصد پیشرفت برنامه ای ضربدر بودجه کل پروژه است. پس SPI یعنی کل ارزش کسب شده تا کنون تقسیم بر کل ارزش برنامه ریزی شده.",
  },
  مالی: {
    formula: "Financial = Received / Actual Cost * 100",
    source: "شاخص مالی از تقسیم کل پول دریافتی تا کنون بر کل هزینه انجام شده تا کنون محاسبه می شود.",
  },
};

export function GaugeChart({ title, value, percent, color }) {
  const tooltip = KPI_FORMULAS[title];
  const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));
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
        <div className="absolute inset-0 flex items-center justify-center text-base font-black text-slate-900 sm:text-lg dark:text-slate-100">{formatDashboardDisplayValue(value)}</div>
      </div>
    </div>
  );
}
