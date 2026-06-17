import { TrendIcon } from "../icons";
import { Card } from "../ui/Card";
import { formatDashboardDisplayValue } from "../../utils/common";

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
        <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">پیشرفت فیزیکی پروژه</h2>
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
    <div className="flex flex-col gap-1">
      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{label}</span>
      <span className={`text-sm font-black ${highlight ? "text-emerald-600 dark:text-emerald-300" : "text-slate-700 dark:text-slate-100"}`}>{formatDashboardDisplayValue(value)}</span>
    </div>
  );
}
