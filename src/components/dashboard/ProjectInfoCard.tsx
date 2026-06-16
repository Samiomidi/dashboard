import { BuildingIcon, CalendarIcon, DocumentIcon, FolderIcon, TrendIcon, UserIcon } from "../icons";
import { Card } from "../ui/Card";

const infoIcons = [BuildingIcon, FolderIcon, UserIcon, CalendarIcon, CalendarIcon];
const iconTones = [
  "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
];

export function ProjectInfoCard({ info, status }) {
  return (
    <Card>
      <div className="mb-4 flex items-center gap-2">
        <DocumentIcon className="h-5 w-5 text-slate-700 dark:text-emerald-300" />
        <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">اطلاعات تکمیلی پروژه</h2>
      </div>

      <div className="grid gap-4 text-center sm:grid-cols-2 lg:grid-cols-5">
        {info.map(([label, value], index) => {
          const Icon = infoIcons[index] ?? DocumentIcon;

          return (
            <div key={label}>
              <div className="mb-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className={`flex h-5 w-5 items-center justify-center rounded-md ${iconTones[index] ?? iconTones[0]}`}>
                  <Icon className="h-3 w-3" />
                </span>
                {label}
              </div>
              <div className="text-sm font-bold leading-6 text-slate-900 dark:text-slate-100">{value}</div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4 text-center dark:border-slate-800">
        <div className="mb-1 text-xs text-slate-500 dark:text-slate-400">وضعیت پروژه</div>
        <span className="inline-flex items-center gap-2 rounded-full bg-green-100 px-4 py-1 text-xs font-bold text-green-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <TrendIcon className="h-3 w-3" />
          {status}
        </span>
      </div>
    </Card>
  );
}
