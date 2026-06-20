import { TrendIcon } from "../icons";
import { Card } from "../ui/Card";
import { formatDashboardDisplayValue } from "../../utils/common";

const PROGRESS_FORMULAS: Record<string, string> = {
  "پیشرفت فیزیکی پروژه": "پیشرفت فیزیکی = آخرین مقدار معتبر دیتاست «واقعی» در جدول S-Curve",
  مدارک: "مدارک = آخرین مقدار معتبر دیتاست «مدارک» در جدول S-Curve",
  "صرف شده": "صرف شده = آخرین مقدار معتبر دیتاست «صرف شده» در جدول S-Curve",
  برنامه: "برنامه = آخرین مقدار معتبر دیتاست «برنامه» در جدول S-Curve",
};

function FormulaTooltip({ formula, title }: { formula: string; title: string }) {
  return (
    <span className="group relative inline-flex items-center">
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-black text-slate-700 dark:bg-slate-700 dark:text-slate-100">؟</span>
      <span className="pointer-events-none absolute bottom-[calc(100%+0.7rem)] left-1/2 z-40 w-72 -translate-x-1/2 rounded-2xl border border-amber-200 bg-white p-3 text-right text-[11px] font-bold leading-6 text-slate-700 opacity-0 shadow-2xl shadow-slate-950/15 transition duration-200 group-hover:opacity-100 dark:border-amber-400/30 dark:bg-[#101c2d] dark:text-slate-200">
        <span className="mb-1 block text-xs font-black text-amber-700 dark:text-amber-300">فرمول {title}</span>
        <span>{formula}</span>
        <span className="mt-2 block text-slate-500 dark:text-slate-400">همه مقادیر این کارت به‌صورت درصدی نمایش داده می‌شوند.</span>
        <span className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-amber-200 bg-white dark:border-amber-400/30 dark:bg-[#101c2d]" />
      </span>
    </span>
  );
}

export function ProgressCard({ progress }) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const percent = Number(progress.percent) || 0;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <Card className="flex flex-col items-center justify-center text-center">
      <div className="mb-4 flex flex-col items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-300">
          <TrendIcon className="h-5 w-5" />
        </div>
        <h2 className="flex items-center justify-center gap-2 text-sm font-black text-slate-900 dark:text-slate-100">
          پیشرفت فیزیکی پروژه
          <FormulaTooltip formula={PROGRESS_FORMULAS["پیشرفت فیزیکی پروژه"]} title="پیشرفت فیزیکی پروژه" />
        </h2>
      </div>

      <div className="relative mb-3 h-32 w-32 sm:h-36 sm:w-36">
        <svg className="h-full w-full" viewBox="0 0 120 120">
          <circle cx="60" cy="60" fill="none" r={radius} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="12" />
          <circle
            cx="60"
            cy="60"
            fill="none"
            r={radius}
            stroke="#f59e0b"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            strokeWidth="12"
            transform="rotate(-90 60 60)"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-2xl font-black text-slate-900 dark:text-slate-100">{formatDashboardDisplayValue(`${percent}%`)}</div>
      </div>

      <p className="mb-4 text-xs font-bold text-slate-500 dark:text-slate-400">{progress.subtitle}</p>
      <div className="grid w-full grid-cols-3 gap-3">
        {progress.stats.map((item) => (
          <ProgressStat key={item.label} {...item} />
        ))}
      </div>
    </Card>
  );
}

function ProgressStat({ label, value, highlight }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="flex items-center justify-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
        {label}
        {PROGRESS_FORMULAS[label] ? <FormulaTooltip formula={PROGRESS_FORMULAS[label]} title={label} /> : null}
      </span>
      <span className={`text-sm font-black ${highlight ? "text-emerald-600 dark:text-emerald-300" : "text-slate-700 dark:text-slate-100"}`}>{formatDashboardDisplayValue(value)}</span>
    </div>
  );
}
