import { TrendIcon } from "../icons";
import { FormulaTooltip } from "../ui/FormulaTooltip";
import { Card } from "../ui/Card";
import { formatDashboardDisplayValue } from "../../utils/common";

const PROGRESS_FORMULAS: Record<string, string> = {
  "پیشرفت فیزیکی پروژه": "Physical Progress = latest valid Actual value in S-Curve",
  مدارک: "Documents = latest valid Documents value in S-Curve",
  "هزینه واقعی": "Actual Cost % = Actual Cost Amount / Total Budget * 100",
  برنامه: "Planned = latest valid Planned value in S-Curve",
};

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
          <FormulaTooltip formula={PROGRESS_FORMULAS["پیشرفت فیزیکی پروژه"]} source="این مقدار به‌صورت درصدی نمایش داده می‌شود." title="پیشرفت فیزیکی پروژه" tone="amber" />
        </h2>
      </div>

      <div className="relative mb-3 h-32 w-32 sm:h-36 sm:w-36">
        <svg className="h-full w-full" viewBox="0 0 120 120">
          <circle cx="60" cy="60" fill="none" r={radius} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="12" />
          <circle cx="60" cy="60" fill="none" r={radius} stroke="#f59e0b" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" strokeWidth="12" transform="rotate(-90 60 60)" />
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
        {PROGRESS_FORMULAS[label] ? <FormulaTooltip formula={PROGRESS_FORMULAS[label]} source="این مقدار به‌صورت درصدی نمایش داده می‌شود." title={label} tone="amber" /> : null}
      </span>
      <span className={`text-sm font-black ${highlight ? "text-emerald-600 dark:text-emerald-300" : "text-slate-700 dark:text-slate-100"}`}>{formatDashboardDisplayValue(value)}</span>
    </div>
  );
}
