import { useState } from "react";
import { BoxIcon, CalculatorIcon, DollarIcon, TrendIcon, WalletIcon } from "../icons";
import { Card } from "../ui/Card";
import { CardHeader } from "../ui/CardHeader";
import { DataRow } from "../ui/DataRow";
import { formatDashboardDisplayValue, parseNumber } from "../../utils/common";
import { closeModalAnimated } from "../../utils/modalAnimation";

const budgetIcons = [WalletIcon, DollarIcon, CalculatorIcon];
const definedCostIcons = [TrendIcon, WalletIcon, BoxIcon];
const actualCostIcons = [TrendIcon, WalletIcon, BoxIcon];
const PERSIAN_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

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

export function BudgetCard({ data, projectType = "" }) {
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const exchangeRate = parseNumber(data.budgetRows[2]?.[1]);
  const breakdowns = data.budgetBreakdowns ?? {};
  const annualRowsTotal = (rows) => rows.reduce((sum, row) => sum + row.monthlyAmounts.reduce((monthSum, amount) => monthSum + parseNumber(amount), 0), 0);
  const engineeringRowsTotal = (rows) => rows.reduce((sum, row) => sum + parseNumber(row.personHours) * parseNumber(row.hourlyRate), 0);
  const equivalentAmount = (getAmount) => getAmount(breakdowns.rial) + getAmount(breakdowns.foreign) * exchangeRate;
  const hasE = ["E", "EP", "EPC", "EPCF", "E+MC", "EC"].includes(projectType);
  const hasMC = ["MC", "E+MC"].includes(projectType);
  const hasP = ["P", "EP", "PC", "EPC", "EPCF"].includes(projectType);
  const hasC = ["C", "PC", "EC", "EPC", "EPCF"].includes(projectType);
  const budgetRows = data.budgetBreakdowns ? [
    ...(hasE ? [["بودجه مهندسی", `${equivalentAmount((breakdown) => engineeringRowsTotal(breakdown?.engineering ?? [])).toLocaleString("en-US")} ریال`, "engineering"]] : []),
    ...(hasMC ? [["بودجه مدیریت ساخت", `${equivalentAmount((breakdown) => engineeringRowsTotal(breakdown?.managementConsulting ?? [])).toLocaleString("en-US")} ریال`, "managementConsulting"]] : []),
    ...(hasP ? [["بودجه خرید", `${equivalentAmount((breakdown) => annualRowsTotal(breakdown?.procurement ?? [])).toLocaleString("en-US")} ریال`, "procurement"]] : []),
    ...(hasC ? [["بودجه ساخت", `${equivalentAmount((breakdown) => breakdown?.constructionContractors.reduce((sum, contractor) => sum + annualRowsTotal(contractor.years), 0) ?? 0).toLocaleString("en-US")} ریال`, "construction"]] : []),
    ["سایر هزینه‌ها", `${equivalentAmount((breakdown) => (breakdown?.otherCosts ?? []).reduce((sum, cost) => sum + parseNumber(cost.amount), 0)).toLocaleString("en-US")} ریال`, "otherCosts"],
  ] : data.definedCosts;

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
        <CostBox onSelect={data.budgetBreakdowns ? setDetailKey : undefined} rows={budgetRows} title="بودجه تعریف شده" icons={definedCostIcons} />
        <CostBox rows={data.actualCosts} title="هزینه انجام شده" icons={actualCostIcons} />
      </div>

      <SummaryRow icon={<TinyIcon Icon={WalletIcon} tone="orange" />} label={data.budgetRemaining[0]} value={data.budgetRemaining[1]} />
      {detailKey ? <BudgetDetailsModal category={detailKey} data={data} onClose={() => setDetailKey(null)} /> : null}
    </Card>
  );
}

function CostBox({ title, rows, icons, onSelect = undefined }) {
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
        {rows.map(([label, value, detailKey], index) => onSelect ? <button className="block w-full rounded-md text-right transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 dark:hover:bg-slate-800" key={label} onClick={() => onSelect(detailKey)} type="button"><DataRow compact icon={<TinyIcon Icon={icons[index] ?? WalletIcon} tone={index === 2 ? "violet" : "blue"} />} label={normalizedLabel(label)} splitUnit value={value} /></button> : <DataRow compact icon={<TinyIcon Icon={icons[index] ?? WalletIcon} tone={index === 2 ? "violet" : "blue"} />} key={label} label={normalizedLabel(label)} splitUnit unit={label.includes("نفرساعت") ? "نفرساعت" : ""} value={value} />)}
      </div>
    </div>
  );
}

function MonthlyDetailsTables({ row, unit }) {
  const months = PERSIAN_MONTHS.map((month, index) => {
    const savedDetails = row.monthlyDetails?.[index] ?? [];
    const legacyAmount = parseNumber(row.monthlyAmounts[index]);
    const details = savedDetails.length ? savedDetails : legacyAmount ? [{ amount: String(legacyAmount), id: `legacy-${index}`, title: "مبلغ ثبت‌شده" }] : [];
    return { details, month, total: details.reduce((sum, detail) => sum + parseNumber(detail.amount), 0) };
  }).filter((month) => month.details.length);

  if (!months.length) return <div className="mt-2 text-xs font-bold text-slate-500 dark:text-slate-400">شکست ماهانه‌ای ثبت نشده است.</div>;
  return <div className="mt-3 grid gap-3">{months.map(({ details, month, total }) => <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" key={month}><div className="bg-slate-100 px-3 py-2 text-xs font-black text-slate-800 dark:bg-slate-800 dark:text-slate-100">{month}</div><div className="overflow-x-auto"><table className="w-full border-collapse text-right text-[11px]"><thead><tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400"><th className="px-3 py-2">عنوان</th><th className="px-3 py-2 text-left">مبلغ</th></tr></thead><tbody>{details.map((detail) => <tr className="border-b border-slate-100 text-slate-700 last:border-0 dark:border-slate-800 dark:text-slate-100" key={detail.id}><td className="px-3 py-2"><bdi dir="auto">{detail.title || "بدون عنوان"}</bdi></td><td className="px-3 py-2 text-left"><bdi dir="ltr">{parseNumber(detail.amount).toLocaleString("en-US")}</bdi> <span>{unit}</span></td></tr>)}</tbody><tfoot><tr className="border-t border-slate-200 bg-emerald-50 font-black text-emerald-800 dark:border-slate-700 dark:bg-emerald-500/10 dark:text-emerald-300"><td className="px-3 py-2">جمع کل {month}</td><td className="px-3 py-2 text-left"><bdi dir="ltr">{total.toLocaleString("en-US")}</bdi> <span>{unit}</span></td></tr></tfoot></table></div></div>)}</div>;
}

function BudgetDetailsModal({ category, data, onClose }) {
  const titles = { construction: "جزئیات بودجه ساخت", engineering: "جزئیات بودجه مهندسی", managementConsulting: "جزئیات بودجه مدیریت ساخت", otherCosts: "جزئیات سایر هزینه‌ها", procurement: "جزئیات بودجه خرید" };
  const title = titles[category] ?? "جزئیات بودجه";
  const currencies = [["rial", "ریالی", "ریال"], ["foreign", "ارزی", "ارز قرارداد"]];
  const annualAmount = (row) => row.monthlyAmounts.reduce((sum, amount) => sum + parseNumber(amount), 0);
  const yearCount = (breakdown) => !breakdown ? 0 : category === "engineering" ? breakdown.engineering.length : category === "managementConsulting" ? breakdown.managementConsulting.length : category === "procurement" ? breakdown.procurement.length : category === "construction" ? breakdown.constructionContractors.reduce((sum, contractor) => sum + contractor.years.length, 0) : new Set((breakdown.otherCosts ?? []).map((cost) => cost.year)).size;
  const maximumYearCount = Math.max(1, ...Object.values(data.budgetBreakdowns ?? {}).map(yearCount));
  const modalWidth = Math.min(1600, Math.max(720, maximumYearCount * 440 + 80));
  return <div aria-modal="true" className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-3" dir="rtl" role="dialog"><div className="max-h-[90vh] max-w-[96vw] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#101c2d]" style={{ width: `${modalWidth}px` }}><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-base font-black text-slate-900 dark:text-white">{title}</h2><button className="text-xs font-black text-slate-500 dark:text-slate-300" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">بستن</button></div><div className="grid gap-4">{currencies.map(([key, label, unit]) => {
    const breakdown = data.budgetBreakdowns?.[key];
    if (!breakdown) return null;
    const engineeringRows = category === "engineering" ? breakdown.engineering : category === "managementConsulting" ? breakdown.managementConsulting : [];
    const rows = category === "procurement" ? breakdown.procurement : [];
    const contractors = category === "construction" ? breakdown.constructionContractors : [];
    const otherCosts = category === "otherCosts" ? (breakdown.otherCosts ?? []) : [];
    const hasItems = engineeringRows.length || rows.length || contractors.length || otherCosts.length;
    const categoryTotal = engineeringRows.reduce((sum, row) => sum + parseNumber(row.personHours) * parseNumber(row.hourlyRate), 0) + rows.reduce((sum, row) => sum + annualAmount(row), 0) + contractors.reduce((sum, contractor) => sum + contractor.years.reduce((yearSum, row) => yearSum + annualAmount(row), 0), 0) + otherCosts.reduce((sum, cost) => sum + parseNumber(cost.amount), 0);
    return <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700" key={key}><h3 className="mb-3 text-xs font-black text-emerald-700 dark:text-emerald-300">شکست بودجه {label}</h3><div className="grid gap-2">
      {engineeringRows.length ? <div className="flex items-stretch gap-4 overflow-x-auto pb-2">{engineeringRows.map((row) => <article className="min-w-[280px] rounded-xl border-2 border-emerald-200 bg-emerald-50/60 p-4 text-xs font-bold text-slate-700 dark:border-emerald-400/25 dark:bg-emerald-500/5 dark:text-slate-100" key={row.id}><div className="mb-3 text-sm font-black text-emerald-800 dark:text-emerald-300">سال <bdi dir="ltr">{row.year}</bdi></div><div className="grid gap-2"><span>نفرساعت: <bdi dir="ltr">{parseNumber(row.personHours).toLocaleString("en-US")}</bdi></span><span>نرخ: <bdi dir="ltr">{parseNumber(row.hourlyRate).toLocaleString("en-US")}</bdi> {unit}</span><span>مبلغ سال: <bdi dir="ltr">{(parseNumber(row.personHours) * parseNumber(row.hourlyRate)).toLocaleString("en-US")}</bdi> {unit}</span></div></article>)}</div> : null}
      {rows.length ? <div className="flex items-start gap-4 overflow-x-auto pb-2">{rows.map((row) => <article className="min-w-[420px] rounded-xl border-2 border-emerald-200 bg-emerald-50/60 p-4 text-xs font-bold text-slate-700 dark:border-emerald-400/25 dark:bg-emerald-500/5 dark:text-slate-100" key={row.id}><div className="flex flex-wrap justify-between gap-2 text-sm font-black text-emerald-800 dark:text-emerald-300"><span>سال <bdi dir="ltr">{row.year}</bdi></span><span>مجموع سال: <bdi dir="ltr">{annualAmount(row).toLocaleString("en-US")}</bdi> {unit}</span></div><MonthlyDetailsTables row={row} unit={unit} /></article>)}</div> : null}
      {contractors.length ? <div className="flex items-start gap-4 overflow-x-auto pb-2">{contractors.flatMap((contractor) => contractor.years.map((row) => <article className="min-w-[420px] rounded-xl border-2 border-emerald-200 bg-emerald-50/60 p-4 text-xs font-bold text-slate-700 dark:border-emerald-400/25 dark:bg-emerald-500/5 dark:text-slate-100" key={`${contractor.id}-${row.id}`}><div className="grid gap-2 text-sm font-black text-emerald-800 sm:grid-cols-3 dark:text-emerald-300"><span>پیمانکار: <bdi dir="auto">{contractor.name || "بدون نام"}</bdi></span><span>سال <bdi dir="ltr">{row.year}</bdi></span><span>مجموع سال: <bdi dir="ltr">{annualAmount(row).toLocaleString("en-US")}</bdi> {unit}</span></div><MonthlyDetailsTables row={row} unit={unit} /></article>))}</div> : null}
      {otherCosts.map((cost) => <div className="grid gap-2 rounded-lg bg-slate-50 p-3 text-xs font-bold text-slate-700 sm:grid-cols-4 dark:bg-slate-800/50 dark:text-slate-100" key={cost.id}><span><bdi dir="auto">{cost.title || "سایر هزینه"}</bdi></span><span>سال: <bdi dir="ltr">{cost.year}</bdi></span><span>ماه: {cost.month}</span><span>مبلغ: <bdi dir="ltr">{parseNumber(cost.amount).toLocaleString("en-US")}</bdi> {unit}</span></div>)}
      {!hasItems ? <div className="text-xs font-bold text-slate-500 dark:text-slate-400">اطلاعاتی ثبت نشده است.</div> : null}
      {hasItems ? <div className="mt-2 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-black text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300"><span>مجموع کل</span><span><bdi dir="ltr">{categoryTotal.toLocaleString("en-US")}</bdi> {unit}</span></div> : null}
    </div></section>;
  })}</div></div></div>;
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
