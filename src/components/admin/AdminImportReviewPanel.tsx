import { useMemo, type ReactNode } from "react";
import { ValidatedPersianDateField } from "../forms/Fields";
import type { AdminImportIssue, AdminImportReview } from "../../services/adminImportReviewService";
import type { DashboardData, ProjectRecord } from "../../types/dashboard";

type Props = {
  data: DashboardData;
  hasUnsavedFixes: boolean;
  originalData: DashboardData;
  onCancel: () => void;
  onClientTypeForClientChange: (client: string, clientType: string) => void;
  onConfirm: () => void;
  onApplyFixes: () => void;
  onProjectFieldChange: (projectIndex: number, field: string, value: string) => void;
  onReferenceValueChange: (section: string, value: string, nextValue: string) => void;
  review: AdminImportReview;
};

const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"];

function mode(data: DashboardData) {
  return ((data as any).__importMode as { mode?: string; section?: string } | undefined) ?? { mode: "full" };
}

function options(data: DashboardData, id: string) {
  return data.filters.filterGroups.find((group) => group.id === id)?.options ?? [];
}

function unique(items: string[], current?: string) {
  return [...new Set([...items, current ?? ""].map((item) => item.trim()).filter(Boolean))];
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return <div className="rounded-lg bg-white/75 p-3 dark:bg-[#0b1626]/75"><div className="text-xs font-black text-slate-500 dark:text-slate-400">{label}</div><div className="mt-1 text-xl font-black text-slate-900 dark:text-white">{value}</div></div>;
}

function stateClass(ok: boolean) {
  return ok ? "border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/20" : "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20";
}

function Status({ ok }: { ok: boolean }) {
  return ok ? <span className="text-xs font-black text-emerald-600 dark:text-emerald-300">اصلاح شد</span> : null;
}

function TextField({ error, label, ok, value, onChange }: { error?: string; label: string; ok: boolean; value: any; onChange: (v: string) => void }) {
  return <label className="grid gap-1 text-right"><span className="text-xs font-black text-slate-500 dark:text-slate-400">{label}</span>{error ? <span className="text-xs font-black text-rose-600 dark:text-rose-300">{error}</span> : <Status ok={ok} />}<input className={`h-10 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:ring-2 dark:bg-[#0b1626] dark:text-slate-100 ${stateClass(ok)}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></label>;
}

function SelectField({ label, ok, value, items, onChange }: { label: string; ok: boolean; value: any; items: string[]; onChange: (v: string) => void }) {
  return <label className="grid gap-1 text-right"><span className="text-xs font-black text-slate-500 dark:text-slate-400">{label}</span><Status ok={ok} /><select className={`h-10 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:ring-2 dark:bg-[#0b1626] dark:text-slate-100 ${stateClass(ok)}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)}><option value="">انتخاب کنید</option>{unique(items, value).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>;
}

function projectIssues(review: AdminImportReview, project: ProjectRecord) {
  return [...review.errors, ...review.warnings].filter((issue) => {
    if (issue.section !== "projects" || issue.field === "projectAddition") return false;
    if (project.id && (issue.projectId === project.id || issue.value === project.id || issue.message.includes(`«${project.id}»`))) return true;
    if (project.name && (issue.projectName === project.name || issue.message.includes(project.name))) return true;
    return false;
  });
}

function issueFields(issues: AdminImportIssue[]) {
  const set = new Set<string>();
  issues.forEach((issue) => {
    const field = String(issue.field ?? "");
    if (field) set.add(field);
    if (field.includes("تاریخ شروع") || issue.message.includes("تاریخ شروع")) set.add("startDate");
    if (field.includes("تاریخ پایان") || issue.message.includes("تاریخ پایان")) set.add("finishDate");
    if (field.includes("S-Curve")) set.add(field);
    if (field === "پیشرفت کل") set.add("progressPercent");
    if (issue.message.includes("نوع ارز")) set.add("currencyType");
  });
  return set;
}

function currentIssueFields(issues: AdminImportIssue[]) {
  return issueFields(issues);
}

function sCurveTargets(project: ProjectRecord, fields: Set<string>) {
  const result: Array<{ key: string; label: string; value: any }> = [];
  project.dashboard.sCurveChart.datasets.forEach((dataset, di) => {
    project.dashboard.sCurveChart.labels.forEach((month, pi) => {
      const label = `S-Curve - ${dataset.label} - ${month}`;
      if (fields.has(label)) result.push({ key: `sCurve:${di}:${pi}`, label, value: dataset.data[pi] ?? "" });
      const amountLabel = `S-Curve - ${dataset.label} - مبلغ ریالی - ${month}`;
      if (dataset.amountData && fields.has(amountLabel)) result.push({ key: `sCurveAmount:${di}:${pi}`, label: amountLabel, value: dataset.amountData[pi] ?? "" });
    });
  });
  return result;
}

function ProjectFix({ data, project, index, review, originalData, onProjectFieldChange }: { data: DashboardData; project: ProjectRecord; index: number; review: AdminImportReview; originalData: DashboardData; onProjectFieldChange: Props["onProjectFieldChange"] }) {
  const issues = projectIssues(review, project);
  const fields = issueFields(issues);
  const active = currentIssueFields(issues);
  const issueByField = new Map(issues.map((issue) => [String(issue.field ?? ""), issue.message]));
  const isNew = !project.id || !new Set(originalData.projects.map((p) => p.id).filter(Boolean)).has(project.id);
  const needClient = fields.has("client") || fields.has("clientType");
  const needCurrency = fields.has("currencyType") || project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی";
  const ok = (field: string) => !active.has(field);
  if (!fields.size) return null;
  return <div className="rounded-xl border border-cyan-200 bg-cyan-50/80 p-3 dark:border-cyan-400/30 dark:bg-cyan-500/10"><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-sm font-black text-cyan-900 dark:text-cyan-100">تکمیل اطلاعات پروژه: {project.name || project.id || `ردیف ${index + 1}`}</div><p className="mt-1 text-xs font-bold leading-6 text-cyan-800 dark:text-cyan-200/80">فقط فیلدهای قابل اصلاح پروژه نمایش داده می‌شوند. مقادیر مرجع جدید باید از تب مربوطه اضافه شوند.</p></div><span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-black text-cyan-700 dark:bg-[#0b1626] dark:text-cyan-300">{isNew ? "پروژه جدید" : "نیازمند اصلاح"}</span></div>{issues.length ? <div className="mt-3 grid gap-1 rounded-lg border border-rose-200 bg-white/80 p-3 text-xs font-bold leading-6 text-rose-700 dark:border-rose-400/30 dark:bg-[#0b1626]/80 dark:text-rose-200">{issues.map((issue) => <div key={issue.id}>• {issue.message}{issue.suggestion ? ` — ${issue.suggestion}` : ""}</div>)}</div> : null}<div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{fields.has("id") && <TextField error={issueByField.get("id")} ok={ok("id")} label="کد پروژه" value={project.id} onChange={(v) => onProjectFieldChange(index, "id", v)} />}{fields.has("name") && <TextField error={issueByField.get("name")} ok={ok("name")} label="نام پروژه" value={project.name} onChange={(v) => onProjectFieldChange(index, "name", v)} />}{fields.has("status") && <SelectField ok={ok("status")} label="وضعیت پروژه" value={project.status} items={options(data, "status")} onChange={(v) => onProjectFieldChange(index, "status", v)} />}{needClient && <SelectField ok={ok("client") && ok("clientType")} label="کارفرما" value={project.client} items={options(data, "client")} onChange={(v) => onProjectFieldChange(index, "client", v)} />}{fields.has("manager") && <SelectField ok={ok("manager")} label="مدیر پروژه" value={project.manager} items={data.filters.projectManagers ?? []} onChange={(v) => onProjectFieldChange(index, "manager", v)} />}{fields.has("costCenterCode") && <SelectField ok={ok("costCenterCode")} label="کد مرکز هزینه" value={project.costCenterCode} items={data.filters.costCenterCodes ?? []} onChange={(v) => onProjectFieldChange(index, "costCenterCode", v)} />}{fields.has("contractFinancialType") && <SelectField ok={ok("contractFinancialType")} label="نوع مالی قرارداد" value={project.contractFinancialType} items={CONTRACT_TYPES} onChange={(v) => onProjectFieldChange(index, "contractFinancialType", v)} />}{needCurrency && <SelectField ok={ok("currencyType")} label="نوع ارز" value={project.currencyType} items={CURRENCY_TYPES} onChange={(v) => onProjectFieldChange(index, "currencyType", v)} />}{fields.has("startDate") && <ValidatedPersianDateField label="تاریخ شروع" value={project.dashboard.projectInfo[4]?.[1] ?? ""} onChange={(v) => onProjectFieldChange(index, "startDate", v)} />}{fields.has("finishDate") && <ValidatedPersianDateField label="تاریخ پایان" value={project.dashboard.projectInfo[3]?.[1] ?? ""} onChange={(v) => onProjectFieldChange(index, "finishDate", v)} />}{fields.has("progressPercent") && <TextField error={issueByField.get("progressPercent")} ok={ok("progressPercent")} label="پیشرفت کل" value={project.dashboard.progress.percent} onChange={(v) => onProjectFieldChange(index, "progressPercent", v)} />}{sCurveTargets(project, fields).map((target) => <TextField error={issueByField.get(target.label)} key={target.key} ok={!active.has(target.label)} label={target.label} value={target.value} onChange={(v) => onProjectFieldChange(index, target.key, v)} />)}</div></div>;
}

function ReferenceFix({ data, review, onClientTypeForClientChange, onReferenceValueChange }: { data: DashboardData; review: AdminImportReview; onClientTypeForClientChange: Props["onClientTypeForClientChange"]; onReferenceValueChange: Props["onReferenceValueChange"] }) {
  const items = [...review.errors, ...review.warnings].filter((i) => i.section !== "projects");
  if (!items.length) return null;
  const clientTypes = options(data, "clientType");
  const clientTypeMap = data.filters.clientTypesByClient ?? {};
  return <div className="rounded-xl border border-orange-300 bg-orange-50/90 p-4 dark:border-orange-400/40 dark:bg-orange-500/10"><div className="text-base font-black text-orange-900 dark:text-orange-100">اصلاح اطلاعات مرجع همین تب</div><p className="mt-2 text-xs font-bold leading-6 text-orange-800 dark:text-orange-100/80">این بخش فقط برای import اکسل همان تب نمایش داده می‌شود. در import کامل، افزودن مقدار جدید مجاز نیست.</p><div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => { const value = String(item.value ?? "").trim(); const key = `${item.section}-${item.field}-${value}-${item.id}`; if (item.section === "clients" && item.field === "clientType" && value) return <SelectField key={key} ok={Boolean(clientTypeMap[value])} label={`نوع کارفرما برای «${value}»`} value={clientTypeMap[value] ?? ""} items={clientTypes} onChange={(v) => onClientTypeForClientChange(value, v)} />; if (!value) return null; return <TextField key={key} ok={false} label={item.field || "مقدار مرجع"} value={value} onChange={(v) => onReferenceValueChange(item.section, value, v)} />; })}</div></div>;
}

export function AdminImportReviewPanel({ data, hasUnsavedFixes, onApplyFixes, onCancel, onClientTypeForClientChange, onConfirm, onProjectFieldChange, onReferenceValueChange, originalData, review }: Props) {
  const full = mode(data).mode === "full";
  const hasErrors = review.errors.length > 0;
  const canConfirm = !hasErrors && review.summary.length > 0 && !hasUnsavedFixes;
  const projectFixes = useMemo(() => data.projects.map((project, index) => ({ project, index })).filter(({ project }) => projectIssues(review, project).length), [data.projects, review]);
  return <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-400/30 dark:bg-amber-500/10"><div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between"><div><div className="text-sm font-black text-amber-900 dark:text-amber-100">گزارش کنترل فایل اکسل قبل از ثبت نهایی</div><p className="mt-2 text-xs font-bold leading-6 text-amber-800 dark:text-amber-100/80">{full ? "ورود اطلاعات کامل فقط برای به‌روزرسانی اطلاعات موجود است. افزودن پروژه، کارفرما، وضعیت، مدیر، مرکز هزینه یا نوع کارفرمای جدید باید ابتدا از تب مربوطه در همین صفحه انجام شود." : "داده‌های فایل ابتدا فقط به‌صورت پیش‌نمایش خوانده شده‌اند. تا زمانی که ثبت نهایی را تأیید نکنید، هیچ تغییری در سیستم ذخیره نمی‌شود."}</p></div><span className={`w-fit rounded-full px-3 py-1 text-xs font-black ${hasErrors ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200"}`}>{hasErrors ? "ثبت نهایی تا رفع خطاها غیرفعال است" : "آماده ثبت نهایی"}</span></div><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><Stat label="خطاهای مانع ثبت" value={review.errors.length} /><Stat label="هشدارها" value={review.warnings.length} /><Stat label="موارد اضافه‌شده" value={review.additionsCount} /><Stat label="موارد حذف‌شده" value={review.removalsCount} /></div>{!full && <div className="mt-3"><ReferenceFix data={data} review={review} onClientTypeForClientChange={onClientTypeForClientChange} onReferenceValueChange={onReferenceValueChange} /></div>}{projectFixes.length ? <div className="mt-3 grid gap-3">{projectFixes.map(({ project, index }) => <ProjectFix key={index} data={data} project={project} index={index} review={review} originalData={originalData} onProjectFieldChange={onProjectFieldChange} />)}</div> : null}{hasUnsavedFixes ? <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs font-bold leading-6 text-cyan-800 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-200">پیش‌نمایش با تغییرات دستی شما دوباره کنترل شده است. برای ذخیره در سیستم، ثبت نهایی را انجام دهید.</div> : null}{review.errors.length ? <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-400/30 dark:bg-rose-500/10"><div className="text-xs font-black text-rose-700 dark:text-rose-200">خطاهای لازم‌الاصلاح</div><div className="mt-2 grid gap-2">{review.errors.map((issue) => <div className="rounded-lg bg-white/80 p-3 text-xs font-bold leading-6 text-slate-700 dark:bg-[#0b1626]/80 dark:text-slate-200" key={issue.id}><div className="font-black text-rose-700 dark:text-rose-200">{issue.message}</div>{issue.suggestion ? <div className="mt-1 text-emerald-700 dark:text-emerald-300">پیشنهاد اصلاح: {issue.suggestion}</div> : null}</div>)}</div></div> : null}{review.warnings.length ? <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-400/30 dark:bg-orange-500/10"><div className="text-xs font-black text-orange-700 dark:text-orange-200">هشدارها</div><div className="mt-2 grid gap-2">{review.warnings.map((issue) => <div className="rounded-lg bg-white/80 p-3 text-xs font-bold leading-6 text-slate-700 dark:bg-[#0b1626]/80 dark:text-slate-200" key={issue.id}><div className="font-black text-orange-700 dark:text-orange-200">{issue.message}</div>{issue.suggestion ? <div className="mt-1 text-emerald-700 dark:text-emerald-300">پیشنهاد اصلاح: {issue.suggestion}</div> : null}</div>)}</div></div> : null}<div className="mt-3 grid gap-2">{review.summary.length ? review.summary.map((item) => <div className="rounded-lg bg-white/75 p-3 dark:bg-[#0b1626]/75" key={item.title}><div className="text-xs font-black text-slate-900 dark:text-white">{item.title}</div><div className="mt-2 grid gap-2 text-xs font-bold leading-6 text-slate-600 dark:text-slate-300 md:grid-cols-3"><div><div className="font-black text-emerald-700 dark:text-emerald-300">اضافه‌شده</div>{item.added.length ? item.added.slice(0, 12).map((value) => <div key={value}>+ {value}</div>) : <div>ندارد</div>}</div><div><div className="font-black text-cyan-700 dark:text-cyan-300">تغییریافته</div>{item.changed.length ? item.changed.slice(0, 12).map((value) => <div key={value}>• {value}</div>) : <div>ندارد</div>}</div><div><div className="font-black text-rose-700 dark:text-rose-300">حذف‌شده</div>{item.removed.length ? item.removed.slice(0, 12).map((value) => <div key={value}>- {value}</div>) : <div>ندارد</div>}</div></div></div>) : <div className="rounded-lg bg-white/75 p-3 text-xs font-bold text-slate-600 dark:bg-[#0b1626]/75 dark:text-slate-300">هیچ مورد اضافه‌شده، حذف‌شده یا تغییریافته‌ای برای ثبت پیدا نشد.</div>}</div><div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end"><button className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300" onClick={onCancel} type="button">لغو بررسی فایل</button><button className="h-10 rounded-lg border border-cyan-200 bg-cyan-50 px-4 text-sm font-black text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-300" disabled={!hasUnsavedFixes} onClick={onApplyFixes} type="button">اعمال اصلاحات روی پیش‌نمایش</button><button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!canConfirm} onClick={onConfirm} type="button">تأیید و ثبت نهایی</button></div></div>;
}
