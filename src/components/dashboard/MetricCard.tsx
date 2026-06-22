import { ClockIcon, DollarIcon, InfoIcon, ReceiptIcon, ScaleIcon, WalletIcon } from "../icons";
import { Card } from "../ui/Card";
import { CardHeader } from "../ui/CardHeader";
import { splitFormattedValueAndUnit } from "../../utils/common";

const accents = {
  blue: ["text-blue-600", "bg-blue-50"],
  green: ["text-emerald-600", "bg-emerald-50"],
};

const contractRowIcons = [
  { Icon: ReceiptIcon, bg: "bg-emerald-50", color: "text-emerald-600", darkBg: "dark:bg-emerald-500/15", darkColor: "dark:text-emerald-300" },
  { Icon: ClockIcon, bg: "bg-amber-50", color: "text-amber-600", darkBg: "dark:bg-amber-500/15", darkColor: "dark:text-amber-300" },
  { Icon: DollarIcon, bg: "bg-blue-50", color: "text-blue-600", darkBg: "dark:bg-blue-500/15", darkColor: "dark:text-blue-300" },
  { Icon: ScaleIcon, bg: "bg-violet-50", color: "text-violet-600", darkBg: "dark:bg-violet-500/15", darkColor: "dark:text-violet-300" },
];

const costRowIcons = [
  { Icon: WalletIcon, bg: "bg-blue-50", color: "text-blue-600", darkBg: "dark:bg-blue-500/15", darkColor: "dark:text-blue-300" },
  { Icon: ReceiptIcon, bg: "bg-cyan-50", color: "text-cyan-600", darkBg: "dark:bg-cyan-500/15", darkColor: "dark:text-cyan-300" },
  { Icon: DollarIcon, bg: "bg-emerald-50", color: "text-emerald-600", darkBg: "dark:bg-emerald-500/15", darkColor: "dark:text-emerald-300" },
  { Icon: ScaleIcon, bg: "bg-orange-50", color: "text-orange-600", darkBg: "dark:bg-orange-500/15", darkColor: "dark:text-orange-300" },
];

export function MetricCard({ title, icon, rows, accent = "blue" }) {
  const [color, bg] = accents[accent] ?? accents.blue;

  return (
    <Card>
      <CardHeader bg={bg} color={color} icon={icon} title={title} />
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map(([label, value], index) => (
          <MetricRow accent={accent} bg={bg} color={color} index={index} key={label} label={label} value={value} />
        ))}
      </div>
    </Card>
  );
}

function getMetricIcon(accent, index, color, bg) {
  if (accent === "green" && contractRowIcons[index]) {
    return contractRowIcons[index];
  }

  if (accent === "blue" && costRowIcons[index]) {
    return costRowIcons[index];
  }

  return { Icon: InfoIcon, bg, color, darkBg: "dark:bg-slate-800", darkColor: "" };
}

function MetricRow({ accent, index, label, value, color, bg }) {
  const { main, unit } = splitFormattedValueAndUnit(value);
  const icon = getMetricIcon(accent, index, color, bg);
  const Icon = icon.Icon;

  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="flex min-w-0 items-start gap-2">
        <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${icon.bg} ${icon.color} ${icon.darkBg} ${icon.darkColor}`}>
          <Icon className="h-3 w-3" />
        </div>
        <span className="min-w-0 pt-px text-xs leading-5 text-slate-700 sm:truncate dark:text-slate-300">{label}</span>
      </div>
      <div className="shrink-0 text-left">
        <div className="whitespace-nowrap text-xs font-extrabold leading-5 text-slate-800 sm:text-sm dark:text-slate-100">{main}</div>
        {unit && <div className="text-[10px] text-slate-400 dark:text-slate-500">{unit}</div>}
      </div>
    </div>
  );
}
