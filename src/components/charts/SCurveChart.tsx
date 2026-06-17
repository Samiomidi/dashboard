import { BaseChart } from "./BaseChart";
import { formatDashboardDisplayValue } from "../../utils/common";

function lineDataset({ label, data, color }) {
  return {
    label,
    data,
    borderColor: color,
    backgroundColor: "transparent",
    tension: 0.4,
    pointRadius: 3,
    pointHoverRadius: 5,
    pointBackgroundColor: color,
    borderWidth: 2,
  };
}

function chartAreaBackground(color) {
  return {
    id: "chartAreaBackground",
    beforeDraw(chart) {
      const { ctx, chartArea } = chart;

      if (!chartArea) {
        return;
      }

      ctx.save();
      ctx.fillStyle = color;
      ctx.fillRect(chartArea.left, chartArea.top, chartArea.width, chartArea.height);
      ctx.restore();
    },
  };
}

export function SCurveChart({ chart, isDark = false }) {
  const gridColor = isDark ? "rgba(148, 163, 184, 0.16)" : "#f1f5f9";
  const tickColor = isDark ? "#94a3b8" : "#6b7280";
  const chartBackground = isDark ? "#101c2d" : "#ffffff";
  const config = {
    type: "line",
    data: {
      labels: chart.labels,
      datasets: chart.datasets.map(lineDataset),
    },
    options: {
      interaction: { intersect: false, mode: "index" },
      maintainAspectRatio: false,
      responsive: true,
      plugins: {
        legend: {
          align: "center",
          display: true,
          position: "top",
          rtl: true,
          labels: {
            boxHeight: 8,
            boxWidth: 8,
            color: tickColor,
            font: { family: "Vazirmatn", size: 11, weight: 700 },
            padding: 14,
            usePointStyle: true,
          },
        },
      },
      scales: {
        x: {
          border: { display: false },
          grid: { color: gridColor, drawTicks: false },
          ticks: { autoSkip: true, color: tickColor, font: { family: "Vazirmatn", size: 10 }, maxRotation: 0 },
          title: { color: tickColor, display: true, font: { family: "Vazirmatn", size: 11 }, text: "ماه" },
        },
        y: {
          border: { display: false },
          grid: { color: gridColor, drawTicks: false },
          max: 100,
          min: 0,
          ticks: {
            callback: (value) => formatDashboardDisplayValue(`${value}%`),
            color: tickColor,
            font: { family: "Vazirmatn", size: 10 },
          },
          title: { color: tickColor, display: true, font: { family: "Vazirmatn", size: 11 }, text: "درصد پیشرفت" },
        },
      },
    },
    plugins: [chartAreaBackground(chartBackground)],
  };

  return <BaseChart className="h-72 min-h-0 sm:h-80" config={config} />;
}
