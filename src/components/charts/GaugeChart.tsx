import { BaseChart } from "./BaseChart";
import { formatDashboardDisplayValue } from "../../utils/common";

const KPI_FORMULAS: Record<string, { formula: string; source: string }> = {
  CPI: {
    formula: "CPI = آخرین مقدار «صرف شده» در S-Curve ÷ آخرین مقدار «برنامه» در S-Curve × 100",
    source: "این شاخص از آخرین عدد معتبر دیتاست‌های «صرف شده» و «برنامه» در جدول S-Curve محاسبه می‌شود.",
  },
  SPI: {
    formula: "SPI = آخرین مقدار «واقعی» در S-Curve ÷ آخرین مقدار «برنامه» در S-Curve × 100",
    source: "این شاخص از آخرین عدد معتبر دیتاست‌های «واقعی» و «برنامه» در جدول S-Curve محاسبه می‌شود.",
  },
  مالی: {
    formula: "شاخص مالی = دریافتی ÷ کل هزینه × 100",
    source: "دریافتی از ردیف دریافتی و کل هزینه از ردیف کل هزینه در بخش هزینه‌ها و صورت وضعیت‌ها خوانده می‌شود.",
  },
};

export function GaugeChart({ title, value, percent, color }) {
  const tooltip = KPI_FORMULAS[title];
  const config = {
    type: "doughnut",
    data: {
      datasets: [{ data: [percent, 100 - percent], backgroundColor: [color, "#e5e7eb"], borderWidth: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "80%",
      plugins: { legend: { display: false } },
    },
  };

  return (
    <div className="group relative flex min-w-0 flex-col items-center gap-2">
      <span className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
        {title}
        {tooltip ? <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-black text-slate-700 dark:bg-slate-700 dark:text-slate-100">؟</span> : null}
      </span>
      {tooltip ? (
        <div className="pointer-events-none absolute bottom-[calc(100%+0.75rem)] left-1/2 z-40 w-72 -translate-x-1/2 rounded-2xl border border-emerald-200 bg-white p-3 text-right text-[11px] font-bold leading-6 text-slate-700 opacity-0 shadow-2xl shadow-slate-950/15 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 dark:border-emerald-400/30 dark:bg-[#101c2d] dark:text-slate-200">
          <div className="mb-1 text-xs font-black text-emerald-700 dark:text-emerald-300">فرمول محاسبه {title}</div>
          <div>{tooltip.formula}</div>
          <div className="mt-2 text-slate-500 dark:text-slate-400">{tooltip.source}</div>
          <div className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-emerald-200 bg-white dark:border-emerald-400/30 dark:bg-[#101c2d]" />
        </div>
      ) : null}
      <div className="relative h-18 w-18 sm:h-20 sm:w-20">
        <BaseChart className="h-full w-full" config={config} />
        <div className="absolute inset-0 flex items-center justify-center text-base font-black text-slate-900 sm:text-lg dark:text-slate-100">{formatDashboardDisplayValue(value)}</div>
      </div>
    </div>
  );
}
