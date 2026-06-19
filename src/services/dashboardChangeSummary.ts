import type { DashboardData } from "../types/dashboard";

type SheetRow = Record<string, any>;

function optionChanges(label: string, before: string[] = [], after: string[] = []) {
  const added = after.filter((item) => !before.includes(item));
  const removed = before.filter((item) => !after.includes(item));
  const rows: string[] = [];
  if (added.length) {
    rows.push(`${added.length} مورد اضافه شد: ${added.slice(0, 5).join("، ")}${added.length > 5 ? " و ..." : ""}`);
  }
  if (removed.length) {
    rows.push(`${removed.length} مورد حذف شد: ${removed.slice(0, 5).join("، ")}${removed.length > 5 ? " و ..." : ""}`);
  }
  return rows.length ? { title: label, rows } : null;
}

function rowValue(row: SheetRow | undefined, key: string) {
  return row?.[key] ?? "";
}

function duplicateIds(data: DashboardData) {
  const counts = new Map<string, number>();
  data.projects.forEach((project) => {
    if (!project.id) return;
    counts.set(project.id, (counts.get(project.id) ?? 0) + 1);
  });
  return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id));
}

function projectMasterRows(data: DashboardData) {
  return data.projects.map((project, index) => ({
    order: index + 1,
    id: project.id,
    name: project.name,
    status: project.status,
    clientType: project.clientType,
    client: project.client,
    manager: project.manager,
    costCenterCode: project.costCenterCode,
    contractFinancialType: project.contractFinancialType ?? "",
    currencyType: project.currencyType ?? "",
    startDate: project.dashboard.projectInfo[4]?.[1] ?? "",
    finishDate: project.dashboard.projectInfo[3]?.[1] ?? "",
  }));
}

function scopedPairRows(projects: DashboardData["projects"], sectionKey: string) {
  return projects.flatMap((project) =>
    ((project.dashboard as any)[sectionKey] ?? []).map(([label, value]: [string, string], index: number) => ({
      projectId: project.id,
      order: index + 1,
      label,
      value,
    })),
  );
}

function projectChanges(beforeData: DashboardData, afterData: DashboardData) {
  const duplicateProjectIds = duplicateIds(afterData);
  const beforeRows = projectMasterRows(beforeData);
  const afterRows = projectMasterRows(afterData).filter((row) => !duplicateProjectIds.has(row.id));
  const beforeById = new Map(beforeRows.map((row) => [row.id, row]));
  const afterById = new Map(afterRows.map((row) => [row.id, row]));
  const added = afterRows.filter((row) => !beforeById.has(row.id)).map((row) => row.name || row.id || "پروژه بدون کد");
  const removed = beforeRows.filter((row) => !afterById.has(row.id) && !duplicateProjectIds.has(row.id)).map((row) => row.name || row.id);
  const changedFields = ["name", "status", "clientType", "client", "manager", "costCenterCode", "contractFinancialType", "currencyType", "startDate", "finishDate"];
  const updated = afterRows
    .filter((row) => row.id && beforeById.has(row.id))
    .filter((row) =>
      changedFields.some((key) => rowValue(row, key) !== rowValue(beforeById.get(row.id), key)),
    )
    .map((row) => row.name || row.id);
  const rows: string[] = [];
  if (added.length) rows.push(`${added.length} پروژه اضافه شد: ${added.slice(0, 5).join("، ")}${added.length > 5 ? " و ..." : ""}`);
  if (removed.length) rows.push(`${removed.length} پروژه حذف شد: ${removed.slice(0, 5).join("، ")}${removed.length > 5 ? " و ..." : ""}`);
  if (updated.length) rows.push(`${updated.length} پروژه ویرایش شد: ${updated.slice(0, 5).join("، ")}${updated.length > 5 ? " و ..." : ""}`);
  return rows.length ? { title: "پروژه‌ها", rows } : null;
}

function sectionChanges(beforeData: DashboardData, afterData: DashboardData, label: string, sectionKey: string) {
  const duplicateProjectIds = duplicateIds(afterData);
  const beforeProjectIds = new Set(beforeData.projects.map((project) => project.id).filter(Boolean));
  const beforeRows = scopedPairRows(beforeData.projects, sectionKey);
  const afterRows = scopedPairRows(afterData.projects, sectionKey).filter(
    (row) => beforeProjectIds.has(row.projectId) && !duplicateProjectIds.has(row.projectId),
  );
  const beforeMap = new Map<string, any>(beforeRows.map((row) => [`${row.projectId}-${row.order}`, row]));
  const changed = afterRows.filter((row) => {
    const previous = beforeMap.get(`${row.projectId}-${row.order}`);
    return previous && (previous.label !== row.label || previous.value !== row.value);
  });
  return changed.length ? { title: label, rows: [`${changed.length} ردیف تغییر کرده است.`] } : null;
}

export function adminChangeSummary(beforeData: DashboardData, afterData: DashboardData) {
  const getGroup = (data: DashboardData, id: string) =>
    data.filters.filterGroups.find((group) => group.id === id)?.options ?? [];

  return [
    projectChanges(beforeData, afterData),
    optionChanges("وضعیت‌ها", getGroup(beforeData, "status"), getGroup(afterData, "status")),
    optionChanges("نوع کارفرما", getGroup(beforeData, "clientType"), getGroup(afterData, "clientType")),
    optionChanges("کارفرماها", getGroup(beforeData, "client"), getGroup(afterData, "client")),
    optionChanges("مدیران پروژه", beforeData.filters.projectManagers, afterData.filters.projectManagers),
    optionChanges("کدهای مرکز هزینه", beforeData.filters.costCenterCodes, afterData.filters.costCenterCodes),
    sectionChanges(beforeData, afterData, "اطلاعات بودجه", "budgetRows"),
    sectionChanges(beforeData, afterData, "بودجه تعریف شده", "definedCosts"),
    sectionChanges(beforeData, afterData, "هزینه انجام شده", "actualCosts"),
    sectionChanges(beforeData, afterData, "هزینه‌ها و صورت وضعیت‌ها", "costRows"),
    sectionChanges(beforeData, afterData, "اطلاعات قرارداد", "contractRows"),
  ].filter(Boolean);
}
