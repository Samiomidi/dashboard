import { useEffect, type ComponentType } from "react";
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
import {
  COST_TO_BUDGET_FORMULA,
  COST_TO_BUDGET_SOURCE,
} from "../services/dashboardDataService";
import {
  FINANCIAL_REALIZATION_FORMULA,
  FINANCIAL_REALIZATION_SOURCE,
} from "../services/financialRealizationService";
import type {
  DateRangeState,
  FilterOptionGroup,
  FilterSelections,
} from "../services/dashboardFilterService";
import type { PendingBugReportDraft } from "../services/bugReportService";
import type { DelegationContext, ProjectRecord } from "../types/dashboard";

interface DashboardScreenProps {
  approvalPreview?: boolean;
  approvalStampApproverName?: string;
  dateRange: DateRangeState;
  dropdowns: FilterOptionGroup[];
  delegationContext?: DelegationContext;
  filteredProjects: ProjectRecord[];
  isDark: boolean;
  isSidebarCollapsed: boolean;
  monthOptions: string[];
  onBackHome: () => void;
  onConfirmDraft: () => void;
  onDateRangeChange: (dateRange: DateRangeState) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onReturnToReporting: () => void;
  onReturnToInbox: () => void;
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

function cloneSelections(selections: FilterSelections): FilterSelections {
  return {
    projects: [...selections.projects],
    status: [...selections.status],
    clientType: [...selections.clientType],
    client: [...selections.client],
    manager: [...selections.manager],
    costCenter: [...selections.costCenter],
  };
}

function optionsFor(
  optionUniverse: FilterOptionGroup[],
  id: keyof FilterSelections,
) {
  return [
    ...(optionUniverse.find((filter) => filter.id === id)?.options ?? []),
  ];
}

export default function DashboardScreen({
  approvalPreview = false,
  approvalStampApproverName,
  SCurveChartComponent,
  dateRange,
  delegationContext,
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
  onReturnToInbox,
  onSelectionsChange,
  onSidebarToggle,
  onToggleTheme,
  optionUniverse,
  pendingDraft,
  selectedProject,
  selections,
}: DashboardScreenProps) {
  const dashboardProject = pendingDraft ?? selectedProject;
  const selectedProjectDelegationSources =
    delegationContext?.sourceByProjectId[dashboardProject.id] ?? [];
  const dashboardProjects = pendingDraft ? [pendingDraft] : filteredProjects;
  const dashboard = buildDashboardBudgetView(
    dashboardProject,
    dashboardProjects,
  );
  const hasSingleProject = dashboardProjects.length === 1;
  const hasAnyProject = dashboardProjects.length > 0;
  const projectNames = dashboardProjects.map((project) => project.name);
  const projectOptionCount = optionsFor(optionUniverse, "projects").length;
  const singleSelectedProject =
    selections.projects.length === 1 &&
    selections.projects.length < projectOptionCount
      ? dashboardProjects[0]
      : undefined;
  const selectedProjectSummary = singleSelectedProject
    ? {
        name: singleSelectedProject.name,
        manager: singleSelectedProject.manager,
        status: singleSelectedProject.status,
      }
    : undefined;
  const { dateRangeLabel, filtersSummary } = buildAppliedFiltersSummary({
    dateRange,
    monthOptions,
    optionUniverse,
    selections,
  });
  const reportContextKey = [
    projectNames.join("|"),
    dateRangeLabel ?? "default-date-range",
  ].join("::");
  const reportContext = {
    dashboardFilterState: {
      dateRange: {
        monthRange: [...dateRange.monthRange] as [number, number],
        yearRange: [...dateRange.yearRange] as [number, number],
      },
      selections: cloneSelections(selections),
    },
    dateRangeLabel,
    filtersSummary,
    projectId: hasSingleProject ? dashboardProject.id : undefined,
    projectName: undefined,
    projectNames,
  };

  useEffect(() => {
    if (!pendingDraft) return;

    onDateRangeChange({ monthRange: [1, 12], yearRange: [MIN_YEAR, MAX_YEAR] });
    onSelectionsChange({
      projects: [pendingDraft.name],
      status: optionsFor(optionUniverse, "status"),
      clientType: optionsFor(optionUniverse, "clientType"),
      client: optionsFor(optionUniverse, "client"),
      manager: optionsFor(optionUniverse, "manager"),
      costCenter: optionsFor(optionUniverse, "costCenter"),
    });
  }, [onDateRangeChange, onSelectionsChange, optionUniverse, pendingDraft]);

  return (
    <>
      <Sidebar
        delegationContext={delegationContext}
        isCollapsed={isSidebarCollapsed}
        onToggle={onSidebarToggle}
        showBrandIcon={false}
        showBrandTitle={false}
      />
      <main className="min-h-screen pb-28 transition-[margin] duration-300 md:mr-[var(--dashboard-sidebar-width,4rem)] md:pb-0">
        <Header
          delegationContext={delegationContext}
          isDark={isDark}
          onToggleTheme={onToggleTheme}
          projectSummary={selectedProjectSummary}
        />
        <FilterBar
          actions={
            <>
              <ReportableSection
                area="dashboard"
                buttonPlacement="inline"
                key={`dashboard-toolbar-report-${reportContextKey}`}
                onOpenBugReport={onOpenBugReport}
                sectionId="dashboard-page"
                sectionTitle="داشبورد مدیریتی"
                {...reportContext}
              >
                <span className="sr-only">گزارش مشکل داشبورد مدیریتی</span>
              </ReportableSection>
              <button
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800"
                onClick={onBackHome}
                type="button"
              >
                بازگشت به خانه
              </button>
            </>
          }
          dateRange={dateRange}
          dropdowns={dropdowns}
          monthOptions={monthOptions}
          onDateRangeChange={onDateRangeChange}
          onSelectionsChange={onSelectionsChange}
          optionUniverse={optionUniverse}
          selections={selections}
        />

        <section className="flex w-full flex-col gap-4 p-3 sm:p-4 lg:p-6">
          <div className="hidden">
            <ReportableSection
              area="dashboard"
              buttonPlacement="inline"
              key={`dashboard-page-report-${reportContextKey}`}
              onOpenBugReport={onOpenBugReport}
              sectionId="dashboard-page"
              sectionTitle="داشبورد مدیریتی"
              {...reportContext}
            >
              <span className="sr-only">گزارش مشکل داشبورد مدیریتی</span>
            </ReportableSection>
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
                {approvalPreview ? (
                  <button
                    className="h-9 rounded-lg border border-amber-300 px-3 text-xs font-black text-amber-800 dark:border-amber-400/40 dark:text-amber-200"
                    onClick={onReturnToInbox}
                    type="button"
                  >
                    بازگشت به کارتابل
                  </button>
                ) : (
                  <>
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
                      ارسال برای تایید
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {selectedProjectDelegationSources.length ? (
            <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs font-bold leading-6 text-cyan-900 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-100">
              دسترسی این پروژه از طرف:{" "}
              {selectedProjectDelegationSources
                .map((source) => source.name)
                .join("، ")}
            </div>
          ) : null}
          {approvalStampApproverName && hasSingleProject && !pendingDraft ? (
            <div className="w-fit rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              تایید شده توسط {approvalStampApproverName}
            </div>
          ) : null}

          {!hasAnyProject ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-400">
              هیچ پروژه‌ای با فیلترهای فعلی پیدا نشد.
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,2.35fr)_minmax(0,1.325fr)_minmax(0,1.325fr)]">
                <ReportableSection
                  area="dashboard"
                  hideReportButton
                  key={`dashboard-budget-card-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-budget-card"
                  sectionTitle="اطلاعات بودجه"
                  {...reportContext}
                >
                  <BudgetCard data={dashboard} projectType={dashboardProject.projectType ?? ""} />
                </ReportableSection>
                <ReportableSection
                  area="dashboard"
                  hideReportButton
                  key={`dashboard-cost-rows-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-cost-rows"
                  sectionTitle="صورت وضعیت‌ها"
                  {...reportContext}
                >
                  <MetricCard
                    accent="blue"
                    icon={<DatabaseIcon className="h-5 w-5" />}
                    rows={dashboard.costRows.slice(1, 5)}
                    title="صورت وضعیت‌ها"
                  />
                </ReportableSection>
                <ReportableSection
                  area="dashboard"
                  hideReportButton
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
                  hideReportButton
                  key={`dashboard-cost-budget-ratio-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-cost-budget-ratio"
                  sectionTitle="نسبت هزینه به بودجه کل"
                  {...reportContext}
                >
                  <ChartCard
                    formula={COST_TO_BUDGET_FORMULA}
                    title="نسبت هزینه به بودجه کل"
                    tooltipSource={COST_TO_BUDGET_SOURCE}
                  >
                    <DonutChart
                      {...dashboard.costToBudgetChart}
                      isDark={isDark}
                    />
                  </ChartCard>
                </ReportableSection>
                <ReportableSection
                  area="dashboard"
                  hideReportButton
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
                  hideReportButton
                  key={`dashboard-financial-realization-${reportContextKey}`}
                  onOpenBugReport={onOpenBugReport}
                  sectionId="dashboard-financial-realization"
                  sectionTitle="شاخص تحقق مالی"
                  {...reportContext}
                >
                  <ChartCard
                    className="md:col-span-2 xl:col-span-1"
                    formula={FINANCIAL_REALIZATION_FORMULA}
                    title="شاخص تحقق مالی"
                    tooltipSource={FINANCIAL_REALIZATION_SOURCE}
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
                      hideReportButton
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
                      hideReportButton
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
                    hideReportButton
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
