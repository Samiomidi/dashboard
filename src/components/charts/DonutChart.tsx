import { BaseChart } from "./BaseChart";
import { formatDashboardDisplayValue } from "../../utils/common";

function centerPercentPlugin(percent, isDark) {
  return {
    id: `centerPercent-${percent}-${isDark ? "dark" : "light"}`,
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(0);
      const center = meta?.data?.[0];

      if (!center) {
        return;
      }

      ctx.save();
      ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
      ctx.font = "800 24px Vazirmatn, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(formatDashboardDisplayValue(`${percent}%`), center.x, center.y);
      ctx.restore();
    },
  };
}

export function DonutChart({ labels, data, colors, isDark = false }) {
  const total = data.reduce((sum, item) => sum + item, 0);
  const percent = total > 0 ? Math.round((data[0] / total) * 100) : 0;
  const config = {
    type: "doughnut",
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "70%",
      plugins: {
        legend: {
          position: "bottom",
          rtl: true,
          labels: {
            boxWidth: 10,
            color: isDark ? "#cbd5e1" : "#475569",
            font: { family: "Vazirmatn", size: 11 },
          },
        },
      },
    },
    plugins: [centerPercentPlugin(percent, isDark)],
  };

  return <BaseChart className="mx-auto h-52 w-full max-w-72 sm:h-56" config={config} />;
}
