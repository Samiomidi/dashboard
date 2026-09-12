import type { ComponentType } from "react";
import type { ChangeTrackingState } from "../services/changeTracking/schema";

export type PairRow = [string, string];

export const PROJECT_BUDGET_YEARS = ["قبل از سال 1402", "1402", "1403", "1404", "1405", "1406", "1407", "1408", "1409", "1410"] as const;

export interface AnnualBudgetRow {
  id: string;
  year: string;
  annualAmount: string;
  monthlyAmounts: string[];
  monthlyDetails?: MonthlyBudgetDetail[][];
}

export interface MonthlyBudgetDetail {
  id: string;
  title: string;
  amount: string;
}

export interface EngineeringBudgetRow {
  id: string;
  year: string;
  personHours: string;
  hourlyRate: string;
}

export interface ConstructionContractorBudget {
  id: string;
  name: string;
  years: AnnualBudgetRow[];
}

export interface OtherBudgetCost {
  id: string;
  title: string;
  amount: string;
  year: string;
  month: string;
}

export interface ProjectBudgetBreakdown {
  years?: string[];
  engineering: EngineeringBudgetRow[];
  managementConsulting: EngineeringBudgetRow[];
  procurement: AnnualBudgetRow[];
  constructionContractors: ConstructionContractorBudget[];
  otherCosts: OtherBudgetCost[];
}

export interface ChartDataset {
  label: string;
  data: Array<number | null>;
  amountData?: Array<number | null>;
  linkedToPlanned?: boolean;
  color: string;
}

export interface SChart {
  labels: string[];
  datasets: ChartDataset[];
}

export interface KpiItem {
  title: string;
  value: string;
  percent: number;
  color: string;
}

export interface ProgressStat {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface ProgressSummary {
  percent: number;
  subtitle: string;
  stats: ProgressStat[];
}

export interface DonutChartData {
  labels: string[];
  data: number[];
  colors: string[];
}

export interface ProjectDashboard {
  budgetRows: PairRow[];
  budgetEquivalent: PairRow;
  definedCosts: PairRow[];
  actualCosts: PairRow[];
  budgetRemaining: PairRow;
  budgetBreakdowns?: {
    rial?: ProjectBudgetBreakdown;
    foreign?: ProjectBudgetBreakdown;
  };
  budgetActualCosts?: Record<string, string>;
  costRows: PairRow[];
  contractRows: PairRow[];
  projectInfo: PairRow[];
  projectStatus: string;
  kpis: KpiItem[];
  progress: ProgressSummary;
  costToBudgetChart: DonutChartData;
  budgetUsageChart: DonutChartData;
  sCurveChart: SChart;
}

export interface ProjectRecord {
  id: string;
  name: string;
  status: string;
  clientType: string;
  client: string;
  manager: string;
  managerUserId?: string;
  costCenterCode: string;
  projectType?: "E" | "EP" | "EPC" | "EPCF" | "P" | "PC" | "C" | "MC" | "E+MC" | "EC";
  contractFinancialType?: string;
  currencyType?: string;
  dashboard: ProjectDashboard;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: string[];
}

export interface DashboardFilters {
  filterGroups: FilterGroup[];
  projectManagers: string[];
  costCenterCodes: string[];
  monthOptions: string[];
  clientTypesByClient: Record<string, string>;
}

export interface SidebarItemData {
  id?: string;
  label: string;
  active?: boolean;
  icon: string | ComponentType<{ className?: string }>;
}

export interface DashboardPreferences {
  theme?: "dark" | "light";
}

export interface AccessRole {
  description: string;
  id: string;
  name: string;
  nextStep: string;
  permissions: string[];
  scope: string;
  tone: string;
}

export interface AccessUser {
  delegateForUserIds: string[];
  email: string;
  firstName: string;
  id: string;
  lastName: string;
  managerId: string;
  mobile: string;
  password: string;
  personnelCode: string;
  projectIds: string[];
  roleId: string;
  status: "active" | "inactive";
  title: string;
  username: string;
}

export interface DelegationSource {
  id: string;
  name: string;
}

export interface DelegationContext {
  sources: DelegationSource[];
  sourceByProjectId: Record<string, DelegationSource[]>;
}

export interface AccessAuditItem {
  action: string;
  actorUserId: string;
  actorUserName: string;
  changes?: Array<{
    field: string;
    nextValue: string;
    previousValue: string;
  }>;
  createdAt: string;
  delegatedFromUserIds: string[];
  delegatedFromUserNames: string[];
  id: string;
  projectId?: string;
  projectName?: string;
}

export interface UserLoginEvent {
  createdAt: string;
  id: string;
  userId: string;
  userName: string;
}

export interface ProjectDataOwner {
  approverUserId?: string;
  dataSection: "financial" | "progress" | "contract" | "general";
  projectId: string;
  userId: string;
}

export interface DashboardAccessControl {
  dataOwners: ProjectDataOwner[];
  jobTitles: string[];
  roles: AccessRole[];
  users: AccessUser[];
}

export type ApprovalTaskStatus = "pending" | "approved" | "rejected" | "published";
export type ApprovalTaskAction = "submit" | "approve" | "reject" | "publish";

export interface ApprovalTaskHistoryItem {
  action: ApprovalTaskAction;
  actorUserId: string;
  actorUserName: string;
  comment?: string;
  createdAt: string;
  seenByUserIds?: string[];
}

export interface ApprovalTask {
  approverChainUserIds: string[];
  baseProject: ProjectRecord;
  changeCorrelationId?: string;
  changedFieldCount?: number;
  changedFieldsSummary?: string[];
  changeTransactionId?: string;
  createdAt: string;
  currentApproverIndex: number;
  currentApproverUserId: string;
  history: ApprovalTaskHistoryItem[];
  id: string;
  projectId: string;
  projectName: string;
  proposedProject: ProjectRecord;
  status: ApprovalTaskStatus;
  submitterUserId: string;
  submitterUserName: string;
  updatedAt: string;
}

export interface BugReportAttachment {
  dataUrl: string;
  id: string;
  name: string;
  type: string;
}

export interface BugReportFilterContext {
  label: string;
  values: string[];
}

export interface BugReportDashboardFilterState {
  dateRange: {
    yearRange: [number, number];
    monthRange: [number, number];
  };
  selections: Record<string, string[]>;
}

export interface BugReportScreenshot {
  area?: "dashboard" | "reporting" | "admin";
  capturedAt?: string;
  dashboardFilterState?: BugReportDashboardFilterState;
  dataUrl: string;
  dateRangeLabel?: string;
  browserName?: string;
  deviceModel?: string;
  filtersSummary?: BugReportFilterContext[];
  id: string;
  ipAddress?: string;
  number: number;
  projectId?: string;
  projectName?: string;
  projectNames?: string[];
  reporterName?: string;
  routeLabel?: string;
  routePath?: string;
  sectionId?: string;
  sectionTitle?: string;
  userAgent?: string;
  userMessage?: string;
}

export interface BugReportItem {
  area: "dashboard" | "reporting" | "admin";
  attachments: BugReportAttachment[];
  createdAt: string;
  dashboardFilterState?: BugReportDashboardFilterState;
  dateRangeLabel?: string;
  filtersSummary?: BugReportFilterContext[];
  id: string;
  message: string;
  messages?: BugReportThreadMessage[];
  projectId?: string;
  projectName?: string;
  projectNames?: string[];
  screenshotDataUrl: string;
  screenshots?: BugReportScreenshot[];
  sectionId: string;
  sectionTitle: string;
  recipientType?: "admin" | "user";
  recipientUserId?: string;
  recipientUserName?: string;
  senderUserId?: string;
  senderUserName?: string;
  status: "new" | "open" | "resolved";
}

export interface BugReportThreadMessage {
  createdAt: string;
  id: string;
  message: string;
  seenByUserIds?: string[];
  senderUserId: string;
  senderUserName: string;
}

export interface DashboardData {
  approvalTasks?: ApprovalTask[];
  accessAudit?: AccessAuditItem[];
  accessControl?: DashboardAccessControl;
  bugReports?: BugReportItem[];
  changeTracking?: ChangeTrackingState;
  filters: DashboardFilters;
  engineeringHourlyRates?: Record<string, string>;
  projects: ProjectRecord[];
  sidebarItems: SidebarItemData[];
  userLoginEvents?: UserLoginEvent[];
  preferences?: DashboardPreferences;
}
