import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { effectiveRoleId, ensureAccessControl, userFullName } from "../components/admin/RolesUsersAdminSection";
import { ReadOnlyField, SelectField, TextField } from "../components/forms/Fields";
import { BugReportConversation } from "../components/feedback/BugReportConversation";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import type { BugReportItem, DashboardData } from "../types/dashboard";

const REQUIRED_ERROR = "این فیلد تکمیل نشده است";
const CONTRACT_FINANCIAL_TYPES = ["ریالی", "ارزی", "ریالی، ارزی"];
const CURRENCY_OPTIONS = ["دلار", "یورو", "پوند", "یوان", "درهم"];

function required(value: unknown) {
  return String(value ?? "").trim() ? undefined : REQUIRED_ERROR;
}

function getProjectsUsingValue(data: DashboardData, section: string, value: string) {
  const normalizedValue = String(value ?? "").trim();
  if (!normalizedValue) return [];
  return data.projects.filter((project) => {
    if (section === "clients") return project.client === normalizedValue;
    if (section === "statuses") return project.status === normalizedValue;
    if (section === "managers") return project.manager === normalizedValue;
    if (section === "costCenters") return project.costCenterCode === normalizedValue;
    if (section === "projects") return project.id === normalizedValue;
    if (section === "clientTypes") return project.clientType === normalizedValue;
    return false;
  });
}

function ConnectedProjectsPanel({ onProjectClick, projects, title = "پروژه‌های متصل" }: { onProjectClick?: (project: { id: string; name: string }) => void; projects: Array<{ id: string; name: string }>; title?: string }) {
  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-[#132136]">
      <div className="text-xs font-black text-slate-500 dark:text-slate-400">{title}</div>
      {projects.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {projects.map((project) => (
            <button className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300" key={project.id} onClick={() => onProjectClick?.(project)} type="button">
              {project.name}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-2 text-xs font-bold text-slate-500 dark:text-slate-400">هنوز پروژه‌ای متصل نشده است.</div>
      )}
    </div>
  );
}

function openImageDataUrl(dataUrl: string) {
  try {
    const [header, payload = ""] = dataUrl.split(",");
    const mime = header.match(/data:(.*?);base64/)?.[1] || "image/png";
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
    if (opened) window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    else window.location.href = dataUrl;
  } catch {
    window.open(dataUrl, "_blank", "noopener,noreferrer");
  }
}

type ConfirmState = {
  confirmLabel: string;
  description: ReactNode;
  isDanger?: boolean;
  onConfirm?: () => void;
  title: string;
};

export function BugReportsAdminSection({ canReopen, currentUserId, onClose, onMarkRead, onReopen, onReply, reports, searchQuery = "" }: { canReopen: boolean; currentUserId: string; onClose: (reportId: string) => void; onMarkRead: (reportId: string) => void; onReopen: (reportId: string) => void; onReply: (reportId: string, message: string) => void; reports: BugReportItem[]; searchQuery?: string }) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [selectedReportId, setSelectedReportId] = useState("");
  const [closingReportId, setClosingReportId] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const searchableText = (report: BugReportItem) => {
    const screenshotMetadata = (report.screenshots ?? []).flatMap((screenshot) => [
      screenshot.sectionTitle,
      screenshot.routeLabel,
      screenshot.routePath,
      screenshot.projectName,
      ...(screenshot.projectNames ?? []),
      screenshot.reporterName,
      screenshot.browserName,
      browserVersion(screenshot.userAgent),
      deviceDetails(screenshot.userAgent, screenshot.deviceModel).type,
      deviceDetails(screenshot.userAgent, screenshot.deviceModel).model,
      screenshot.deviceModel,
      screenshot.ipAddress,
      screenshot.userMessage,
      ...(screenshot.filtersSummary ?? []).flatMap((filter) => [filter.label, ...filter.values]),
    ]);
    return [
      report.senderUserName,
      report.sectionTitle,
      report.projectName,
      ...(report.projectNames ?? []),
      report.message,
      report.area,
      report.status,
      report.dateRangeLabel,
      ...(report.filtersSummary ?? []).flatMap((filter) => [filter.label, ...filter.values]),
      ...(report.attachments ?? []).map((attachment) => attachment.name),
      ...(report.messages ?? []).flatMap((message) => [message.senderUserName, message.message]),
      ...screenshotMetadata,
    ].filter(Boolean).join(" ").toLocaleLowerCase();
  };
  const searchIndex = useMemo(() => reports
    .filter((report) => (report.recipientType ?? "admin") === "admin")
    .map((report) => ({ report, text: searchableText(report) }))
    .sort((left, right) => new Date(right.report.messages?.at(-1)?.createdAt ?? right.report.createdAt).getTime() - new Date(left.report.messages?.at(-1)?.createdAt ?? left.report.createdAt).getTime()), [reports]);
  const visibleReports = useMemo(() => {
    const q = deferredSearchQuery.trim().toLocaleLowerCase();
    return searchIndex
      .filter((entry) => !q || entry.text.includes(q))
      .map((entry) => entry.report);
  }, [deferredSearchQuery, searchIndex]);
  const selectedReport = visibleReports.find((report) => report.id === selectedReportId) ?? visibleReports[0];
  const reportIsUnread = (report: BugReportItem) => (report.messages ?? []).some((item) => item.seenByUserIds && !item.seenByUserIds.includes(currentUserId));
  useEffect(() => {
    if (selectedReport && reportIsUnread(selectedReport)) onMarkRead(selectedReport.id);
  }, [onMarkRead, selectedReport]);
  if (!visibleReports.length) return <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">گزارشی برای نمایش وجود ندارد.</div>;
  function openScreenshotState(report: BugReportItem, screenshot: NonNullable<BugReportItem["screenshots"]>[number]) {
    window.dispatchEvent(
      new CustomEvent("bugreport:open-screenshot-state", {
        detail: {
          area: screenshot.area ?? report.area,
          dashboardFilterState: screenshot.dashboardFilterState ?? report.dashboardFilterState,
          projectId: screenshot.projectId ?? report.projectId,
          projectName: screenshot.projectName ?? report.projectName,
          projectNames: screenshot.projectNames ?? report.projectNames,
          returnBugReportId: report.id,
          returnScreenshotId: screenshot.id,
          routePath: screenshot.routePath,
          sectionId: screenshot.sectionId ?? report.sectionId,
        },
      }),
    );
  }
  function screenshotProjectLabel(screenshot: Partial<NonNullable<BugReportItem["screenshots"]>[number]>) {
    return screenshot.projectNames?.length ? screenshot.projectNames.join("، ") : screenshot.projectName;
  }
  function browserVersion(userAgent = "") {
    return userAgent.match(/(?:Edg|Chrome|Firefox|Version)\/([\d.]+)/)?.[1];
  }
  function deviceDetails(userAgent = "", deviceModel = "") {
    const mobile = /Mobi|Android|iPhone|iPad/i.test(userAgent) || /موبایل|تبلت/i.test(deviceModel);
    return { model: mobile ? deviceModel.split(" - ").slice(1).join(" - ") || undefined : undefined, type: mobile ? "موبایل" : "دسکتاپ" };
  }
  function reportListStatus(report: BugReportItem) {
    if (report.status === "resolved") return { label: "بسته", tone: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300" };
    if (reportIsUnread(report)) return { label: "جدید", tone: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" };
    if ((report.messages?.length ?? 0) > 1 && report.messages?.at(-1)?.senderUserId !== currentUserId) return { label: "پاسخ داده‌شده", tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" };
    return { label: "خوانده‌شده", tone: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300" };
  }
  return (
    <div className="grid gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
      <div className="grid content-start gap-3 lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto lg:overscroll-contain">
        {visibleReports.map((report) => {
          const status = reportListStatus(report);
          const latestMessage = report.messages?.at(-1)?.message ?? report.message;
          const latestAt = report.messages?.at(-1)?.createdAt ?? report.createdAt;
          return <button className={`rounded-lg border p-4 text-right shadow-sm transition ${reportIsUnread(report) ? "border-r-4 border-r-cyan-500 bg-cyan-50/80 dark:bg-cyan-500/10" : "bg-white dark:bg-[#132136]"} ${selectedReport?.id === report.id ? "border-emerald-400 ring-2 ring-emerald-500/15" : "border-slate-200 dark:border-slate-700"}`} data-bug-report-id={report.id} key={report.id} onClick={() => setSelectedReportId(report.id)} type="button"><div className="flex items-start justify-between gap-2"><div><div className={`${reportIsUnread(report) ? "font-black" : "font-bold"} text-slate-900 dark:text-white`}>{report.sectionTitle}</div><div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{report.senderUserName ?? "نامشخص"}</div></div><span className={`rounded-full px-2 py-1 text-[11px] font-black ${status.tone}`}>{status.label}</span></div><div className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">{new Date(latestAt).toLocaleString("fa-IR")}</div><div className={`mt-2 line-clamp-2 text-xs leading-6 text-slate-600 dark:text-slate-300 ${reportIsUnread(report) ? "font-black" : "font-bold"}`}>{latestMessage}</div></button>;
        })}
      </div>
      <div className="grid content-start gap-3">
      {[selectedReport].filter((report): report is BugReportItem => Boolean(report)).map((report) => {
        const screenshots = report.screenshots?.length
          ? report.screenshots
          : report.screenshotDataUrl
            ? [{ dataUrl: report.screenshotDataUrl, id: `${report.id}-legacy-shot`, number: 1, routeLabel: report.sectionTitle }]
            : [];
        return (
          <article className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]" data-bug-report-id={report.id} key={report.id}>
            <div className="mb-3 flex justify-end">{report.status === "resolved" ? (canReopen ? <button className="h-9 rounded-lg border border-emerald-300 px-3 text-xs font-black text-emerald-700 dark:text-emerald-300" onClick={() => onReopen(report.id)} type="button">بازگشایی گزارش</button> : null) : <button className="h-9 rounded-lg border border-rose-300 px-3 text-xs font-black text-rose-700 dark:text-rose-300" onClick={() => setClosingReportId(report.id)} type="button">بستن گزارش</button>}</div>
            {screenshots.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {screenshots.map((screenshot) => (
                  <figure className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626]" data-bug-screenshot-id={screenshot.id} key={screenshot.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 text-xs font-black text-slate-600 dark:border-slate-700 dark:text-slate-300">
                      <span>اسکرین‌شات {screenshot.number}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button className="rounded-md border border-emerald-300 bg-emerald-600 px-2 py-1 text-[11px] font-black text-white transition hover:bg-emerald-700 hover:text-white dark:border-emerald-300/40 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400 dark:hover:text-emerald-950" onClick={() => openScreenshotState(report, screenshot)} type="button">رفتن به وضعیت</button>
                      </div>
                    </div>
                    <button className="block w-full cursor-zoom-in" onClick={() => openImageDataUrl(screenshot.dataUrl)} type="button">
                      <img alt={`اسکرین‌شات ${screenshot.number}`} className="max-h-72 w-full bg-slate-950 object-contain" src={screenshot.dataUrl} />
                    </button>
                    {(screenshot.routeLabel || screenshot.routePath) ? (
                      <figcaption className="grid gap-1 px-3 py-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                        {screenshot.routeLabel ? <span className="text-emerald-700 dark:text-emerald-300">{screenshot.routeLabel}</span> : null}
                        {screenshot.routePath ? <span className="text-left" dir="ltr">{screenshot.routePath}</span> : null}
                      </figcaption>
                    ) : null}
                    <div className="grid gap-2 border-t border-slate-200 px-3 py-3 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                      <div className="grid gap-1 rounded-lg bg-white/70 p-2 dark:bg-[#132136]">
                        <div>بخش/صفحه: {screenshot.sectionTitle ?? screenshot.routeLabel ?? report.sectionTitle}</div>
                        <div>پروژه‌های فیلترشده: {screenshotProjectLabel(screenshot) ?? "بدون فیلتر پروژه"}</div>
                        <div>گزارش‌دهنده: {screenshot.reporterName ?? report.senderUserName ?? "نامشخص"}</div>
                        <div>مرورگر: {screenshot.browserName ?? "نامشخص"}</div>
                        {browserVersion(screenshot.userAgent) ? <div>نسخه مرورگر: {browserVersion(screenshot.userAgent)}</div> : null}
                        <div>نوع دستگاه: {deviceDetails(screenshot.userAgent, screenshot.deviceModel).type}</div>
                        {deviceDetails(screenshot.userAgent, screenshot.deviceModel).model ? <div>مدل دستگاه: {deviceDetails(screenshot.userAgent, screenshot.deviceModel).model}</div> : null}
                        {screenshot.ipAddress && screenshot.ipAddress !== "نامشخص" ? <div>IP: {screenshot.ipAddress}</div> : null}
                      </div>
                    </div>
                  </figure>
                ))}
              </div>
            ) : null}
            {report.attachments?.length ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#0b1626]">
                <div className="text-xs font-black text-slate-900 dark:text-white">ضمیمه‌ها</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {report.attachments.map((attachment) => (
                    <a className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-200 dark:hover:text-emerald-300" download={attachment.name} href={attachment.dataUrl} key={attachment.id}>
                      {attachment.name}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
              <div className="text-xs font-black text-slate-900 dark:text-white">گفت‌وگو</div>
              <BugReportConversation currentUserId={currentUserId} onReply={(reply) => { onReply(report.id, reply); setReplies((items) => ({ ...items, [report.id]: "" })); }} reply={replies[report.id] ?? ""} report={report} setReply={(value) => setReplies((items) => ({ ...items, [report.id]: value }))} />
            </div>
          </article>
        );
      })}
      </div>
      <ConfirmModal cancelLabel="انصراف" confirmLabel="بستن گزارش" description="بستن این گزارش به این معناست که اقدامات اصلاحی لازم انجام شده است. پس از بسته‌شدن، گفت‌وگو دیگر قابل ادامه نیست و گزارش بایگانی خواهد شد. آیا از بستن گزارش مطمئن هستید؟" isDanger isOpen={Boolean(closingReportId)} onCancel={() => setClosingReportId("")} onConfirm={() => { if (closingReportId) onClose(closingReportId); setClosingReportId(""); }} title="بستن گزارش" />
    </div>
  );
}
export function SimpleOptionsAdminSection({ data, label, onChange, onConfirmAction, onProjectClick, searchQuery = "", section, tools, values }: any) {
  function updateValues(nextValues: string[]) {
    const next = tools.clone(data);
    if (section === "clientTypes") tools.setDraftFilterOptions(next, "clientType", nextValues);
    if (section === "statuses") tools.setDraftFilterOptions(next, "status", nextValues);
    if (section === "managers") next.filters.projectManagers = nextValues;
    if (section === "costCenters") next.filters.costCenterCodes = nextValues;
    onChange(next);
  }

  const visibleValues = values.map((value: string, index: number) => ({ index, value })).filter(({ value }: any) => tools.matchesSearch([value, label], searchQuery));
  return (
    <div className="grid gap-3">
      {visibleValues.map(({ index, value }: any) => (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={`${section}-${index}`}>
          <div className="flex gap-2">
            <TextField error={required(value)} label={label} onChange={(nextValue) => updateValues(values.map((item: string, itemIndex: number) => (itemIndex === index ? nextValue : item)))} value={value} />
            <button className="mt-5 h-10 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700" onClick={() => onConfirmAction({ confirmLabel: `حذف ${label}`, description: `مقدار «${value || "بدون عنوان"}» حذف شود؟`, isDanger: true, onConfirm: () => updateValues(values.filter((_: string, itemIndex: number) => itemIndex !== index)), title: `حذف ${label}` } satisfies ConfirmState)} type="button">حذف</button>
          </div>
          <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={getProjectsUsingValue(data, section, value).map((project) => ({ id: project.id, name: project.name }))} />
        </div>
      ))}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => updateValues([...values, ""])} type="button">افزودن {label}</button>
    </div>
  );
}

export function ClientsAdminSection({ data, onChange, onConfirmAction, onProjectClick, searchQuery = "", tools }: any) {
  const clientTypes = tools.getFilterOptions(data, "clientType");
  const clientTypeMap = tools.getClientTypeMap(data);
  const clients = tools.getFilterOptions(data, "client");
  const visibleClients = clients.filter((client: string) => tools.matchesSearch([client, clientTypeMap[client]], searchQuery));

  function updateClient(oldClient: string, nextClient: string, nextType: string) {
    const next = tools.clone(data);
    next.projects = next.projects.map((project: any) => (project.client === oldClient ? { ...project, client: nextClient, clientType: nextType } : project));
    tools.setDraftFilterOptions(next, "client", Array.from(new Set(next.projects.map((project: any) => project.client).filter(Boolean))));
    onChange(next);
  }

  return (
    <div className="grid gap-3">
      {visibleClients.map((client: string) => (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={client}>
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,240px)_auto]">
            <TextField error={required(client)} label="نام کارفرما" onChange={(value) => updateClient(client, value, clientTypeMap[client] ?? "")} value={client} />
            <SelectField error={required(clientTypeMap[client])} label="نوع کارفرما" onChange={(value) => updateClient(client, client, value)} options={clientTypes} value={clientTypeMap[client] ?? ""} />
            <button className="mt-5 h-10 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700" onClick={() => onConfirmAction({ confirmLabel: "حذف کارفرما", description: `کارفرمای «${client}» حذف شود؟`, isDanger: true, onConfirm: () => updateClient(client, "", ""), title: "حذف کارفرما" } satisfies ConfirmState)} type="button">حذف</button>
          </div>
          <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={getProjectsUsingValue(data, "clients", client).map((project) => ({ id: project.id, name: project.name }))} />
        </div>
      ))}
    </div>
  );
}

export function ProjectManagersReadOnlySection({ data, onProjectClick, searchQuery = "", tools }: any) {
  const accessControl = ensureAccessControl(data);
  const projectManagers = accessControl.users.filter((user) => user.title === "مدیر پروژه");
  const visibleManagers = projectManagers.filter((user) => {
    const assignedProjects = data.projects.filter((project) => user.projectIds.includes(project.id));
    return tools.matchesSearch([userFullName(user), user.username, user.email, user.mobile, user.personnelCode, user.status === "active" ? "فعال" : "غیرفعال", assignedProjects.map((project) => project.name).join(" ")], searchQuery);
  });

  if (!visibleManagers.length) {
    return <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">کاربری با سمت مدیر پروژه برای نمایش وجود ندارد.</div>;
  }

  return (
    <div className="grid gap-3">
      {visibleManagers.map((user) => {
        const assignedProjects = data.projects.filter((project) => user.projectIds.includes(project.id));
        return (
          <article className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]" key={user.id}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{userFullName(user)}</h3>
                <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{user.username}</div>
              </div>
              <span className={`w-fit rounded-full px-3 py-1 text-xs font-black ${user.status === "active" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"}`}>{user.status === "active" ? "فعال" : "غیرفعال"}</span>
            </div>
            <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={assignedProjects.map((project) => ({ id: project.id, name: project.name }))} title="پروژه‌های متصل‌شده" />
          </article>
        );
      })}
    </div>
  );
}

export function ProjectsAdminSection({ activeProjectHighlight, data, onChange, onConfirmAction, onProjectClick, searchQuery = "", tools }: any) {
  const statuses = tools.getFilterOptions(data, "status");
  const clients = tools.getFilterOptions(data, "client");
  const clientTypeMap = tools.getClientTypeMap(data);
  const accessControl = ensureAccessControl(data);
  const managerUsers = accessControl.users.filter((user) => user.title === "مدیر پروژه" || effectiveRoleId(user) === "dataContributor");
  const managerNameById = new Map(managerUsers.map((user) => [user.id, userFullName(user)]));
  const managerNameByProjectId = new Map<string, string>();
  managerUsers.forEach((user) => user.projectIds.forEach((projectId) => managerNameByProjectId.set(projectId, userFullName(user))));
  const costCenters = data.filters.costCenterCodes;
  const visibleProjects = data.projects.filter((project: any) => tools.matchesSearch([project.id, project.name, project.status, project.client, clientTypeMap[project.client] ?? project.clientType, project.managerUserId, managerNameByProjectId.get(project.id) ?? managerNameById.get(project.managerUserId) ?? project.manager, project.costCenterCode, project.contractFinancialType, project.currencyType], searchQuery));

  function projectError(project: any, field: string) {
    if (field === "clientType") return project.client && !clientTypeMap[project.client] ? REQUIRED_ERROR : undefined;
    if (field === "currencyType") return (project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && !project.currencyType ? REQUIRED_ERROR : undefined;
    if (field === "manager") return undefined;
    return required(project[field]);
  }

  function updateProject(projectId: string, patch: Record<string, any>) {
    const next = tools.clone(data);
    next.projects = next.projects.map((project: any) => {
      if (project.id !== projectId) return project;
      const updated = { ...project, ...patch };
      if (patch.client !== undefined) updated.clientType = clientTypeMap[patch.client] ?? "";
      if (patch.contractFinancialType === "ریالی") updated.currencyType = "";
      updated.dashboard.projectInfo[0][1] = updated.client;
      updated.dashboard.projectInfo[1][1] = updated.id;
      updated.dashboard.projectInfo[2][1] = managerNameByProjectId.get(updated.id) ?? managerNameById.get(updated.managerUserId) ?? updated.manager ?? "";
      updated.dashboard.projectStatus = updated.status;
      return updated;
    });
    onChange(next);
  }

  function addProject() {
    const template = data.projects[0] ?? tools.initialDashboardData.projects[0];
    const next = tools.clone(data);
    const project = tools.buildAdminProject({ id: "", name: "", status: "", client: "", clientType: "", manager: "", managerUserId: "", costCenterCode: "", contractFinancialType: "ریالی", currencyType: "" }, template);
    next.projects = [...next.projects, project];
    onChange(next);
  }

  function removeProject(projectKey: string) {
    const next = tools.clone(data);
    next.projects = next.projects.filter((project: any) => project.id !== projectKey);
    onChange(next);
  }

  return (
    <div className="grid gap-3">
      {visibleProjects.map((project: any, index: number) => {
        const managerValue = managerNameByProjectId.get(project.id) ?? managerNameById.get(project.managerUserId) ?? project.manager ?? "";
        const projectKey = project.id || project.name || `new-${index}`;
        const fieldPrefix = `admin-project-${projectKey}`;
        return (
          <div className={`rounded-lg border p-3 transition-all duration-700 ${activeProjectHighlight === project.id ? "border-emerald-400 bg-emerald-50/70" : "border-slate-200 dark:border-slate-700"}`} data-project-focus-id={project.id} key={`project-row-${projectKey}`}>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
              <TextField autoComplete="new-password" error={projectError(project, "name")} label="نام پروژه" name={`${fieldPrefix}-name`} onChange={(value) => updateProject(project.id, { name: value })} value={project.name} />
              <TextField autoComplete="new-password" error={projectError(project, "id")} label="کد پروژه" name={`${fieldPrefix}-id`} onChange={(value) => updateProject(project.id, { id: value })} value={project.id} />
              <SelectField autoComplete="new-password" error={projectError(project, "status")} label="وضعیت کلان" name={`${fieldPrefix}-status`} onChange={(value) => updateProject(project.id, { status: value })} options={statuses} value={project.status} />
              <SelectField autoComplete="new-password" error={projectError(project, "client")} label="کارفرما" name={`${fieldPrefix}-client`} onChange={(value) => updateProject(project.id, { client: value })} options={clients} value={project.client} />
              <div className="grid gap-1"><ReadOnlyField label="نوع کارفرما" value={clientTypeMap[project.client] ?? project.clientType ?? ""} />{projectError(project, "clientType") ? <span className="text-xs font-bold text-rose-500">{REQUIRED_ERROR}</span> : null}</div>
              <ReadOnlyField label="مدیر پروژه" value={managerValue || "هنوز متصل نشده"} />
              <SelectField autoComplete="new-password" error={projectError(project, "costCenterCode")} label="کد مرکز هزینه" name={`${fieldPrefix}-cost-center`} onChange={(value) => updateProject(project.id, { costCenterCode: value })} options={costCenters} value={project.costCenterCode} />
              <SelectField autoComplete="new-password" error={projectError(project, "contractFinancialType")} label="نوع مالی قرارداد" name={`${fieldPrefix}-contract-financial-type`} onChange={(value) => updateProject(project.id, { contractFinancialType: value })} options={CONTRACT_FINANCIAL_TYPES} value={project.contractFinancialType ?? "ریالی"} />
              {(project.contractFinancialType === "ارزی" || project.contractFinancialType === "ریالی، ارزی") && <SelectField autoComplete="new-password" error={projectError(project, "currencyType")} label="نوع ارز" name={`${fieldPrefix}-currency-type`} onChange={(value) => updateProject(project.id, { currencyType: value })} options={CURRENCY_OPTIONS} value={project.currencyType ?? ""} />}
              <button className="h-10 self-end rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-black text-rose-700" onClick={() => onConfirmAction({ confirmLabel: "حذف پروژه", description: `پروژه «${project.name || "بدون نام"}» حذف شود؟`, isDanger: true, onConfirm: () => removeProject(project.id), title: "حذف پروژه" } satisfies ConfirmState)} type="button">حذف پروژه</button>
            </div>
            <ConnectedProjectsPanel onProjectClick={onProjectClick} projects={[{ id: project.id, name: project.name }]} title="پروژه متصل" />
          </div>
        );
      })}
      <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700" onClick={addProject} type="button">افزودن پروژه</button>
    </div>
  );
}
