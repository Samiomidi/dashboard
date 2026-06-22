import { formatDashboardDisplayValue, splitFormattedValueAndUnit } from "../../utils/common";

export function DataRow({ label, value, compact = false, icon = null, splitUnit = false, unit: unitOverride = "" }) {
  const formattedValue = formatDashboardDisplayValue(value);
  const { main, unit: parsedUnit } = splitFormattedValueAndUnit(formattedValue);
  const unit = unitOverride || parsedUnit;

  return (
    <div className={`flex items-start justify-between gap-2.5 py-1 ${compact ? "min-h-12" : ""}`}>
      <span className={compact ? "flex min-w-0 items-center gap-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400" : "flex min-w-0 items-center gap-2 text-sm leading-6 text-slate-600 dark:text-slate-400"}>
        {icon}
        <span className={compact ? "min-w-0 whitespace-nowrap" : "min-w-0"}>{label}</span>
      </span>
      <span className={compact ? "shrink-0 whitespace-nowrap text-left text-xs font-black leading-5 text-slate-900 dark:text-slate-100" : "shrink-0 text-left text-sm font-black leading-6 text-slate-900 dark:text-slate-100"}>
        {splitUnit ? <><span className="block">{main}</span>{unit ? <span className="block text-[10px] font-normal text-slate-400 dark:text-slate-500">{unit}</span> : null}</> : formattedValue}
      </span>
    </div>
  );
}
