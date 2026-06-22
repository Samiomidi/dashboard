import { BoxIcon, CalculatorIcon, DollarIcon, TrendIcon, WalletIcon } from "../icons";
import { Card } from "../ui/Card";
import { CardHeader } from "../ui/CardHeader";
import { DataRow } from "../ui/DataRow";
import { formatDashboardDisplayValue } from "../../utils/common";

const budgetIcons = [WalletIcon, DollarIcon, CalculatorIcon];
const definedCostIcons = [TrendIcon, WalletIcon, BoxIcon];
const actualCostIcons = [TrendIcon, WalletIcon, BoxIcon];

function TinyIcon({ Icon, tone = "emerald" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    orange: "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
    violet: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  };

  return (
    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${tones[tone]}`}>
      <Icon className="h-3 w-3" />
    </span>
  );
}

export function BudgetCard({ data }) {
  return (
    <Card className="shadow-lg shadow-slate-200/70 dark:shadow-black/30">
      <CardHeader bg="bg-emerald-50" color="text-emerald-600" icon={<DollarIcon className="h-5 w-5" />} title="اطلاعات بودجه" />

      <div className="space-y-2">
        {data.budgetRows.map(([label, value], index) => (
          <DataRow icon={<TinyIcon Icon={budgetIcons[index] ?? WalletIcon} tone={index === 1 ? "blue" : "emerald"} />} key={label} label={label} value={value} />
        ))}
      </div>

      <SummaryRow icon={<TinyIcon Icon={CalculatorIcon} tone="violet" />} label={data.budgetEquivalent[0]} value={data.budgetEquivalent[1]} />

      <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
        <CostBox rows={data.definedCosts} title="بودجه تعریف شده" icons={definedCostIcons} />
        <CostBox rows={data.actualCosts} title="هزینه انجام شده" icons={actualCostIcons} />
      </div>

      <SummaryRow icon={<TinyIcon Icon={WalletIcon} tone="orange" />} label={data.budgetRemaining[0]} value={data.budgetRemaining[1]} />
    </Card>
  );
}

function CostBox({ title, rows, icons }) {
  function normalizedLabel(label: string) {
    if (label.includes("نفرساعت")) return "طراحی و مهندسی";
    return label.includes("متریال، تست و سایر هزینه")
      ? "متریال، تست و سایر هزینه‌ها"
      : label;
  }

  return (
    <div className="rounded-lg border border-slate-100 p-2 transition-colors dark:border-slate-800 dark:bg-[#0b1626]">
      <h3 className="mb-2 text-xs font-black text-slate-900 dark:text-slate-100">{title}</h3>
      <div className="space-y-1">
        {rows.map(([label, value], index) => (
          <DataRow compact icon={<TinyIcon Icon={icons[index] ?? WalletIcon} tone={index === 2 ? "violet" : "blue"} />} key={label} label={normalizedLabel(label)} splitUnit unit={label.includes("نفرساعت") ? "نفرساعت" : ""} value={value} />
        ))}
      </div>
    </div>
  );
}

function SummaryRow({ icon, label, value }) {
  return (
    <div className="mt-3 flex items-start justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
      <span className="flex min-w-0 items-center gap-2 text-sm font-black leading-6 text-slate-900 dark:text-slate-100">
        {icon}
        <span>{label}</span>
      </span>
      <span className="text-left text-sm font-black leading-6 text-slate-900 dark:text-slate-100">{formatDashboardDisplayValue(value)}</span>
    </div>
  );
}
