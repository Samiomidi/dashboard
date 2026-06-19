import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ValidatedPersianDateField } from "../forms/Fields";
import type { AdminImportIssue, AdminImportReview } from "../../services/adminImportReviewService";
import type { DashboardData, ProjectRecord } from "../../types/dashboard";

type AdminImportReviewPanelProps = {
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

type ReferenceFixItem = {
  field: string;
  key: string;
  message: string;
  section: string;
  severity: AdminImportIssue["severity"];
  suggestion?: string;
  value: string;
};

const CONTRACT_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_TYPES = ["دلار", "یورو", "پوند", "یوان", "درهم"];

function StatCard({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-white/75 p-3 dark:bg-[#0b1626]/75">
      <div className="text-xs font-black text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-1 text-xl font-black text-slate-900 dark:text-white">{value}</div>
    </div>
  );
}

function filterOptions(data: DashboardData, id: string) {
  return data.filters.filterGroups.find((group) => group.id === id)?.options ?? [];
}

function uniqueOptions(options: string[], value?: string) {
  return [...new Set([...(options ?? []), value].map((option) => String(option ?? "").trim()).filter(Boolean))];
}

function fieldClass(isResolved: boolean) {
  return isResolved
    ? "border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-emerald-400/70"
    : "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500/60";
}

function FieldStatus({ isResolved }: { isResolved: boolean }) {
  return isResolved ? (
    <span className="text-xs font-black text-emerald-600 dark:text-emerald-300">اصلاح شد</span>
  ) : null;
}

function InputField({
  isResolved,
  label,
  onChange,
  value,
}: {
  isResolved: boolean;
  label: string;
  onChange: (value: string) => void;
  value: string | number | null | undefined;
}) {
  return (
    <label className="grid gap-1 text-right">
      <span className="text-xs font-black text-slate-500 dark:text-slate-400">{label}</span>
      <FieldStatus isResolved={isResolved} />
      <input
        className={`h-10 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:ring-2 dark:bg-[#0b1626] dark:text-slate-100 ${fieldClass(isResolved)}`}
        onChange={(event) => onChange(event.target.value)}
        value={value ?? ""}
      />
    </label>
  );
}

function SelectField({
  isResolved,
  label,
  onChange,
  options,
  value,
}: {
  isResolved: boolean;
  label: string;
  onChange: (value: string) => void;
  options: string[];
  value: string | null | undefined;
}) {
  const normalizedOptions = uniqueOptions(options, value ?? "");

  return (
    <label className="grid gap-1 text-right">
      <span className="text-xs font-black text-slate-500 dark:text-slate-400">{label}</span>
      <FieldStatus isResolved={isResolved} />
      <select
        className={`h-10 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:ring-2 dark:bg-[#0b1626] dark:text-slate-100 ${fieldClass(isResolved)}`}
        onChange={(event) => onChange(event.target.value)}
        value={value ?? ""}
      >
        <option value="">انتخاب کنید</option>
        {normalizedOptions.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function projectIssues(review: AdminImportReview, project: ProjectRecord): AdminImportIssue[] {
  return [...review.errors, ...review.warnings].filter((issue) => {
    if (issue.section !== "projects") return false;
    if (project.id && issue.projectId === project.id) return true;
    if (project.id && issue.value === project.id) return true;
    if (project.id && issue.message.includes(`«${project.id}»`)) return true;
    if (project.name && issue.projectName === project.name) return true;
    return !project.id && project.name && issue.message.includes(project.name);
  });
}

function referenceIssues(review: AdminImportReview): ReferenceFixItem[] {
  const issues = [...review.errors, ...review.warnings]
    .filter((issue) => issue.section !== "projects")
    .map((issue) => {
      const value = String(issue.value ?? "").trim();
      return {
        field: String(issue.field ?? ""),
        key: `${issue.section}:${issue.field ?? "field"}:${value || issue.message}`,
        message: issue.message,
        section: issue.section,
        severity: issue.severity,
        suggestion: issue.suggestion,
        value,
      };
    });

  return Array.from(new Map(issues.map((issue) => [issue.key, issue])).values());
}

function issueFields(issues: AdminImportIssue[]) {
  const fields = new Set<string>();

  issues.forEach((issue) => {
    const field = String(issue.field ?? "").trim();
    if (field) fields.add(field);
    if (field.includes("تاریخ شروع") || issue.message.includes("تاریخ شروع")) fields.add("startDate");
    if (field.includes("تاریخ پایان") || issue.message.includes("تاریخ پایان")) fields.add("finishDate");
    if (field.includes("S-Curve")) fields.add(field);
    if (field === "پیشرفت کل") fields.add("progressPercent");
    if (issue.message.includes("نوع ارز")) fields.add("currencyType");
  });

  return fields;
}

function sCurveTargets(project: ProjectRecord, fields: Set<string>) {
  const targets: Array<{ field: string; label: string; value: unknown }> = [];

  project.dashboard.sCurveChart.datasets.forEach((dataset, datasetIndex) => {
    project.dashboard.sCurveChart.labels.forEach((month, pointIndex) => {
      const field = `S-Curve - ${dataset.label} - ${month}`;
      if (fields.has(field)) {
        targets.push({
          field: `sCurve:${datasetIndex}:${pointIndex}`,
          label: field,
          value: dataset.data[pointIndex] ?? "",
        });
      }
    });
  });

  return targets;
}

function fieldIsResolved(currentIssueFields: Set<string>, field: string) {
  return !currentIssueFields.has(field);
}

function sCurveFieldIsResolved(currentIssueFields: Set<string>, label: string) {
  return !currentIssueFields.has(label);
}

function referenceTitle(section: string) {
  if (section === "clientTypes") return "نوع کارفرما";
  if (section === "clients") return "کارفرما";
  if (section === "statuses") return "وضعیت پروژه";
  if (section === "managers") return "مدیر پروژه";
  if (section === "costCenters") return "کد مرکز هزینه";
  return "مقدار مرجع";
}

function OrderedReferenceFixBox({
  clientTypeOptions,
  currentKeys,
  data,
  items,
  onClientTypeForClientChange,
  onReferenceValueChange,
}: {
  clientTypeOptions: string[];
  currentKeys: Set<string>;
  data: DashboardData;
  items: ReferenceFixItem[];
  onClientTypeForClientChange: (client: string, clientType: string) => void;
  onReferenceValueChange: (section: string, value: string, nextValue: string) => void;
}) {
  const clientTypeMap = data.filters.clientTypesByClient ?? {};
  const clientTypeItems = items.filter((item) => item.section === "clientTypes");
  const clientItems = items.filter((item) => item.section === "clients");
  const clientsNeedingType = clientItems.filter((item) => item.field === "clientType" && item.value);
  const newClients = clientItems.filter((item) => item.field !== "clientType" && item.value);
  const otherItems = items.filter((item) => !["clientTypes", "clients"].includes(item.section));

  if (!items.length) return null;

  return (
    <div className="rounded-xl border border-orange-300 bg-orange-50/90 p-4 dark:border-orange-400/40 dark:bg-orange-500/10">
      <div className="text-base font-black text-orange-900 dark:text-orange-100">اصلاح مرحله‌ای اطلاعات مرجع</div>
      <p className="mt-2 text-xs font-bold leading-6 text-orange-800 dark:text-orange-100/80">
        ابتدا مقادیر مرجع جدید را بررسی کنید. سپس برای کارفرماهای جدید یا بدون نوع، نوع کارفرما را انتخاب کنید. تمام اصلاحات همین‌جا روی پیش‌نمایش اعمال و دوباره کنترل می‌شوند.
      </p>

      {clientTypeItems.length ? (
        <div className="mt-4 rounded-lg border border-orange-200 bg-white/70 p-3 dark:border-orange-400/20 dark:bg-[#0b1626]/70">
          <div className="text-sm font-black text-slate-900 dark:text-white">۱) بررسی نوع کارفرماهای جدید</div>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {clientTypeItems.map((item) => (
              <InputField
                isResolved={!currentKeys.has(item.key)}
                key={item.key}
                label="نوع کارفرما"
                onChange={(value) => onReferenceValueChange(item.section, item.value, value)}
                value={item.value}
              />
            ))}
          </div>
        </div>
      ) : null}

      {clientsNeedingType.length || newClients.length ? (
        <div className="mt-4 rounded-lg border border-orange-200 bg-white/70 p-3 dark:border-orange-400/20 dark:bg-[#0b1626]/70">
          <div className="text-sm font-black text-slate-900 dark:text-white">۲) تعیین نوع کارفرما برای کارفرماهای جدید یا بدون نوع</div>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[...clientsNeedingType, ...newClients].map((item) => (
              <SelectField
                isResolved={Boolean(clientTypeMap[item.value]) && !currentKeys.has(item.key)}
                key={item.key}
                label={`نوع کارفرما برای «${item.value}»`}
                onChange={(value) => onClientTypeForClientChange(item.value, value)}
                options={clientTypeOptions}
                value={clientTypeMap[item.value] ?? ""}
              />
            ))}
          </div>
        </div>
      ) : null}

      {otherItems.length ? (
        <div className="mt-4 rounded-lg border border-orange-200 bg-white/70 p-3 dark:border-orange-400/20 dark:bg-[#0b1626]/70">
          <div className="text-sm font-black text-slate-900 dark:text-white">۳) اصلاح سایر مقادیر مرجع</div>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {otherItems.map((item) => (
              <InputField
                isResolved={!currentKeys.has(item.key)}
                key={item.key}
                label={referenceTitle(item.section)}
                onChange={(value) => onReferenceValueChange(item.section, item.value, value)}
                value={item.value}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ImportProjectFixBox({
  currentIssueFields,
  data,
  fields,
  originalData,
  onProjectFieldChange,
  project,
  projectIndex,
  review,
}: {
  currentIssueFields: Set<string>;
  data: DashboardData;
  fields: Set<string>;
  originalData: DashboardData;
  onProjectFieldChange: (projectIndex: number, field: string, value: string) => void;
  project: ProjectRecord;
  projectIndex: number;
  review: AdminImportReview;
}) {
  const issues = projectIssues(review, project);
  const statusOptions = filterOptions(data, "status");
  const clientOptions = filterOptions(data, "client");
  const managerOptions = data.filters.projectManagers ?? [];
  const costCenterOptions = data.filters.costCenterCodes ?? [];
  const originalIds = new Set(originalData.projects.map((item) => item.id).filter(Boolean));
  const isNewProject = !project.id || !originalIds.has(project.id);
  const needsCurrencyType = project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی" || fields.has("currencyType");
  const numericTargets = sCurveTargets(project, fields);
  const needsClientField = fields.has("client") || fields.has("clientType");

  if (!fields.size) return null;

  return (
    <div className="rounded-xl border border-cyan-200 bg-cyan-50/80 p-3 dark:border-cyan-400/30 dark:bg-cyan-500/10">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-sm font-black text-cyan-900 dark:text-cyan-100">
            تکمیل اطلاعات پروژه: {project.name || project.id || `ردیف ${projectIndex + 1}`}
          </div>
          <p className="mt-1 text-xs font-bold leading-6 text-cyan-800 dark:text-cyan-200/80">
            فقط فیلدهای دارای خطا یا هشدار نمایش داده می‌شوند. نوع کارفرما با انتخاب کارفرما به‌صورت خودکار تعیین می‌شود.
          </p>
        </div>
        <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-black text-cyan-700 dark:bg-[#0b1626] dark:text-cyan-300">
          {isNewProject ? "پروژه جدید" : "نیازمند اصلاح"}
        </span>
      </div>

      {issues.length ? (
        <div className="mt-3 grid gap-1 rounded-lg border border-rose-200 bg-white/80 p-3 text-xs font-bold leading-6 text-rose-700 dark:border-rose-400/30 dark:bg-[#0b1626]/80 dark:text-rose-200">
          {issues.map((issue) => (
            <div key={issue.id}>• {issue.message}{issue.suggestion ? ` — ${issue.suggestion}` : ""}</div>
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          همه فیلدهای این پروژه در پیش‌نمایش فعلی اصلاح شده‌اند.
        </div>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {fields.has("id") ? <InputField isResolved={fieldIsResolved(currentIssueFields, "id")} label="کد پروژه" onChange={(value) => onProjectFieldChange(projectIndex, "id", value)} value={project.id ?? ""} /> : null}
        {fields.has("name") ? <InputField isResolved={fieldIsResolved(currentIssueFields, "name")} label="نام پروژه" onChange={(value) => onProjectFieldChange(projectIndex, "name", value)} value={project.name ?? ""} /> : null}
        {fields.has("status") ? <SelectField isResolved={fieldIsResolved(currentIssueFields, "status")} label="وضعیت پروژه" onChange={(value) => onProjectFieldChange(projectIndex, "status", value)} options={statusOptions} value={project.status ?? ""} /> : null}
        {needsClientField ? <SelectField isResolved={!currentIssueFields.has("client") && !currentIssueFields.has("clientType")} label="کارفرما" onChange={(value) => onProjectFieldChange(projectIndex, "client", value)} options={clientOptions} value={project.client ?? ""} /> : null}
        {fields.has("manager") ? <SelectField isResolved={fieldIsResolved(currentIssueFields, "manager")} label="مدیر پروژه" onChange={(value) => onProjectFieldChange(projectIndex, "manager", value)} options={managerOptions} value={project.manager ?? ""} /> : null}
        {fields.has("costCenterCode") ? <SelectField isResolved={fieldIsResolved(currentIssueFields, "costCenterCode")} label="کد مرکز هزینه" onChange={(value) => onProjectFieldChange(projectIndex, "costCenterCode", value)} options={costCenterOptions} value={project.costCenterCode ?? ""} /> : null}
        {fields.has("contractFinancialType") ? <SelectField isResolved={fieldIsResolved(currentIssueFields, "contractFinancialType")} label="نوع مالی قرارداد" onChange={(value) => onProjectFieldChange(projectIndex, "contractFinancialType", value)} options={CONTRACT_TYPES} value={project.contractFinancialType ?? ""} /> : null}
        {needsCurrencyType ? <SelectField isResolved={fieldIsResolved(currentIssueFields, "currencyType")} label="نوع ارز" onChange={(value) => onProjectFieldChange(projectIndex, "currencyType", value)} options={CURRENCY_TYPES} value={project.currencyType ?? ""} /> : null}
        {fields.has("startDate") ? <div className="grid gap-1"><FieldStatus isResolved={fieldIsResolved(currentIssueFields, "startDate")} /><ValidatedPersianDateField label="تاریخ شروع" onChange={(value) => onProjectFieldChange(projectIndex, "startDate", value)} value={project.dashboard.projectInfo[4]?.[1] ?? ""} /></div> : null}
        {fields.has("finishDate") ? <div className="grid gap-1"><FieldStatus isResolved={fieldIsResolved(currentIssueFields, "finishDate")} /><ValidatedPersianDateField label="تاریخ پایان" onChange={(value) => onProjectFieldChange(projectIndex, "finishDate", value)} value={project.dashboard.projectInfo[3]?.[1] ?? ""} /></div> : null}
        {fields.has("progressPercent") ? <InputField isResolved={fieldIsResolved(currentIssueFields, "progressPercent")} label="پیشرفت کل" onChange={(value) => onProjectFieldChange(projectIndex, "progressPercent", value)} value={project.dashboard.progress.percent ?? ""} /> : null}
        {numericTargets.map((target) => (
          <InputField key={target.field} isResolved={sCurveFieldIsResolved(currentIssueFields, target.label)} label={target.label} onChange={(value) => onProjectFieldChange(projectIndex, target.field, value)} value={target.value as any} />
        ))}
      </div>
    </div>
  );
}

export function AdminImportReviewPanel({
  data,
  hasUnsavedFixes,
  onApplyFixes,
  onCancel,
  onClientTypeForClientChange,
  onConfirm,
  onProjectFieldChange,
  onReferenceValueChange,
  originalData,
  review,
}: AdminImportReviewPanelProps) {
  const hasErrors = review.errors.length > 0;
  const canConfirm = !hasErrors && review.summary.length > 0 && !hasUnsavedFixes;
  const clientTypeOptions = filterOptions(data, "clientType");
  const currentProjectFields = useMemo(
    () =>
      Object.fromEntries(
        data.projects.map((project, index) => [index, [...issueFields(projectIssues(review, project))]]),
      ) as Record<number, string[]>,
    [data.projects, review],
  );
  const currentReferenceItems = useMemo(() => referenceIssues(review), [review]);
  const currentReferenceKeys = useMemo(() => new Set(currentReferenceItems.map((item) => item.key)), [currentReferenceItems]);
  const [pinnedProjectFields, setPinnedProjectFields] = useState<Record<number, string[]>>({});
  const [pinnedReferenceItems, setPinnedReferenceItems] = useState<Record<string, ReferenceFixItem>>({});

  useEffect(() => {
    setPinnedProjectFields((current) => {
      const next = { ...current };
      Object.entries(currentProjectFields).forEach(([index, fields]) => {
        if (!fields.length) return;
        next[Number(index)] = [...new Set([...(next[Number(index)] ?? []), ...fields])];
      });
      return next;
    });
  }, [currentProjectFields]);

  useEffect(() => {
    setPinnedReferenceItems((current) => ({
      ...current,
      ...Object.fromEntries(currentReferenceItems.map((item) => [item.key, item])),
    }));
  }, [currentReferenceItems]);

  const projectFixes = data.projects
    .map((project, index) => ({
      currentFields: new Set(currentProjectFields[index] ?? []),
      fields: new Set([...(pinnedProjectFields[index] ?? []), ...(currentProjectFields[index] ?? [])]),
      index,
      project,
    }))
    .filter(({ fields }) => fields.size > 0);
  const referenceFixes = Object.values(pinnedReferenceItems);

  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-400/30 dark:bg-amber-500/10">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-sm font-black text-amber-900 dark:text-amber-100">
            گزارش کنترل فایل اکسل قبل از ثبت نهایی
          </div>
          <p className="mt-2 text-xs font-bold leading-6 text-amber-800 dark:text-amber-100/80">
            داده‌های فایل ابتدا فقط به‌صورت پیش‌نمایش خوانده شده‌اند. تا زمانی که ثبت نهایی را تأیید نکنید، هیچ تغییری در سیستم ذخیره نمی‌شود.
          </p>
        </div>
        {hasErrors ? (
          <span className="w-fit rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">
            ثبت نهایی تا رفع خطاها غیرفعال است
          </span>
        ) : review.warnings.length ? (
          <span className="w-fit rounded-full bg-orange-100 px-3 py-1 text-xs font-black text-orange-700 dark:bg-orange-500/20 dark:text-orange-200">
            دارای هشدار قابل بررسی
          </span>
        ) : (
          <span className="w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
            آماده ثبت نهایی
          </span>
        )}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="خطاهای مانع ثبت" value={review.errors.length} />
        <StatCard label="هشدارها" value={review.warnings.length} />
        <StatCard label="موارد اضافه‌شده" value={review.additionsCount} />
        <StatCard label="موارد حذف‌شده" value={review.removalsCount} />
      </div>

      {referenceFixes.length ? (
        <div className="mt-3">
          <OrderedReferenceFixBox
            clientTypeOptions={clientTypeOptions}
            currentKeys={currentReferenceKeys}
            data={data}
            items={referenceFixes}
            onClientTypeForClientChange={onClientTypeForClientChange}
            onReferenceValueChange={onReferenceValueChange}
          />
        </div>
      ) : null}

      {projectFixes.length ? (
        <div className="mt-3 grid gap-3">
          {projectFixes.map(({ currentFields, fields, project, index }) => (
            <ImportProjectFixBox
              currentIssueFields={currentFields}
              data={data}
              fields={fields}
              key={`issue-${index}`}
              onProjectFieldChange={onProjectFieldChange}
              originalData={originalData}
              project={project}
              projectIndex={index}
              review={review}
            />
          ))}
        </div>
      ) : null}

      {hasUnsavedFixes ? (
        <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs font-bold leading-6 text-cyan-800 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-200">
          پیش‌نمایش با تغییرات دستی شما دوباره کنترل شده است. برای ذخیره در سیستم، ثبت نهایی را انجام دهید.
        </div>
      ) : null}

      {review.errors.length ? (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-400/30 dark:bg-rose-500/10">
          <div className="text-xs font-black text-rose-700 dark:text-rose-200">خطاهای لازم‌الاصلاح</div>
          <div className="mt-2 grid gap-2">
            {review.errors.map((issue) => (
              <div className="rounded-lg bg-white/80 p-3 text-xs font-bold leading-6 text-slate-700 dark:bg-[#0b1626]/80 dark:text-slate-200" key={issue.id}>
                <div className="font-black text-rose-700 dark:text-rose-200">{issue.message}</div>
                {issue.suggestion ? <div className="mt-1 text-emerald-700 dark:text-emerald-300">پیشنهاد اصلاح: {issue.suggestion}</div> : null}
                {issue.projectName ? <div className="mt-1 text-slate-500 dark:text-slate-400">پروژه: {issue.projectName}</div> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {review.warnings.length ? (
        <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-400/30 dark:bg-orange-500/10">
          <div className="text-xs font-black text-orange-700 dark:text-orange-200">هشدارها</div>
          <div className="mt-2 grid gap-2">
            {review.warnings.map((issue) => (
              <div className="rounded-lg bg-white/80 p-3 text-xs font-bold leading-6 text-slate-700 dark:bg-[#0b1626]/80 dark:text-slate-200" key={issue.id}>
                <div className="font-black text-orange-700 dark:text-orange-200">{issue.message}</div>
                {issue.suggestion ? <div className="mt-1 text-emerald-700 dark:text-emerald-300">پیشنهاد اصلاح: {issue.suggestion}</div> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-3 grid gap-2">
        {review.summary.length ? (
          review.summary.map((item) => (
            <div className="rounded-lg bg-white/75 p-3 dark:bg-[#0b1626]/75" key={item.title}>
              <div className="text-xs font-black text-slate-900 dark:text-white">{item.title}</div>
              <div className="mt-2 grid gap-2 text-xs font-bold leading-6 text-slate-600 dark:text-slate-300 md:grid-cols-3">
                <div>
                  <div className="font-black text-emerald-700 dark:text-emerald-300">اضافه‌شده</div>
                  {item.added.length ? item.added.slice(0, 12).map((value) => <div key={value}>+ {value}</div>) : <div>ندارد</div>}
                </div>
                <div>
                  <div className="font-black text-cyan-700 dark:text-cyan-300">تغییریافته</div>
                  {item.changed.length ? item.changed.slice(0, 12).map((value) => <div key={value}>• {value}</div>) : <div>ندارد</div>}
                </div>
                <div>
                  <div className="font-black text-rose-700 dark:text-rose-300">حذف‌شده</div>
                  {item.removed.length ? item.removed.slice(0, 12).map((value) => <div key={value}>- {value}</div>) : <div>ندارد</div>}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-lg bg-white/75 p-3 text-xs font-bold text-slate-600 dark:bg-[#0b1626]/75 dark:text-slate-300">
            هیچ مورد اضافه‌شده، حذف‌شده یا تغییریافته‌ای برای ثبت پیدا نشد.
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          className="h-10 rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100 hover:text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
          onClick={onCancel}
          type="button"
        >
          لغو بررسی فایل
        </button>
        <button
          className="h-10 rounded-lg border border-cyan-200 bg-cyan-50 px-4 text-sm font-black text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500/20"
          disabled={!hasUnsavedFixes}
          onClick={onApplyFixes}
          type="button"
        >
          اعمال اصلاحات روی پیش‌نمایش
        </button>
        <button
          className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950"
          disabled={!canConfirm}
          onClick={onConfirm}
          type="button"
        >
          تأیید و ثبت نهایی
        </button>
      </div>
    </div>
  );
}
