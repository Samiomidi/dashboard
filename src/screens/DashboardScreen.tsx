import type { ComponentType } from "react";
import { DonutChart } from "../components/charts/DonutChart";
import { ReportableSection } from "../components/feedback/ReportableSection";
import { DatabaseIcon, DocumentIcon } from "../components/icons";
import { BudgetCard } from "../components/dashboard/BudgetCard";
import { KpiCard } from "../components/dashboard/KpiCard";
import { MetricCard } from "../components/dashboard/MetricCard";
import { ProgressCard } from "../components/dashboard/ProgressCard";
import { ProjectInfoCard } from "../components/dashboard/ProjectInfoCard";
import { FilterBar } from "../components/layout/FilterBar";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import { ChartCard } from "../components/ui/ChartCard";
import { buildDashboardBudgetView } from "../services/dashboardAggregationService";
import type {
  DateRangeState,
  FilterOptionGroup,
  FilterSelections,
} from "../services/dashboardFilterService";
import type { PendingBugReportDraft } from "../services/bugReportService";
import type { ProjectRecord } from "../types/dashboard";

interface DashboardScreenProps {
  dateRange: DateRangeState;
  dropdowns: FilterOptionGroup[];
  filteredProjects: ProjectRecord[];
  isDark: boolean;
  isSidebarCollapsed: boolean;
  monthOptions: string[];
  onBackHome: () => void;
  onConfirmDraft: () => void;
  onDateRangeChange: (dateRange: DateRangeState) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onReturnToReporting: () => void;
  onSelectionsChange: (selections: FilterSelections) => void;
  onSidebarToggle: () => void;
  onToggleTheme: () => void;
  optionUniverse: FilterOptionGroup[];
  pendingDraft: ProjectRecord | null;
  SCurveChartComponent: ComponentType<{
    chart: ProjectRecord["dashboard"]["sCurveChart"];
    isDark?: boolean;
  }>;
  selectedProject: ProjectRecord;
  selections: FilterSelections;
}
const MIN_YEAR = 1402;
const MAX_YEAR = 1408;

function formatYear(value: number) {
  return value.toLocaleString("fa-IR", { useGrouping: false });
}

function summarizeSelection(
  filter: FilterOptionGroup,
  selected: string[] = [],
) {
  if (selected.length === filter.options.length) return [];
  if (selected.length === 0) return ["هیچ موردی انتخاب نشده"];
  return selected;
}

function buildAppliedFiltersSummary({
  dateRange,
  monthOptions,
  optionUniverse,
  selections,
}: {
  dateRange: DateRangeState;
  monthOptions: string[];
  optionUniverse: FilterOptionGroup[];
  selections: FilterSelections;
}) {
  const filtersSummary = optionUniverse
    .map((filter) => ({
      label: filter.label,
      values: summarizeSelection(filter, selections[filter.id]),
    }))
    .filter((filter) => filter.values.length > 0);

  const isDateFiltered =
    dateRange.yearRange[0] !== MIN_YEAR ||
    dateRange.yearRange[1] !== MAX_YEAR ||
    dateRange.monthRange[0] !== 1 ||
    dateRange.monthRange[1] !== 12;

  return {
    dateRangeLabel: isDateFiltered
      ? `${monthOptions[dateRange.monthRange[0] - 1]} ${formatYear(dateRange.yearRange[0])} تا ${monthOptions[dateRange.monthRange[1] - 1]} ${formatYear(dateRange.yearRange[1])}`
      : undefined,
    filtersSummary,
  };
}
export default function DashboardScreen({
  SCurveChartComponent,
  dateRange,
  dropdowns,
  filteredProjects,
  isDark,
  isSidebarCollapsed,
  monthOptions,
  onBackHome,
  onConfirmDraft,
  onDateRangeChange,
  onOpenBugReport,
  onReturnToReporting,
  onSelectionsChange,
  onSidebarToggle,
  onToggleTheme,
  optionUniverse,
  pendingDraft,
  selectedProject,
  selections,
}: DashboardScreenProps) {
  const dashboard = buildDashboardBudgetView(selectedProject, filteredProjects);
  const hasSingleProject = filteredProjects.length === 1;
  const hasAnyProject = filteredProjects.length > 0;

  const isDateFiltered =
    dateRange.yearRange[0] !== 1402 ||
    dateRange.yearRange[1] !== 1408 ||
    dateRange.monthRange[0] !== 1 ||
    dateRange.monthRange[1] !== 12;

  const projectNames = filteredProjects.map((project) => project.name);
  const dateRangeLabel = isDateFiltered
    ? `${monthOptions[dateRange.monthRange[0] - 1]} ${formatYear(dateRange.yearRange[0])} تا ${monthOptions[dateRange.monthRange[1] - 1]} ${formatYear(dateRange.yearRange[1])}`
    : undefined;
  const reportContextKey = [
    projectNames.join("|"),
    dateRangeLabel ?? "default-date-range",
  ].join("::");

  const reportContext = {
    projectId: hasSingleProject ? selectedProject.id : undefined,
    projectName: undefined,
    projectNames,
    dateRangeLabel,
  };
  return (
    <>
      <Sidebar isCollapsed={isSidebarCollapsed} onToggle={onSidebarToggle} />
      <main
        className={`min-h-screen pb-28 transition-[margin] duration-300 md:pb-0 ${
          isSidebarCollapsed ? "md:mr-16" : "md:mr-56"
        }`}
      >
        <Header isDark={isDark} onToggleTheme={onToggleTheme} />
        <FilterBar
          dateRange={dateRange}
          dropdowns={dropdowns}
          monthOptions={monthOptions}
          onDateRangeChange={onDateRangeChange}
          onSelectionsChange={onSelectionsChange}
          optionUniverse={optionUniverse}
          selections={selections}
        />

        <section className="flex w-full flex-col gap-4 p-3 sm:p-4 lg:p-6">
          <div className="flex justify-end">
            <button
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={onBackHome}
              type="button"
            >
              بازگشت به خانه
            </button>
          </div>

          {pendingDraft && (
            <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/30 dark:bg-amber-500/10">
              <span className="text-sm font-bold text-amber-800 dark:text-amber-200">
                این داشبورد با ثبت موقت نمایش داده شده است. اگر نتیجه درست است
                تایید نهایی کن.
              </span>
              <div className="flex gap-2">
                <button
                  className="h-9 rounded-lg border border-amber-300 px-3 text-xs font-black text-amber-800 dark:border-amber-400/40 dark:text-amber-200"
                  onClick={onReturnToReporting}
                  type="button"
                >
                  بازگشت برای اصلاح
                </button>
                <button
                  className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-black text-white"
                  onClick={onConfirmDraft}
                  type="button"
                >
                  تایید نهایی
                </button>
              </div>
            </div>
          )}

          {!hasAnyProject ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-400">
              هیچ پروژه‌ای با فیلترهای فعلی پیدا نشد.
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1.5fr)]">
                <ReportableSection
                  area="dashboard"
                  key={`dashboard-budget-card-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-budget-card"
                  sectionTitle="اطلاعات بودجه"
                  {...reportContext}
                >
                  <BudgetCard data={dashboard} />
                </ReportableSection>

                <ReportableSection
                  area="dashboard"
                  key={`dashboard-cost-rows-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-cost-rows"
                  sectionTitle="اطلاعات هزینه‌ها و صورت وضعیت‌ها"
                  {...reportContext}
                >
                  <MetricCard
                    accent="blue"
                    icon={<DatabaseIcon className="h-5 w-5" />}
                    rows={dashboard.costRows}
                    title="اطلاعات هزینه‌ها و صورت وضعیت‌ها"
                  />
                </ReportableSection>

                <ReportableSection
                  area="dashboard"
                  key={`dashboard-contract-rows-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-contract-rows"
                  sectionTitle="اطلاعات قرارداد"
                  {...reportContext}
                >
                  <MetricCard
                    accent="green"
                    icon={<DocumentIcon className="h-5 w-5" />}
                    rows={dashboard.contractRows}
                    title="اطلاعات قرارداد"
                  />
                </ReportableSection>
              </section>

              <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <ReportableSection
                  area="dashboard"
                  key={`dashboard-cost-budget-ratio-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-cost-budget-ratio"
                  sectionTitle="نسبت هزینه به بودجه کل"
                  {...reportContext}
                >
                  <ChartCard title="نسبت هزینه به بودجه کل">
                    <DonutChart
                      {...dashboard.costToBudgetChart}
                      isDark={isDark}
                    />
                  </ChartCard>
                </ReportableSection>

                <ReportableSection
                  area="dashboard"
                  key={`dashboard-kpis-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-kpis"
                  sectionTitle="شاخص‌های کلیدی"
                  {...reportContext}
                >
                  <KpiCard kpis={dashboard.kpis} />
                </ReportableSection>

                <ReportableSection
                  area="dashboard"
                  key={`dashboard-budget-usage-ratio-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-budget-usage-ratio"
                  sectionTitle="نسبت بودجه مصرف شده"
                  {...reportContext}
                >
                  <ChartCard
                    className="md:col-span-2 xl:col-span-1"
                    title="نسبت بودجه مصرف شده"
                  >
                    <DonutChart
                      {...dashboard.budgetUsageChart}
                      isDark={isDark}
                    />
                  </ChartCard>
                </ReportableSection>
              </section>

              {hasSingleProject ? (
                <>
                  <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                    <ReportableSection
                      area="dashboard"
                      key={`dashboard-progress-card-${reportContextKey}`}
                      onOpenBugReport={onOpenBugReport}
                      sectionId="dashboard-progress-card"
                      sectionTitle="پیشرفت فیزیکی پروژه"
                      {...reportContext}
                    >
                      <ProgressCard progress={dashboard.progress} />
                    </ReportableSection>

                    <ReportableSection
                      area="dashboard"
                      className="xl:col-span-2"
                      key={`dashboard-scurve-${reportContextKey}`}
                      onOpenBugReport={onOpenBugReport}
                      sectionId="dashboard-scurve"
                      sectionTitle="نمودار S-Curve پروژه"
                      {...reportContext}
                    >
                      <ChartCard
                        className="min-h-[340px]"
                        title="نمودار S-Curve پروژه"
                        titleAlign="left"
                      >
                        <SCurveChartComponent
                          chart={dashboard.sCurveChart}
                          isDark={isDark}
                        />
                      </ChartCard>
                    </ReportableSection>
                  </section>

                  <ReportableSection
                    area="dashboard"
                    key={`dashboard-project-info-${reportContextKey}`}
                    onOpenBugReport={onOpenBugReport}
                    sectionId="dashboard-project-info"
                    sectionTitle="اطلاعات تکمیلی پروژه"
                    {...reportContext}
                  >
                    <ProjectInfoCard
                      info={dashboard.projectInfo}
                      status={dashboard.projectStatus}
                    />
                  </ReportableSection>
                </>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
                  برای نمایش پیشرفت فیزیکی، نمودار S-Curve و اطلاعات تکمیلی، فقط
                  یک پروژه را از فیلترها انتخاب کن.
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
