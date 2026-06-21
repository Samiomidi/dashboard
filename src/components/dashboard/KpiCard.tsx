import { GaugeChart } from "../charts/GaugeChartV2";
import { Card } from "../ui/Card";

export function KpiCard({ kpis }) {
  return (
    <Card>
      <h2 className="mb-6 text-center text-sm font-extrabold text-slate-800 sm:mb-10 dark:text-slate-100">شاخص‌های کلیدی عملکرد</h2>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {kpis.map((kpi) => (
          <GaugeChart key={kpi.title} {...kpi} />
        ))}
      </div>
    </Card>
  );
}
