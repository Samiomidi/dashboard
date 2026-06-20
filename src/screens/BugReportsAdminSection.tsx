import type { BugReportItem, BugReportScreenshot } from "../types/dashboard";

function getContext(report: BugReportItem, screenshot: BugReportScreenshot) {
  return {
    area: screenshot.area ?? report.area,
    dashboardFilterState: screenshot.dashboardFilterState ?? report.dashboardFilterState,
    dateRangeLabel: screenshot.dateRangeLabel ?? report.dateRangeLabel,
    filtersSummary: screenshot.filtersSummary ?? report.filtersSummary,
    projectId: screenshot.projectId ?? report.projectId,
    projectName: screenshot.projectName ?? report.projectName,
    projectNames: screenshot.projectNames ?? report.projectNames,
    sectionId: screenshot.sectionId ?? report.sectionId,
    sectionTitle: screenshot.sectionTitle ?? report.sectionTitle,
  };
}

function openScreenshotState(report: BugReportItem, screenshot: BugReportScreenshot) {
  const context = getContext(report, screenshot);
  window.dispatchEvent(new CustomEvent("bugreport:open-screenshot-state", {
    detail: {
      area: context.area,
      dashboardFilterState: context.dashboardFilterState,
      projectId: context.projectId,
      projectName: context.projectName,
      projectNames: context.projectNames,
      returnBugReportId: report.id,
      returnScreenshotId: screenshot.id,
      sectionId: context.sectionId,
    },
  }));
}

function ContextChip({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-[#0b1626]">
      <div className="text-[11px] font-black text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-1 text-xs font-black leading-6 text-slate-800 dark:text-slate-100">{values.join("، ")}</div>
    </div>
  );
}

function reportScreenshots(report: BugReportItem): BugReportScreenshot[] {
  return report.screenshots?.length
    ? report.screenshots
    : [{
        area: report.area,
        dashboardFilterState: report.dashboardFilterState,
        dataUrl: report.screenshotDataUrl,
        dateRangeLabel: report.dateRangeLabel,
        filtersSummary: report.filtersSummary,
        id: `${report.id}-screenshot-1`,
        number: 1,
        projectId: report.projectId,
        projectName: report.projectName,
        projectNames: report.projectNames,
        sectionId: report.sectionId,
        sectionTitle: report.sectionTitle,
      }];
}

function getProjects(context: ReturnType<typeof getContext>) {
  return context.projectNames?.length ? context.projectNames : context.projectName ? [context.projectName] : [];
}

function getOpenButtonLabel(area: string) {
  if (area === "reporting") return "دیدن همین حالت در گزارش‌دهی";
  if (area === "admin") return "دیدن همین حالت در ادمین";
  return "دیدن همین حالت در داشبورد";
}

function canOpenContext(context: ReturnType<typeof getContext>) {
  if (context.area === "dashboard") return Boolean(context.dashboardFilterState);
  if (context.area === "reporting") return Boolean(context.projectId || context.projectName || context.projectNames?.length);
  return true;
}

export function BugReportsAdminSection({ reports }: { reports: BugReportItem[] }) {
  if (!reports.length) {
    return <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">هنوز هیچ گزارش باگی ثبت نشده است.</div>;
  }

  return (
    <div className="grid gap-3">
      {reports.map((report) => {
        const screenshots = reportScreenshots(report);
        return (
          <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]" data-bug-report-id={report.id} key={report.id}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-sm font-black text-slate-900 dark:text-white">گزارش باگ - {report.sectionTitle}</div>
                <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{new Date(report.createdAt).toLocaleString("fa-IR")}</div>
              </div>
              <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600 dark:bg-slate-800 dark:text-slate-300">{screenshots.length} اسکرین‌شات</div>
            </div>

            {report.message ? <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm font-bold leading-7 text-slate-700 dark:bg-[#0b1626] dark:text-slate-200 whitespace-pre-wrap">{report.message}</div> : null}

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {screenshots.map((screenshot) => {
                const context = getContext(report, screenshot);
                const projects = getProjects(context);
                const sectionTitle = context.sectionTitle || "بخش نامشخص";
                return (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626]" data-bug-screenshot-id={screenshot.id} key={screenshot.id}>
                    <div className="flex flex-col gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="text-xs font-black text-slate-700 dark:text-slate-200">اسکرین‌شات {screenshot.number}</div>
                        <div className="mt-1 text-[11px] font-black text-amber-700 dark:text-amber-300">بخش: {sectionTitle}</div>
                      </div>
                      <button className="h-9 rounded-lg bg-emerald-600 px-3 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!canOpenContext(context)} onClick={() => openScreenshotState(report, screenshot)} type="button">
                        {getOpenButtonLabel(context.area)}
                      </button>
                    </div>
                    <img alt={`اسکرین‌شات ${screenshot.number} - ${sectionTitle}`} className="max-h-80 w-full object-contain" src={screenshot.dataUrl} />
                    <div className="grid gap-2 p-3 md:grid-cols-2">
                      <ContextChip label="بخش نرم‌افزار" values={[sectionTitle]} />
                      <ContextChip label="پروژه‌های فیلترشده" values={projects} />
                      {context.dateRangeLabel ? <ContextChip label="بازه تاریخ" values={[context.dateRangeLabel]} /> : null}
                      {context.filtersSummary?.map((filter) => <ContextChip key={`${screenshot.id}-${filter.label}`} label={filter.label} values={filter.values} />)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
