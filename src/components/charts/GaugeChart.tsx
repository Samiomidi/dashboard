import { BaseChart } from "./BaseChart";
import { formatDashboardDisplayValue } from "../../utils/common";

export function GaugeChart({ title, value, percent, color }) {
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
    <div className="flex min-w-0 flex-col items-center gap-2">
      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{title}</span>
      <div className="relative h-18 w-18 sm:h-20 sm:w-20">
        <BaseChart className="h-full w-full" config={config} />
        <div className="absolute inset-0 flex items-center justify-center text-base font-black text-slate-900 sm:text-lg dark:text-slate-100">{formatDashboardDisplayValue(value)}</div>
      </div>
    </div>
  );
}
