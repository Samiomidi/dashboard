import type { AccessUser, DashboardData, ProjectRecord } from "../types/dashboard";
import { uniqueValues } from "../utils/common";

export type FilterId =
  | "projects"
  | "status"
  | "clientType"
  | "client"
  | "manager"
  | "costCenter";

export interface FilterOptionGroup {
  id: FilterId;
  label: string;
  options: string[];
}

export interface FilterSelections {
  [key: string]: string[];
  projects: string[];
  status: string[];
  clientType: string[];
  client: string[];
  manager: string[];
  costCenter: string[];
}

export interface DateRangeState {
  yearRange: [number, number];
  monthRange: [number, number];
}

const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

function getFilterLabel(filters: DashboardData["filters"], id: string, fallback: string) {
  return filters.filterGroups.find((group) => group.id === id)?.label ?? fallback;
}

export function parsePersianDateParts(value: string | undefined | null) {
  const normalized = String(value ?? "").trim();
  const match = normalized.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  return {
    day: Number(dayText),
    month: Number(monthText),
    year: Number(yearText),
  };
}

export function comparePersianDate(
  left: { year: number; month: number; day: number },
  right: { year: number; month: number; day: number },
) {
  if (left.year !== right.year) return left.year - right.year;
  if (left.month !== right.month) return left.month - right.month;
  return left.day - right.day;
}

export function projectMatchesDateRange(
  project: { dashboard: { projectInfo: [string, string][] } },
  dateRange: DateRangeState,
) {
  const start = parsePersianDateParts(project.dashboard.projectInfo[4]?.[1]);
  const finish = parsePersianDateParts(project.dashboard.projectInfo[3]?.[1]);
  if (!start && !finish) return true;

  const rangeStart = {
    day: 1,
    month: dateRange.monthRange[0],
    year: dateRange.yearRange[0],
  };
  const rangeEnd = {
    day: 31,
    month: dateRange.monthRange[1],
    year: dateRange.yearRange[1],
  };

  const effectiveStart = start ?? finish ?? rangeStart;
  const effectiveFinish = finish ?? start ?? rangeEnd;

  return (
    comparePersianDate(effectiveStart, rangeEnd) <= 0 &&
    comparePersianDate(effectiveFinish, rangeStart) >= 0
  );
}

export function projectValueByFilter(project: ProjectRecord, id: FilterId) {
  switch (id) {
    case "projects":
      return String(project.name ?? "").trim();
    case "status":
      return String(project.status ?? "").trim();
    case "clientType":
      return String(project.clientType ?? "").trim();
    case "client":
      return String(project.client ?? "").trim();
    case "manager":
      return String(project.manager ?? "").trim();
    case "costCenter":
      return String(project.costCenterCode ?? "").trim();
  }
}

function getProjectDerivedOptions(projects: ProjectRecord[], id: FilterId) {
  return uniqueValues(projects.map((project) => projectValueByFilter(project, id)));
}

export function buildDashboardDropdowns(data: DashboardData): FilterOptionGroup[] {
  const { filters, projects } = data;

  return [
    {
      id: "projects",
      label: getFilterLabel(filters, "projects", "پروژه‌ها"),
      options: getProjectDerivedOptions(projects, "projects"),
    },
    {
      id: "status",
      label: getFilterLabel(filters, "status", "وضعیت پروژه"),
      options: getProjectDerivedOptions(projects, "status"),
    },
    {
      id: "clientType",
      label: getFilterLabel(filters, "clientType", "نوع کارفرما"),
      options: getProjectDerivedOptions(projects, "clientType"),
    },
    {
      id: "client",
      label: getFilterLabel(filters, "client", "کارفرما"),
      options: getProjectDerivedOptions(projects, "client"),
    },
    {
      id: "manager",
      label: "مدیر پروژه",
      options: getProjectDerivedOptions(projects, "manager"),
    },
    {
      id: "costCenter",
      label: "کد مرکز هزینه",
      options: getProjectDerivedOptions(projects, "costCenter"),
    },
  ];
}

export function inboxProjectsVisibleToUser(data: DashboardData, currentUser: AccessUser) {
  const users = data.accessControl?.users ?? [];
  const roles = data.accessControl?.roles ?? [];
  const permissions = roles.find((role) => role.id === currentUser.roleId)?.permissions ?? [];
  const hasFullAccess =
    permissions.includes("adminAll") ||
    permissions.includes("approveCeo") ||
    currentUser.roleId === "executiveViewer" ||
    currentUser.title === "مدیرعامل";
  if (hasFullAccess) return data.projects;

  const representedIds = new Set([currentUser.id, ...(currentUser.delegateForUserIds ?? [])]);
  const hasSeniorAccess = permissions.includes("approveSenior");
  const accessibleUserIds = new Set(representedIds);

  if (hasSeniorAccess) {
    let changed = true;
    while (changed) {
      changed = false;
      users.forEach((user) => {
        if (accessibleUserIds.has(user.managerId) && !accessibleUserIds.has(user.id)) {
          accessibleUserIds.add(user.id);
          changed = true;
        }
      });
    }
  }

  const projectIds = new Set(
    users
      .filter((user) => accessibleUserIds.has(user.id))
      .flatMap((user) => user.projectIds ?? []),
  );
  data.projects.forEach((project) => {
    if (accessibleUserIds.has(project.managerUserId ?? "")) projectIds.add(project.id);
  });
  (data.accessControl?.dataOwners ?? []).forEach((owner) => {
    if (
      accessibleUserIds.has(owner.userId) ||
      accessibleUserIds.has(owner.approverUserId ?? "")
    ) projectIds.add(owner.projectId);
  });

  return data.projects.filter((project) => projectIds.has(project.id));
}

export function createInitialFilterSelections(data: DashboardData): FilterSelections {
  const dropdowns = buildDashboardDropdowns(data);
  return dropdowns.reduce((result, filter) => {
    result[filter.id] = [...filter.options];
    return result;
  }, {} as FilterSelections);
}

export function sanitizeSelections(
  selections: FilterSelections,
  optionGroups: FilterOptionGroup[],
): FilterSelections {
  const next = { ...selections };

  optionGroups.forEach((group) => {
    const current = next[group.id] ?? [];
    if (!current.length) {
      next[group.id] = [];
      return;
    }

    next[group.id] = current.filter((value) => group.options.includes(value));
  });

  return next;
}

export function getMonthOptions(filters: DashboardData["filters"]) {
  return filters.monthOptions?.length ? filters.monthOptions : PERSIAN_MONTHS;
}
