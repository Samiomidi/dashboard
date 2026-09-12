import { useEffect, useMemo, useState } from "react";
import DateObject from "react-date-object";
import gregorian from "react-date-object/calendars/gregorian";
import persian from "react-date-object/calendars/persian";
import { SelectField, TextField, ValidatedPersianDateField } from "../forms/Fields";
import { closeModalAnimated } from "../../utils/modalAnimation";
import { activityActionLabel, activityCategoryLabel, activityModuleLabel, activitySeverityLabel, filterChangeTrackingEvents, getAllActivityItems, getCriticalEvents, getProjectTimeline, getUserActivity, type ChangeTrackingListItem } from "../../services/changeTracking/projections";
import type { AccessAuditItem, AccessRole, AccessUser, DashboardAccessControl, DashboardData, ProjectDataOwner, ProjectRecord } from "../../types/dashboard";
import { toEnglishDigits } from "../../utils/persianDate";

type PermissionKey =
  | "viewDashboard"
  | "createDraft"
  | "submitData"
  | "approveSenior"
  | "approveCeo"
  | "viewPublished"
  | "manageUsers"
  | "adminAll";

function activityDateBoundary(value: string, endOfDay = false) {
  if (!value) return undefined;
  try {
    const normalizedValue = toEnglishDigits(value).trim();
    if (!/^\d{4}\/\d{2}\/\d{2}$/.test(normalizedValue)) return undefined;
    const date = new DateObject({ calendar: persian, date: normalizedValue, format: "YYYY/MM/DD" })
      .convert(gregorian)
      .toDate();
    date.setHours(endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
    const timestamp = date.getTime();
    return Number.isFinite(timestamp) ? timestamp : undefined;
  } catch {
    return undefined;
  }
}

const permissionLabels: Record<PermissionKey, string> = {
  adminAll: "دسترسی کامل",
  approveCeo: "تایید مدیرعامل",
  approveSenior: "تایید ارشد",
  createDraft: "ثبت پیش‌نویس",
  manageUsers: "مدیریت کاربران",
  submitData: "ارسال برای تایید",
  viewDashboard: "مشاهده داشبورد",
  viewPublished: "مشاهده منتشرشده",
};

export const roleTemplates: AccessRole[] = [
  {
    id: "dataContributor",
    name: "واردکننده دیتا",
    tone: "emerald",
    description: "ثبت و اصلاح اطلاعات پروژه‌های منتسب و ارسال برای تایید.",
    scope: "پروژه‌های تخصیص‌یافته",
    nextStep: "تاییدکننده داده",
    permissions: ["createDraft", "submitData", "viewDashboard"],
  },
  {
    id: "dataApprover",
    name: "تاییدکننده داده",
    tone: "cyan",
    description: "بررسی داده‌های واردکنندگان، تایید، رد یا درخواست اصلاح.",
    scope: "زیرمجموعه سازمانی",
    nextStep: "مدیرعامل",
    permissions: ["viewDashboard", "approveSenior"],
  },
  {
    id: "executiveViewer",
    name: "مدیرعامل",
    tone: "amber",
    description: "مشاهده داده‌های تاییدشده مدیران ارشد و تایید نهایی انتشار.",
    scope: "داده‌های تایید ارشد",
    nextStep: "مدیران هلدینگ",
    permissions: ["viewDashboard", "approveCeo"],
  },
  {
    id: "holdingViewer",
    name: "مدیر هلدینگ",
    tone: "violet",
    description: "مشاهده فقط داده‌هایی که مدیرعامل تایید و منتشر کرده است.",
    scope: "داده‌های تایید مدیرعامل",
    nextStep: "پایان جریان",
    permissions: ["viewPublished"],
  },
  {
    id: "admin",
    name: "ادمین",
    tone: "slate",
    description: "مدیریت کامل سامانه، کاربران، نقش‌ها، داده‌ها و تنظیمات.",
    scope: "همه سامانه",
    nextStep: "همه مراحل",
    permissions: ["adminAll", "manageUsers", "viewDashboard", "createDraft", "submitData", "approveSenior", "approveCeo", "viewPublished"],
  },
];

const seedUsers: AccessUser[] = [
  {
    delegateForUserIds: [],
    email: "",
    firstName: "علی",
    id: "u-1",
    lastName: "رضایی",
    managerId: "",
    mobile: "",
    password: "123456",
    personnelCode: "",
    projectIds: [],
    roleId: "dataContributor",
    status: "active",
    title: "مدیر پروژه",
    username: "pm.sample",
  },
  {
    delegateForUserIds: [],
    email: "",
    firstName: "سارا",
    id: "u-2",
    lastName: "محمدی",
    managerId: "",
    mobile: "",
    password: "123456",
    personnelCode: "",
    projectIds: [],
    roleId: "dataContributor",
    status: "active",
    title: "کارشناس مالی",
    username: "finance.sample",
  },
  {
    delegateForUserIds: [],
    email: "",
    firstName: "رضا",
    id: "u-3",
    lastName: "کریمی",
    managerId: "",
    mobile: "",
    password: "123456",
    personnelCode: "",
    projectIds: [],
    roleId: "dataApprover",
    status: "active",
    title: "مدیر ارشد",
    username: "senior.sample",
  },
  {
    delegateForUserIds: [],
    email: "",
    firstName: "مریم",
    id: "u-4",
    lastName: "احمدی",
    managerId: "",
    mobile: "",
    password: "123456",
    personnelCode: "",
    projectIds: [],
    roleId: "executiveViewer",
    status: "active",
    title: "مدیرعامل",
    username: "ceo.sample",
  },
  {
    delegateForUserIds: [],
    email: "",
    firstName: "حسین",
    id: "u-5",
    lastName: "مرادی",
    managerId: "",
    mobile: "",
    password: "123456",
    personnelCode: "",
    projectIds: [],
    roleId: "holdingViewer",
    status: "active",
    title: "مدیر هلدینگ",
    username: "holding.sample",
  },
];

const initialJobTitles = [
  "مدیر پروژه",
  "کارشناس مالی",
  "مدیر ارشد",
  "مدیرعامل",
  "مدیر هلدینگ",
  "کارشناس قراردادها",
  "کارشناس PMO",
];

const dataOwnerSections: Array<{ id: ProjectDataOwner["dataSection"]; label: string }> = [
  { id: "general", label: "اطلاعات عمومی پروژه" },
  { id: "financial", label: "اطلاعات مالی" },
  { id: "progress", label: "پیشرفت فیزیکی" },
  { id: "contract", label: "اطلاعات قرارداد" },
];

function buildDefaultDataOwners(data: DashboardData, existing: ProjectDataOwner[] = []) {
  const byKey = new Map(existing.map((owner) => [`${owner.projectId}:${owner.dataSection}`, owner]));
  return data.projects.flatMap((project) =>
    dataOwnerSections.map((section) => {
      const current = byKey.get(`${project.id}:${section.id}`);
      return current ?? { approverUserId: "", dataSection: section.id, projectId: project.id, userId: project.managerUserId ?? "" };
    }),
  );
}

function normalizeAccessUsers(users: AccessUser[]) {
  const rawById = new Map(users.map((user) => [user.id, Array.isArray(user.delegateForUserIds) ? user.delegateForUserIds : []]));
  return users.map((user) => {
    const delegatedIds = Array.from(new Set(rawById.get(user.id) ?? []));
    const normalizedDelegatedIds = delegatedIds.filter((id) => {
      if (!id || id === user.id) return false;
      const targetDelegates = rawById.get(id) ?? [];
      const currentHasAssistants = users.some((item) => (rawById.get(item.id) ?? []).includes(user.id));
      return !targetDelegates.length && !currentHasAssistants;
    });
    return {
      ...user,
      delegateForUserIds: normalizedDelegatedIds,
    };
  });
}

export function ensureAccessControl(data: DashboardData): DashboardAccessControl {
  const access = data.accessControl;
  return {
    dataOwners: buildDefaultDataOwners(data, access?.dataOwners ?? []),
    jobTitles: access?.jobTitles?.length ? access.jobTitles : initialJobTitles,
    roles: access?.roles?.length ? access.roles : roleTemplates,
    users: normalizeAccessUsers(access?.users?.length ? access.users : seedUsers),
  };
}

function toneClasses(tone: string) {
  if (tone === "cyan") return "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-500/10 dark:text-cyan-300";
  if (tone === "amber") return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-300";
  if (tone === "violet") return "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-300";
  if (tone === "slate") return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200";
  return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300";
}

function hasPermission(role: AccessRole, permission: PermissionKey) {
  return role.permissions.includes("adminAll") || role.permissions.includes(permission);
}

function toggleRolePermission(role: AccessRole, permission: PermissionKey): AccessRole {
  const permissionKeys = Object.keys(permissionLabels) as PermissionKey[];
  if (permission === "adminAll") {
    return {
      ...role,
      permissions: role.permissions.includes("adminAll") ? [] : [...permissionKeys],
    };
  }
  if (role.permissions.includes("adminAll")) {
    return {
      ...role,
      permissions: permissionKeys.filter((key) => key !== "adminAll" && key !== permission),
    };
  }
  return {
    ...role,
    permissions: role.permissions.includes(permission)
      ? role.permissions.filter((item) => item !== permission)
      : [...role.permissions, permission],
  };
}

function matchesQuery(values: Array<unknown>, query = "") {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return values.some((value) => String(value ?? "").toLowerCase().includes(normalized));
}

function assignmentCopy(roleId: string) {
  if (roleId === "dataApprover")
    return {
      availableTitle: "واردکننده‌های بدون مدیر ارشد",
      assignedTitle: "افرادی که کارشان توسط این مدیر ارشد تایید می‌شود",
      hint: "واردکننده دیتا را بکشید و برای این مدیر ارشد رها کنید.",
      mode: "contributors",
    };
  if (roleId === "executiveViewer")
    return {
      availableTitle: "مدیران ارشد بدون مدیرعامل",
      assignedTitle: "مدیران ارشد زیر نظر مدیرعامل",
      hint: "مدیر ارشد را بکشید و زیرمجموعه مدیرعامل کنید.",
      mode: "approvers",
    };
  if (roleId === "holdingViewer")
    return {
      availableTitle: "پروژه‌های قابل مشاهده",
      assignedTitle: "پروژه‌های مجاز برای این مدیر هلدینگ",
      hint: "برای مدیر هلدینگ فقط پروژه‌های مجاز را تخصیص دهید.",
      mode: "projects",
    };
  return {
    availableTitle: "پروژه‌های قابل تخصیص",
    assignedTitle: "پروژه‌های تخصیص‌یافته",
    hint: "برای نقش واردکننده دیتا، پروژه را بکشید و در ستون تخصیص‌یافته رها کنید.",
    mode: "projects",
  };
}

export function userFullName(user: AccessUser) {
  return `${user.firstName} ${user.lastName}`.trim() || user.username;
}

function updateProjectManager(project: ProjectRecord, managerUserId: string, managerName: string): ProjectRecord {
  const projectInfo = project.dashboard.projectInfo.map((row) => [...row] as [string, string]);
  if (projectInfo[2]) projectInfo[2][1] = managerName;
  return {
    ...project,
    dashboard: {
      ...project.dashboard,
      projectInfo,
    },
    manager: managerName,
    managerUserId,
  };
}

function roleName(roleId: string) {
  return roleTemplates.find((role) => role.id === roleId)?.name ?? roleId;
}

function roleIdFromName(name: string) {
  return roleTemplates.find((role) => role.name === name)?.id ?? roleTemplates[0].id;
}

export function effectiveRoleId(user: AccessUser) {
  if (user.title === "مدیرعامل") return "executiveViewer";
  if (user.title === "مدیر هلدینگ") return "holdingViewer";
  if (user.title === "مدیر ارشد") return "dataApprover";
  return user.roleId;
}

function rolePatchForTitle(title: string): Partial<AccessUser> {
  if (title === "مدیرعامل") return { managerId: "", projectIds: [], roleId: "executiveViewer" };
  if (title === "مدیر هلدینگ") return { managerId: "", projectIds: [], roleId: "holdingViewer" };
  if (title === "مدیر ارشد") return { managerId: "", projectIds: [], roleId: "dataApprover" };
  return {};
}

function usersEqual(a: AccessUser, b: AccessUser) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function createEmptyUser(): AccessUser {
  return {
    delegateForUserIds: [],
    email: "",
    firstName: "",
    id: `u-${Date.now()}`,
    lastName: "",
    managerId: "",
    mobile: "",
    password: "",
    personnelCode: "",
    projectIds: [],
    roleId: "dataContributor",
    status: "active",
    title: "",
    username: "",
  };
}

function hasUserDraftInput(user: AccessUser) {
  return Boolean(
    user.email.trim() ||
      user.firstName.trim() ||
      user.lastName.trim() ||
      user.managerId.trim() ||
      user.mobile.trim() ||
      user.password.trim() ||
      user.personnelCode.trim() ||
      user.delegateForUserIds.length ||
      user.projectIds.length ||
      user.title.trim() ||
      user.username.trim() ||
      user.roleId !== "dataContributor" ||
      user.status !== "active",
  );
}

function validateUser(user: AccessUser) {
  const errors: Partial<Record<keyof AccessUser, string>> = {};
  if (!user.firstName.trim()) errors.firstName = "نام اجباری است";
  if (!user.lastName.trim()) errors.lastName = "نام خانوادگی اجباری است";
  if (!user.title.trim()) errors.title = "سمت اجباری است";
  if (!user.username.trim()) errors.username = "یوزرنیم اجباری است";
  if (!user.password.trim()) errors.password = "پسورد اجباری است";
  if (!user.status) errors.status = "وضعیت اجباری است";
  if (!user.roleId.trim()) errors.roleId = "نقش اجباری است";
  if (user.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) errors.email = "فرمت ایمیل درست نیست";
  if (user.mobile && !/^[\d+\-\s()]{8,20}$/.test(user.mobile)) errors.mobile = "فرمت شماره همراه درست نیست";
  return errors;
}

function AdminInput({
  error,
  label,
  onChange,
  required = false,
  type = "text",
  value,
}: {
  error?: string;
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: "email" | "password" | "tel" | "text";
  value: string;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}{required ? " *" : ""}
      </span>
      {error ? <span className="text-xs font-bold text-rose-500">{error}</span> : null}
      <input
        className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"}`}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </label>
  );
}

function StatusToggle({
  error,
  onChange,
  value,
}: {
  error?: string;
  onChange: (value: "active" | "inactive") => void;
  value: "active" | "inactive";
}) {
  const isActive = value === "active";
  return (
    <div className="grid min-w-0 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">وضعیت *</span>
      {error ? <span className="text-xs font-bold text-rose-500">{error}</span> : null}
      <button
        className={`flex h-10 w-full items-center justify-between rounded-lg border px-3 text-sm font-black transition ${isActive ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300"}`}
        onClick={() => onChange(isActive ? "inactive" : "active")}
        type="button"
      >
        <span>{isActive ? "فعال" : "غیرفعال"}</span>
        <span className={`relative h-5 w-10 rounded-full transition ${isActive ? "bg-emerald-500" : "bg-rose-500"}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${isActive ? "left-0.5" : "left-5"}`} />
        </span>
      </button>
    </div>
  );
}

export function RolesAdminSection({
  data,
  onChange,
  searchQuery = "",
}: {
  data: DashboardData;
  onChange: (data: DashboardData) => void;
  searchQuery?: string;
}) {
  const accessControl = ensureAccessControl(data);
  const [draftName, setDraftName] = useState("");
  const [draftBaseRole, setDraftBaseRole] = useState(roleTemplates[0].id);
  const baseRole = roleTemplates.find((role) => role.id === draftBaseRole) ?? roleTemplates[0];
  const visibleRoles = accessControl.roles.filter((role) =>
    matchesQuery([
      role.description,
      role.name,
      role.nextStep,
      role.scope,
      role.permissions.map((permission) => permissionLabels[permission as PermissionKey] ?? permission).join(" "),
    ], searchQuery),
  );

  function updateRolePermission(roleId: string, permission: PermissionKey) {
    const nextRoles = accessControl.roles.map((role) => (role.id === roleId ? toggleRolePermission(role, permission) : role));
    onChange({
      ...data,
      accessControl: {
        ...accessControl,
        roles: nextRoles,
      },
    });
  }

  return (
    <div className="grid gap-4">
      <section className="grid gap-3 lg:grid-cols-5">
        {!visibleRoles.length ? <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400 lg:col-span-5">نتیجه‌ای برای جستجوی فعلی پیدا نشد.</div> : null}
        {visibleRoles.map((role, index) => (
          <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#132136]" key={role.id}>
            <div className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${toneClasses(role.tone)}`}>
              مرحله {index + 1}
            </div>
            <h3 className="mt-3 text-base font-black text-slate-900 dark:text-white">{role.name}</h3>
            <p className="mt-2 min-h-20 text-xs font-bold leading-6 text-slate-500 dark:text-slate-400">{role.description}</p>
            <div className="mt-3 grid gap-2 text-xs font-black">
              <div className="rounded-lg bg-slate-50 p-2 text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">محدوده: {role.scope}</div>
              <div className="rounded-lg bg-slate-50 p-2 text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">مرحله بعد: {role.nextStep}</div>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">ماتریس دسترسی نقش‌ها</h3>
            <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">با تغییر هر گزینه، permission همان نقش در داده‌های دسترسی به‌روزرسانی می‌شود.</p>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[780px] w-full border-separate border-spacing-0 text-right text-xs">
            <thead>
              <tr>
                <th className="rounded-r-lg bg-slate-100 p-3 font-black text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">قابلیت</th>
                {visibleRoles.map((role) => (
                  <th className="bg-slate-100 p-3 font-black text-slate-600 last:rounded-l-lg dark:bg-[#0b1626] dark:text-slate-300" key={role.id}>{role.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(permissionLabels) as PermissionKey[]).map((permission) => (
                <tr key={permission}>
                  <td className="border-b border-slate-100 p-3 font-black text-slate-700 dark:border-slate-700 dark:text-slate-200">{permissionLabels[permission]}</td>
                  {visibleRoles.map((role) => (
                    <td className="border-b border-slate-100 p-3 dark:border-slate-700" key={`${role.id}-${permission}`}>
                      <button className={`inline-flex h-7 min-w-12 items-center justify-center rounded-full px-3 text-xs font-black transition focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${hasPermission(role, permission) ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25" : "bg-slate-100 text-slate-400 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:hover:bg-slate-700"}`} onClick={() => updateRolePermission(role.id, permission)} type="button">
                        {hasPermission(role, permission) ? "دارد" : "ندارد"}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-dashed border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-400/30 dark:bg-emerald-500/10">
        <h3 className="text-base font-black text-slate-900 dark:text-white">تعریف نقش جدید در آینده</h3>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-600 dark:text-slate-300">این فرم فعلا طرح عملیاتی است؛ بعدا می‌تواند به storage یا API نقش‌ها وصل شود.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,280px)_auto]">
          <TextField label="نام نقش جدید" onChange={setDraftName} value={draftName} />
          <SelectField label="شروع از الگوی نقش" onChange={setDraftBaseRole} options={roleTemplates.map((role) => role.id)} value={draftBaseRole} />
          <button className="h-10 self-end rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" type="button">آماده ساخت نقش</button>
        </div>
        <div className="mt-3 rounded-lg border border-emerald-200 bg-white p-3 text-xs font-bold leading-6 text-slate-600 dark:border-emerald-400/20 dark:bg-[#0b1626] dark:text-slate-300">
          نقش «{draftName || "بدون نام"}» با دسترسی‌های پایه‌ی «{baseRole.name}» ساخته می‌شود و بعدا permissionها قابل ویرایش خواهند بود.
        </div>
      </section>
    </div>
  );
}

type UsersAdminInnerTab = "access" | "activity" | "titles" | "users";

function formatDateTime(value?: string) {
  if (!value) return "ثبت نشده";
  return new Date(value).toLocaleString("fa-IR");
}

function countSince(items: Array<{ createdAt: string }>, days: number) {
  const threshold = Date.now() - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => new Date(item.createdAt).getTime() >= threshold).length;
}

function actionLabel(action: string) {
  if (action === "login") return "ورود به سامانه";
  if (action === "adminDataChange") return "تغییر داده‌های ادمین";
  if (action === "bugReportSubmit") return "ثبت گزارش باگ";
  if (action === "saveProject") return "ذخیره پروژه";
  if (action === "finalSubmit") return "ثبت نهایی پروژه";
  if (action === "temporaryPreview") return "پیش‌نمایش موقت";
  return action;
}

function severityLabel(severity: string) {
  if (severity === "critical") return "مهم";
  if (severity === "warning") return "متوسط";
  return "عادی";
}

function severityTone(severity: string) {
  if (severity === "critical") return "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300";
  if (severity === "warning") return "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300";
  return "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300";
}

type AuditChange = NonNullable<AccessAuditItem["changes"]>[number];
type DisplayAuditChange = AuditChange & { detail?: string; section?: string };
type AuditProjectContext = Pick<ProjectRecord, "dashboard"> | undefined;

const PERSIAN_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

const AUDIT_FIELD_LABELS: Record<string, string> = {
  client: "کارفرما",
  clientType: "نوع کارفرما",
  contractFinancialType: "نوع مالی قرارداد",
  costCenterCode: "کد مرکز هزینه",
  currencyType: "نوع ارز",
  delegateForUserIds: "جانشینی‌ها",
  email: "ایمیل",
  firstName: "نام",
  lastName: "نام خانوادگی",
  manager: "مدیر پروژه",
  managerId: "مدیر بالادست",
  managerUserId: "مدیر پروژه",
  mobile: "شماره همراه",
  name: "نام",
  password: "پسورد",
  personnelCode: "کد پرسنلی",
  projectIds: "پروژه‌های تخصیص‌یافته",
  roleId: "نقش",
  status: "وضعیت",
  title: "سمت",
  username: "یوزرنیم",
};

function normalizeAuditFieldForDisplay(field: string) {
  const normalized = field
    .replace(/^پروژه\s+[^/]+\s*\/\s*/, "")
    .replace(/^کاربر\s+[^/]+\s*\/\s*/, "")
    .replace(/^نقش\s+[^/]+\s*\/\s*/, "");
  if (normalized === "dashboard.projectStatus" || normalized.startsWith("dashboard.projectInfo")) return null;
  const displayField = normalized
    .replace(/^projects\.[^.]+\./, "")
    .replace(/^accessControl\.users\.[^.]+\./, "")
    .replace(/^accessControl\.roles\.[^.]+\./, "")
    .replace(/^dashboard\./, "");
  if (displayField === "kpis" || displayField.startsWith("kpis.")) return null;
  if (displayField === "projects" || displayField === "accessControl.users" || displayField === "accessControl.roles") return null;
  return AUDIT_FIELD_LABELS[displayField] ?? displayField;
}

function parseJsonObjectList(value: string): Array<Record<string, any>> {
  return value.match(/\{[^{}]*\}/g)?.flatMap((item) => {
    try {
      return [JSON.parse(item)];
    } catch {
      return [];
    }
  }) ?? [];
}

function formatAuditPercent(value: unknown) {
  if (value === undefined || value === null || value === "") return "خالی";
  const text = String(value).trim();
  return text.endsWith("%") || text.endsWith("٪") ? text.replace("%", "٪") : `${Number.isNaN(Number(text)) ? text : Number(text).toLocaleString("fa-IR")}٪`;
}

function formatAuditValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "خالی";
  return String(value).replace("%", "٪");
}

function auditNumber(value: unknown) {
  const text = String(value ?? "").replace(/[٪%]/g, "").trim();
  const normalized = text.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
  return Number(normalized);
}

function changeDirection(previousValue: unknown, nextValue: unknown) {
  const previousNumber = auditNumber(previousValue);
  const nextNumber = auditNumber(nextValue);
  if (Number.isNaN(previousNumber) || Number.isNaN(nextNumber) || previousNumber === nextNumber) return "تغییر یافت";
  return nextNumber > previousNumber ? "افزایش یافت" : "کاهش یافت";
}

function progressFieldTitle(label: string) {
  if (label === "مدارک") return "پیشرفت مدارک";
  if (label === "صرف شده") return "هزینه واقعی";
  return label;
}

function progressStatChanges(change: AuditChange): DisplayAuditChange[] {
  const previousStats = parseJsonObjectList(change.previousValue);
  const nextStats = parseJsonObjectList(change.nextValue);
  const labels = Array.from(new Set([...previousStats, ...nextStats].map((item) => String(item.label ?? "")).filter(Boolean)));
  return labels.flatMap((label) => {
    const previousValue = previousStats.find((item) => item.label === label)?.value;
    const nextValue = nextStats.find((item) => item.label === label)?.value;
    if (String(previousValue ?? "").trim() === String(nextValue ?? "").trim()) return [];
    const fieldName = progressFieldTitle(label);
    const itemName = "کل پروژه";
    const field = `اطلاعات پیشرفتی پروژه / ${fieldName}`;
    return [{
      ...change,
      detail: itemName,
      field,
      nextValue: formatAuditValue(nextValue),
      previousValue: formatAuditValue(previousValue),
    }];
  });
}

function sCurveDatasetChanges(change: AuditChange, project: AuditProjectContext): DisplayAuditChange[] {
  const previousDatasets = parseJsonObjectList(change.previousValue);
  const nextDatasets = parseJsonObjectList(change.nextValue);
  const monthLabels = project?.dashboard.sCurveChart.labels ?? PERSIAN_MONTHS;
  const labels = Array.from(new Set([...previousDatasets, ...nextDatasets].map((item) => String(item.label ?? "")).filter(Boolean)));
  return labels.flatMap((label) => {
    const previousData = previousDatasets.find((item) => item.label === label)?.data ?? [];
    const nextData = nextDatasets.find((item) => item.label === label)?.data ?? [];
    const count = Math.max(previousData.length, nextData.length, monthLabels.length);
    return Array.from({ length: count }).flatMap((_, index) => {
      const previousValue = previousData[index];
      const nextValue = nextData[index];
      if (String(previousValue ?? "").trim() === String(nextValue ?? "").trim()) return [];
      const month = monthLabels[index] ?? `دوره ${(index + 1).toLocaleString("fa-IR")}`;
      return [{
        ...change,
        detail: month,
        field: `اطلاعات پیشرفتی پروژه / ${progressFieldTitle(label)}`,
        nextValue: formatAuditPercent(nextValue),
        previousValue: formatAuditPercent(previousValue),
      }];
    });
  });
}

function expandAuditChangeForDisplay(change: AuditChange, project: AuditProjectContext): DisplayAuditChange[] {
  if (change.field === "progress.stats") return progressStatChanges(change);
  if (change.field === "sCurveChart.datasets") return sCurveDatasetChanges(change, project);
  return [change];
}

function normalizeAuditChangesForDisplay(changes: AuditChange[] = [], project?: AuditProjectContext) {
  const seen = new Set<string>();
  return changes.flatMap((change) => expandAuditChangeForDisplay(change, project)).flatMap((change) => {
    const field = normalizeAuditFieldForDisplay(change.field);
    if (!field) return [];
    if (String(change.previousValue).trim() === String(change.nextValue).trim()) return [];
    const key = `${change.section ?? ""}|${field}|${change.detail ?? ""}|${change.previousValue}|${change.nextValue}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ ...change, field }];
  });
}

function auditChangeGroups(changes: DisplayAuditChange[] = []) {
  return changes.reduce<Array<{ changes: DisplayAuditChange[]; field: string }>>((groups, change) => {
    const existingGroup = groups.find((group) => group.field === change.field);
    if (existingGroup) {
      existingGroup.changes.push(change);
      return groups;
    }
    return [...groups, { changes: [change], field: change.field }];
  }, []);
}

export function UsersAdminSection({
  activeTab = "users",
  data,
  onActiveTabChange,
  onChange,
  onCommit,
  onLocalDirtyChange,
  searchQuery = "",
}: {
  activeTab?: UsersAdminInnerTab;
  data: DashboardData;
  onActiveTabChange?: (tab: UsersAdminInnerTab) => void;
  onChange: (data: DashboardData) => void;
  onCommit?: (data: DashboardData) => void;
  onLocalDirtyChange?: (isDirty: boolean) => void;
  searchQuery?: string;
}) {
  const projects = data.projects.map((project) => ({ id: project.id, managerUserId: project.managerUserId, name: project.name }));
  const accessControl = ensureAccessControl(data);
  const seededUsers = useMemo(
    () => accessControl.users,
    [accessControl.users],
  );
  const [users, setUsers] = useState<AccessUser[]>(seededUsers);
  const [selectedUserId, setSelectedUserId] = useState(seedUsers[0].id);
  const [isCreating, setIsCreating] = useState(false);
  const [draftUser, setDraftUser] = useState<AccessUser>(createEmptyUser);
  const [editDraftUser, setEditDraftUser] = useState<AccessUser | null>(null);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof AccessUser, string>>>({});
  const [jobTitles, setJobTitles] = useState(accessControl.jobTitles);
  const [newJobTitle, setNewJobTitle] = useState("");
  const [selectedActivityProjectId, setSelectedActivityProjectId] = useState("");
  const [selectedActivityUserId, setSelectedActivityUserId] = useState("");
  const [activityActionFilter, setActivityActionFilter] = useState("");
  const [activityCategoryFilter, setActivityCategoryFilter] = useState("");
  const [activityDateFrom, setActivityDateFrom] = useState("");
  const [activityDateTo, setActivityDateTo] = useState("");
  const activityToday = useMemo(() => new Date(), []);
  const [activityDetailId, setActivityDetailId] = useState("");
  const [activityModuleFilter, setActivityModuleFilter] = useState("");
  const [activitySeverityFilter, setActivitySeverityFilter] = useState("");
  const selectedUser = users.find((user) => user.id === selectedUserId) ?? users[0];
  const selectedEffectiveRoleId = effectiveRoleId(selectedUser);
  const selectedRole = roleTemplates.find((role) => role.id === selectedEffectiveRoleId) ?? roleTemplates[0];
  const assignment = assignmentCopy(selectedEffectiveRoleId);
  const projectManagerUsers = users.filter((user) => effectiveRoleId(user) === "dataContributor");
  const projectManagerIdByProjectId = new Map<string, string>();
  data.projects.forEach((project) => {
    if (project.managerUserId) projectManagerIdByProjectId.set(project.id, project.managerUserId);
  });
  projectManagerUsers.forEach((user) => {
    user.projectIds.forEach((projectId) => {
      if (!projectManagerIdByProjectId.has(projectId)) projectManagerIdByProjectId.set(projectId, user.id);
    });
  });
  const isProjectManagerAccess = selectedEffectiveRoleId === "dataContributor";
  const assignedProjects = projects.filter((project) =>
    isProjectManagerAccess ? projectManagerIdByProjectId.get(project.id) === selectedUser.id : selectedUser.projectIds.includes(project.id),
  );
  const availableProjects = projects.filter((project) => {
    if (selectedUser.projectIds.includes(project.id)) return false;
    if (!isProjectManagerAccess) return true;
    const assignedManagerId = projectManagerIdByProjectId.get(project.id);
    return !assignedManagerId || assignedManagerId === selectedUser.id;
  });
  const assignableUsers = users.filter((user) => {
    const roleId = effectiveRoleId(user);
    if (assignment.mode === "contributors") return roleId === "dataContributor";
    if (assignment.mode === "approvers") return roleId === "dataApprover";
    return false;
  });
  const assignedUsers = assignableUsers
    .filter((user) => user.managerId === selectedUser.id)
    .map((user) => ({ id: user.id, name: `${userFullName(user)} - ${user.title}` }));
  const availableUsers = assignableUsers
    .filter((user) => !user.managerId)
    .map((user) => ({ id: user.id, name: `${userFullName(user)} - ${user.title}` }));
  const assignedItems = assignment.mode === "projects" ? assignedProjects : assignedUsers;
  const availableItems = assignment.mode === "projects" ? availableProjects : availableUsers;
  const visibleUsers = users.filter((user) =>
    matchesQuery([
      user.email,
      user.firstName,
      user.lastName,
      user.mobile,
      user.personnelCode,
      user.status === "active" ? "فعال" : "غیرفعال",
      user.title,
      user.username,
      roleName(effectiveRoleId(user)),
    ], searchQuery),
  );
  const visibleAssignedItems = assignedItems.filter((item) => matchesQuery([item.name], searchQuery));
  const visibleAvailableItems = availableItems.filter((item) => matchesQuery([item.name], searchQuery));
  const visibleJobTitles = jobTitles.filter((title) => matchesQuery([title], searchQuery));
  const activityState = data.changeTracking;
  const allActivityItems = useMemo(
    () => {
      const tracked = activityState ? getAllActivityItems(activityState) : [];
      const trackedIds = new Set(tracked.map((item) => item.id));
      const loginItems: ChangeTrackingListItem[] = (data.userLoginEvents ?? [])
        .filter((item) => !trackedIds.has(item.id))
        .map((item) => ({
          action: "login",
          actorId: item.userId,
          actorName: item.userName,
          category: "security",
          entityType: "session",
          fieldChanges: [],
          id: item.id,
          metadataEntries: [],
          module: "auth",
          operationAction: "login",
          operationCategory: "security",
          operationKey: "auth.login",
          severity: "info",
          source: "ui",
          timestamp: item.createdAt,
        }));
      return [...tracked, ...loginItems].sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime());
    },
    [activityState, data.userLoginEvents],
  );
  const visibleActivityProjects = projects.filter((project) => matchesQuery([project.id, project.name], searchQuery));
  const selectedUserLoginEvents = (data.userLoginEvents ?? []).filter((item) => item.userId === selectedUser.id);
  const lastLoginEvent = [...selectedUserLoginEvents].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  const activityDateFromTimestamp = activityDateBoundary(activityDateFrom);
  const activityDateToTimestamp = activityDateBoundary(activityDateTo, true);
  const activityTodayEnd = new Date(activityToday);
  activityTodayEnd.setHours(23, 59, 59, 999);
  const activityDateError =
    (activityDateFrom && activityDateFromTimestamp === undefined) ||
    (activityDateTo && activityDateToTimestamp === undefined)
      ? "تاریخ انتخاب‌شده معتبر نیست."
      : (activityDateFromTimestamp ?? 0) > activityTodayEnd.getTime() ||
          (activityDateToTimestamp ?? 0) > activityTodayEnd.getTime()
        ? "انتخاب تاریخ آینده مجاز نیست."
        : activityDateFromTimestamp !== undefined &&
            activityDateToTimestamp !== undefined &&
            activityDateToTimestamp < activityDateFromTimestamp
          ? "تا تاریخ نمی‌تواند قبل از از تاریخ باشد."
          : "";
  const activityItemsWithoutDate = filterChangeTrackingEvents(
    allActivityItems,
    {
      action: activityActionFilter || undefined,
      category: activityCategoryFilter || undefined,
      module: activityModuleFilter || undefined,
      projectId: selectedActivityProjectId || undefined,
      query: searchQuery,
      severity: activitySeverityFilter || undefined,
      userId: selectedActivityUserId || undefined,
    },
  );
  const activityItems = activityDateError
    ? activityItemsWithoutDate
    : activityItemsWithoutDate.filter((item) => {
        const timestamp = new Date(item.timestamp).getTime();
        if (!Number.isFinite(timestamp)) return false;
        if (activityDateFromTimestamp !== undefined && timestamp < activityDateFromTimestamp) return false;
        if (activityDateToTimestamp !== undefined && timestamp > activityDateToTimestamp) return false;
        return true;
      });
  const selectedActivityProject = projects.find((project) => project.id === selectedActivityProjectId);
  const activitySummary = {
    activeUsers: new Set(allActivityItems.map((item) => item.actorId).filter(Boolean)).size,
    critical: getCriticalEvents(activityState ?? { events: [], projections: {}, snapshots: [], transactions: [] }).length,
    today: allActivityItems.filter((item) => new Date(item.timestamp).toDateString() === new Date().toDateString()).length,
    total: allActivityItems.length,
  };
  const activityModules = Array.from(new Set(allActivityItems.map((item) => item.module).filter(Boolean)));
  const activityCategories = Array.from(new Set(allActivityItems.map((item) => item.operationCategory).filter(Boolean)));
  const activityActions = Array.from(new Set(allActivityItems.map((item) => item.operationAction).filter(Boolean)));
  const rawFilterValue = (values: string[], label: string, formatter: (value: string) => string) =>
    values.find((value) => formatter(value) === label) ?? "";
  const activityDetail = activityItems.find((item) => item.id === activityDetailId);
  const delegatedUsers = users.filter((user) => selectedUser.delegateForUserIds.includes(user.id));
  const delegateUsersForSelected = users.filter((user) => user.delegateForUserIds.includes(selectedUser.id));
  const availableDelegationTargets = users.filter(
    (user) =>
      user.id !== selectedUser.id &&
      !selectedUser.delegateForUserIds.includes(user.id) &&
      !user.delegateForUserIds.includes(selectedUser.id) &&
      !user.delegateForUserIds.length &&
      !delegateUsersForSelected.length &&
      matchesQuery([userFullName(user), user.username, user.title], searchQuery),
  );
  const editingUser = isCreating ? draftUser : editDraftUser ?? selectedUser;
  const editingErrors = formErrors;
  const hasEditChanges = !isCreating && editDraftUser ? !usersEqual(editDraftUser, selectedUser) : false;
  const hasCreateDraftChanges = isCreating && hasUserDraftInput(draftUser);
  const hasLocalUserFormChanges = activeTab === "users" && (hasEditChanges || hasCreateDraftChanges);

  useEffect(() => {
    onLocalDirtyChange?.(hasLocalUserFormChanges);
    return () => onLocalDirtyChange?.(false);
  }, [hasLocalUserFormChanges, onLocalDirtyChange]);

  function persistAccess(nextUsers = users, nextJobTitles = jobTitles, dataOwners = accessControl.dataOwners, nextProjects = data.projects, commit = false) {
    const nextData = {
      ...data,
      projects: nextProjects,
      accessControl: {
        dataOwners,
        jobTitles: nextJobTitles,
        roles: accessControl.roles,
        users: nextUsers,
      },
    };
    onChange(nextData);
    if (commit) onCommit?.(nextData);
  }

  function commitUsers(nextUsers: AccessUser[]) {
    setUsers(nextUsers);
    persistAccess(nextUsers, jobTitles);
  }

  function commitJobTitles(nextJobTitles: string[]) {
    setJobTitles(nextJobTitles);
    persistAccess(users, nextJobTitles);
  }

  function updateUser(userId: string, patch: Partial<AccessUser>) {
    commitUsers(users.map((user) => (user.id === userId ? { ...user, ...patch } : user)));
  }

  function addDelegationTarget(userId: string) {
    if (userId === selectedUser.id || selectedUser.delegateForUserIds.includes(userId)) return;
    updateUser(selectedUser.id, { delegateForUserIds: [...selectedUser.delegateForUserIds, userId] });
  }

  function removeDelegationTarget(userId: string) {
    updateUser(selectedUser.id, { delegateForUserIds: selectedUser.delegateForUserIds.filter((id) => id !== userId) });
  }

  function commitProjectManagerAssignment(projectId: string, nextManager: AccessUser | null) {
    const nextUsers = users.map((user) => {
      if (nextManager && user.id === nextManager.id) {
        return user.projectIds.includes(projectId) ? user : { ...user, projectIds: [...user.projectIds, projectId] };
      }
      if (effectiveRoleId(user) === "dataContributor" && user.projectIds.includes(projectId)) {
        return { ...user, projectIds: user.projectIds.filter((id) => id !== projectId) };
      }
      return user;
    });
    const managerName = nextManager ? userFullName(nextManager) : "";
    const nextProjects = data.projects.map((project) =>
      project.id === projectId ? updateProjectManager(project, nextManager?.id ?? "", managerName) : project,
    );
    const nextDataOwners = accessControl.dataOwners.map((owner) =>
      owner.projectId === projectId ? { ...owner, userId: nextManager?.id ?? "" } : owner,
    );
    setUsers(nextUsers);
    persistAccess(nextUsers, jobTitles, nextDataOwners, nextProjects);
  }

  function updateEditingUser(patch: Partial<AccessUser>) {
    if (isCreating) {
      setDraftUser((current) => ({ ...current, ...patch }));
      setFormErrors((current) => {
        const next = { ...current };
        (Object.keys(patch) as Array<keyof AccessUser>).forEach((key) => delete next[key]);
        return next;
      });
      return;
    }
    setEditDraftUser((current) => ({ ...(current ?? selectedUser), ...patch }));
    setFormErrors((current) => {
      const next = { ...current };
      (Object.keys(patch) as Array<keyof AccessUser>).forEach((key) => delete next[key]);
      return next;
    });
  }

  function startCreateUser() {
    setDraftUser(createEmptyUser());
    setFormErrors({});
    setIsCreating(true);
    setEditDraftUser(null);
    onActiveTabChange?.("users");
  }

  function saveDraftUser() {
    const errors = validateUser(draftUser);
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    const newUser = { ...draftUser, id: `u-${Date.now()}` };
    const nextUsers = [...users, newUser];
    setUsers(nextUsers);
    persistAccess(nextUsers, jobTitles, accessControl.dataOwners, data.projects, true);
    setSelectedUserId(newUser.id);
    setDraftUser(createEmptyUser());
    setIsCreating(false);
  }

  function saveEditUser() {
    const nextUser = editDraftUser ?? selectedUser;
    const errors = validateUser(nextUser);
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    const nextUsers = users.map((user) => (user.id === selectedUser.id ? nextUser : user));
    setUsers(nextUsers);
    persistAccess(nextUsers, jobTitles, accessControl.dataOwners, data.projects, true);
    setEditDraftUser(null);
  }

  function cancelEditUser() {
    setEditDraftUser(null);
    setFormErrors({});
  }

  function addJobTitle() {
    const value = newJobTitle.trim();
    if (!value || jobTitles.includes(value)) return;
    commitJobTitles([...jobTitles, value]);
    setNewJobTitle("");
  }

  function removeJobTitle(value: string) {
    commitJobTitles(jobTitles.filter((item) => item !== value));
  }

  function assignProject(projectId: string) {
    if (selectedUser.projectIds.includes(projectId)) return;
    if (isProjectManagerAccess) {
      const assignedManagerId = projectManagerIdByProjectId.get(projectId);
      if (assignedManagerId && assignedManagerId !== selectedUser.id) return;
      commitProjectManagerAssignment(projectId, selectedUser);
      return;
    }
    updateUser(selectedUser.id, { projectIds: [...selectedUser.projectIds, projectId] });
  }

  function removeProject(projectId: string) {
    if (isProjectManagerAccess) {
      commitProjectManagerAssignment(projectId, null);
      return;
    }
    updateUser(selectedUser.id, { projectIds: selectedUser.projectIds.filter((id) => id !== projectId) });
  }

  function assignItem(id: string) {
    if (assignment.mode === "projects") {
      assignProject(id);
      return;
    }
    commitUsers(users.map((user) => (user.id === id ? { ...user, managerId: selectedUser.id } : user)));
  }

  function removeItem(id: string) {
    if (assignment.mode === "projects") {
      removeProject(id);
      return;
    }
    commitUsers(users.map((user) => (user.id === id ? { ...user, managerId: "" } : user)));
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-[#132136]">
        <button className={`h-10 rounded-lg px-4 text-sm font-black transition ${activeTab === "users" ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} onClick={() => onActiveTabChange?.("users")} type="button">کاربران</button>
        <button className={`h-10 rounded-lg px-4 text-sm font-black transition ${activeTab === "access" ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} onClick={() => onActiveTabChange?.("access")} type="button">دسترسی‌ها</button>
        <button className={`h-10 rounded-lg px-4 text-sm font-black transition ${activeTab === "titles" ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} onClick={() => onActiveTabChange?.("titles")} type="button">سمت‌ها</button>
        <button className={`h-10 rounded-lg px-4 text-sm font-black transition ${activeTab === "activity" ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} onClick={() => onActiveTabChange?.("activity")} type="button">رفتار کاربران</button>
      </div>

      {activeTab === "users" ? (
        <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="flex max-h-[min(620px,calc(100vh-240px))] min-h-72 flex-col rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]">
            <button className="mb-3 h-10 w-full shrink-0 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" onClick={startCreateUser} type="button">تعریف کاربر جدید</button>
            <div className="grid min-h-0 gap-2 overflow-y-auto pl-1">
              {visibleUsers.map((user) => {
                const role = roleTemplates.find((item) => item.id === effectiveRoleId(user));
                return (
                  <button className={`rounded-lg border p-3 text-right transition ${!isCreating && selectedUser.id === user.id ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10" : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-[#0b1626]"}`} key={user.id} onClick={() => { setFormErrors({}); setEditDraftUser(null); setIsCreating(false); setSelectedUserId(user.id); }} type="button">
                    <div className="text-sm font-black text-slate-900 dark:text-white">{userFullName(user)}</div>
                    <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{user.title}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span className={`inline-flex rounded-full border px-2 py-1 text-[11px] font-black ${toneClasses(role?.tone ?? "emerald")}`}>{role?.name}</span>
                      <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-black ${user.status === "active" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"}`}>{user.status === "active" ? "فعال" : "غیرفعال"}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{isCreating ? "تعریف کاربر جدید" : "ویرایش اطلاعات کاربر"}</h3>
                <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">فیلدهای ستاره‌دار اجباری هستند.</p>
              </div>
              {isCreating ? <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={() => { setIsCreating(false); setFormErrors({}); }} type="button">انصراف</button> : null}
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <AdminInput error={editingErrors.firstName} label="نام" onChange={(value) => updateEditingUser({ firstName: value })} required value={editingUser.firstName} />
              <AdminInput error={editingErrors.lastName} label="نام خانوادگی" onChange={(value) => updateEditingUser({ lastName: value })} required value={editingUser.lastName} />
              <SelectField error={editingErrors.title} label="سمت" onChange={(value) => updateEditingUser({ title: value, ...rolePatchForTitle(value) })} options={jobTitles} value={editingUser.title} />
              <AdminInput error={editingErrors.username} label="یوزر نیم" onChange={(value) => updateEditingUser({ username: value })} required value={editingUser.username} />
              <AdminInput error={editingErrors.password} label="پسورد" onChange={(value) => updateEditingUser({ password: value })} required type="password" value={editingUser.password} />
              <StatusToggle error={editingErrors.status} onChange={(value) => updateEditingUser({ status: value })} value={editingUser.status} />
              <SelectField error={editingErrors.roleId} label="نقش" onChange={(value) => updateEditingUser({ managerId: "", projectIds: [], roleId: roleIdFromName(value) })} options={roleTemplates.map((role) => role.name)} value={roleName(editingUser.roleId)} />
              <AdminInput error={editingErrors.mobile} label="شماره همراه" onChange={(value) => updateEditingUser({ mobile: value })} type="tel" value={editingUser.mobile} />
              <AdminInput error={editingErrors.email} label="ایمیل" onChange={(value) => updateEditingUser({ email: value })} type="email" value={editingUser.email} />
              <AdminInput error={editingErrors.personnelCode} label="کد پرسنلی" onChange={(value) => updateEditingUser({ personnelCode: value })} value={editingUser.personnelCode} />
            </div>
            {isCreating ? <button className="mt-4 h-11 rounded-lg bg-emerald-600 px-5 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" onClick={saveDraftUser} type="button">ثبت کاربر</button> : null}
            {!isCreating && hasEditChanges ? <div className="mt-4 flex flex-wrap gap-2"><button className="h-11 rounded-lg bg-emerald-600 px-5 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" onClick={saveEditUser} type="button">ذخیره تغییرات</button><button className="h-11 rounded-lg border border-slate-200 px-5 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={cancelEditUser} type="button">لغو</button></div> : null}
          </section>
        </div>
      ) : activeTab === "activity" ? (
        <section className="grid gap-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "تعداد کل رخدادها", value: activitySummary.total },
              { label: "رخدادهای امروز", value: activitySummary.today },
              { label: "عملیات مهم", value: activitySummary.critical },
              { label: "کاربران فعال", value: activitySummary.activeUsers },
            ].map((item) => (
              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]" key={item.label}>
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400">{item.label}</div>
                <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">{item.value.toLocaleString("fa-IR")}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136] md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
            <SelectField label="کاربر" onChange={(value) => setSelectedActivityUserId(visibleUsers.find((user) => userFullName(user) === value)?.id ?? "")} options={["همه", ...visibleUsers.map((user) => userFullName(user))]} value={selectedActivityUserId ? userFullName(users.find((user) => user.id === selectedActivityUserId) ?? selectedUser) : "همه"} />
            <SelectField label="پروژه" onChange={(value) => setSelectedActivityProjectId(projects.find((project) => project.name === value)?.id ?? "")} options={["همه", ...projects.map((project) => project.name)]} value={selectedActivityProjectId ? (projects.find((project) => project.id === selectedActivityProjectId)?.name ?? "") : "همه"} />
            <SelectField label="بخش" onChange={(value) => setActivityModuleFilter(rawFilterValue(activityModules, value, activityModuleLabel))} options={["همه", ...activityModules.map(activityModuleLabel)]} value={activityModuleFilter ? activityModuleLabel(activityModuleFilter) : "همه"} />
            <SelectField label="عملیات" onChange={(value) => setActivityActionFilter(rawFilterValue(activityActions, value, activityActionLabel))} options={["همه", ...activityActions.map(activityActionLabel)]} value={activityActionFilter ? activityActionLabel(activityActionFilter) : "همه"} />
            <SelectField label="دسته" onChange={(value) => setActivityCategoryFilter(rawFilterValue(activityCategories, value, activityCategoryLabel))} options={["همه", ...activityCategories.map(activityCategoryLabel)]} value={activityCategoryFilter ? activityCategoryLabel(activityCategoryFilter) : "همه"} />
            <SelectField label="اهمیت" onChange={(value) => setActivitySeverityFilter(rawFilterValue(["info", "warning", "critical"], value, activitySeverityLabel))} options={["همه", ...["info", "warning", "critical"].map(activitySeverityLabel)]} value={activitySeverityFilter ? activitySeverityLabel(activitySeverityFilter) : "همه"} />
            <div className="grid gap-3 md:grid-cols-2 2xl:col-span-2">
              <ValidatedPersianDateField
                error={activityDateError}
                label="از تاریخ"
                maxDate={activityToday}
                onChange={(value) => {
                  setActivityDateFrom(value);
                  const nextStart = activityDateBoundary(value);
                  const currentEnd = activityDateBoundary(activityDateTo, true);
                  if (nextStart !== undefined && currentEnd !== undefined && currentEnd < nextStart) setActivityDateTo("");
                }}
                value={activityDateFrom}
              />
              <ValidatedPersianDateField
                error={activityDateError}
                label="تا تاریخ"
                maxDate={activityToday}
                minDate={activityDateFromTimestamp === undefined ? undefined : new Date(activityDateFromTimestamp)}
                onChange={setActivityDateTo}
                value={activityDateTo}
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#132136]">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-700">
                <thead className="bg-slate-50 text-xs font-black text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 text-right">زمان</th>
                    <th className="px-4 py-3 text-right">کاربر</th>
                    <th className="px-4 py-3 text-right">دسته</th>
                    <th className="px-4 py-3 text-right">عملیات</th>
                    <th className="px-4 py-3 text-right">موجودیت</th>
                    <th className="px-4 py-3 text-right">پروژه</th>
                    <th className="px-4 py-3 text-right">توضیح</th>
                    <th className="px-4 py-3 text-right">اهمیت</th>
                    <th className="px-4 py-3 text-right">جزئیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {activityItems.map((item) => (
                    <tr className="align-top text-slate-700 dark:text-slate-200" key={item.id}>
                      <td className="px-4 py-3 text-xs font-bold">{formatDateTime(item.timestamp)}</td>
                      <td className="px-4 py-3 text-xs font-bold">{item.actorName || "-"}</td>
                      <td className="px-4 py-3 text-xs font-bold">{activityCategoryLabel(item.category)}</td>
                      <td className="px-4 py-3 text-xs font-bold">{activityActionLabel(item.operationKey)}</td>
                      <td className="px-4 py-3 text-xs font-bold">{item.entityLabel}</td>
                      <td className="px-4 py-3 text-xs font-bold">{item.projectName || "-"}</td>
                      <td className="px-4 py-3 text-xs font-bold">{item.description || item.summary || "-"}</td>
                      <td className="px-4 py-3 text-xs font-black"><span className={`inline-flex rounded-full px-2 py-1 ${severityTone(item.severity)}`}>{severityLabel(item.severity)}</span></td>
                      <td className="px-4 py-3">
                        <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-black text-slate-600 dark:border-slate-700 dark:text-slate-200" onClick={() => setActivityDetailId(item.id)} type="button">مشاهده</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!allActivityItems.length ? <div className="p-6 text-center text-sm font-bold text-slate-500 dark:text-slate-400">هنوز رخدادی برای نمایش ثبت نشده است.</div> : null}
            {allActivityItems.length && !activityItems.length ? <div className="p-6 text-center text-sm font-bold text-slate-500 dark:text-slate-400">نتیجه‌ای مطابق فیلترهای انتخاب‌شده یافت نشد.</div> : null}
          </div>

          {activityDetail ? (
            <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog">
              <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-[#132136]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">جزئیات رخداد</h3>
                    <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{activityDetail.description || activityDetail.summary || activityDetail.action}</p>
                  </div>
                  <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-black text-slate-600 dark:border-slate-700 dark:text-slate-200" onClick={(event) => closeModalAnimated(event.currentTarget, () => setActivityDetailId(""))} type="button">بستن</button>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {[
                    ["کاربر", activityDetail.actorName || "-"],
                    ["عملیات", `${activityCategoryLabel(activityDetail.category)} / ${activityActionLabel(activityDetail.operationKey)}`],
                    ["موجودیت", activityDetail.entityLabel],
                    ["پروژه", activityDetail.projectName || "-"],
                    ["زمان", formatDateTime(activityDetail.timestamp)],
                    ["مسیر / صفحه", activityDetail.route || activityDetail.screen || "-"],
                    ["مرورگر / دستگاه / نشست", [activityDetail.browser, activityDetail.device, activityDetail.sessionId].filter(Boolean).join(" / ") || "-"],
                    ["correlationId", activityDetail.correlationId || "-"],
                    ["transactionId", activityDetail.transactionId || "-"],
                    ["workflow / approval", [activityDetail.workflowInstanceId, activityDetail.approvalTaskId].filter(Boolean).join(" / ") || "-"],
                  ].map(([label, value]) => (
                    <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0b1626]" key={label}>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</div>
                      <div className="mt-2 break-words text-sm font-black text-slate-900 dark:text-white">{value}</div>
                    </div>
                  ))}
                </div>
                {activityDetail.metadataEntries.length ? (
                  <div className="mt-4 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                    <div className="text-sm font-black text-slate-900 dark:text-white">metadata</div>
                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {activityDetail.metadataEntries.map(([key, value]) => (
                        <div className="rounded-lg bg-slate-50 p-3 text-xs font-bold text-slate-700 dark:bg-[#0b1626] dark:text-slate-200" key={key}>
                          <div className="text-slate-500 dark:text-slate-400">{key}</div>
                          <div className="mt-1 break-words">{String(value)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="bg-slate-50 px-4 py-3 text-sm font-black text-slate-900 dark:bg-[#0b1626] dark:text-white">تغییرات سطح فیلد</div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-700">
                      <thead className="bg-slate-50 text-xs font-black text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3 text-right">نام فیلد</th>
                          <th className="px-4 py-3 text-right">مقدار قبلی</th>
                          <th className="px-4 py-3 text-right">مقدار جدید</th>
                          <th className="px-4 py-3 text-right">نوع تغییر</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {activityDetail.fieldChanges.map((change, index) => (
                          <tr key={`${change.fieldPath}-${index}`}>
                            <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200">{change.fieldLabel || change.fieldPath}</td>
                            <td className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">{change.previousDisplayValue || "-"}</td>
                            <td className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">{change.nextDisplayValue || "-"}</td>
                            <td className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">{change.changeType}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!activityDetail.fieldChanges.length ? <div className="p-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400">بدون تغییر سطح فیلد</div> : null}
                </div>
              </div>
            </div>
          ) : null}
        </section>      ) : activeTab === "titles" ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">مدیریت سمت‌ها</h3>
              <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">سمت‌های تعریف‌شده در dropdown سمت کاربران استفاده می‌شوند.</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
            <AdminInput label="سمت جدید" onChange={setNewJobTitle} value={newJobTitle} />
            <button className="h-10 self-end rounded-lg bg-emerald-600 px-5 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!newJobTitle.trim() || jobTitles.includes(newJobTitle.trim())} onClick={addJobTitle} type="button">افزودن سمت</button>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {visibleJobTitles.map((title) => (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-black text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200" key={title}>
                <span>{title}</span>
                <button className="rounded-md border border-rose-200 bg-white px-2 py-1 text-xs text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-400/30 dark:bg-[#132136] dark:text-rose-300" disabled={users.some((user) => user.title === title)} onClick={() => removeJobTitle(title)} type="button">حذف</button>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">
            سمت‌هایی که برای کاربری استفاده شده‌اند تا زمان تغییر سمت آن کاربر قابل حذف نیستند.
          </div>
        </section>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="flex max-h-[min(520px,calc(100vh-260px))] min-h-72 flex-col rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]">
            <div className="mb-3 text-sm font-black text-slate-900 dark:text-white">انتخاب کاربر برای دسترسی</div>
            <div className="grid min-h-0 gap-2 overflow-y-auto pl-1">
              {visibleUsers.map((user) => {
                const role = roleTemplates.find((item) => item.id === effectiveRoleId(user));
                return (
                  <button className={`rounded-lg border p-3 text-right transition ${selectedUser.id === user.id ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10" : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-[#0b1626]"}`} key={user.id} onClick={() => setSelectedUserId(user.id)} type="button">
                    <div className="text-sm font-black text-slate-900 dark:text-white">{userFullName(user)}</div>
                    <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{user.title}</div>
                    <div className={`mt-2 inline-flex rounded-full border px-2 py-1 text-[11px] font-black ${toneClasses(role?.tone ?? "emerald")}`}>{role?.name}</div>
                  </button>
                );
              })}
            </div>
          </aside>
          <section className="grid gap-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
              <div className="text-base font-black text-slate-900 dark:text-white">{userFullName(selectedUser)}</div>
              <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600 dark:bg-[#0b1626] dark:text-slate-300">
                نقش فعلی: {selectedRole.name}. محدوده دسترسی پیشنهادی: {selectedRole.scope}.
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
                <div className="text-sm font-black text-slate-900 dark:text-white">جانشینی‌های این کاربر</div>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500 dark:text-slate-400">
                  این کاربر پس از فعال شدن مرحله بعد، دسترسی کامل افراد زیر را هم خواهد داشت.
                </p>
                <div className="mt-3 grid gap-2">
                  {delegatedUsers.length ? delegatedUsers.map((user) => (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-black text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300" key={user.id}>
                      <span>{userFullName(user)} - {user.title}</span>
                      <button className="rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] text-rose-700 dark:border-rose-400/30 dark:bg-[#0b1626] dark:text-rose-300" onClick={() => removeDelegationTarget(user.id)} type="button">حذف</button>
                    </div>
                  )) : <div className="rounded-lg bg-slate-50 p-3 text-center text-xs font-bold text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">هنوز جانشینی برای این کاربر تعریف نشده است.</div>}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
                <div className="text-sm font-black text-slate-900 dark:text-white">افزودن شخص اصلی</div>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500 dark:text-slate-400">
                  هر نفر می‌تواند جانشین چند کاربر باشد. ارتباط مستقیم دوطرفه مجاز نیست.
                </p>
                <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto pl-1">
                  {availableDelegationTargets.map((user) => (
                    <button className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-right text-xs font-black text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200 dark:hover:bg-emerald-500/10" key={user.id} onClick={() => addDelegationTarget(user.id)} type="button">
                      {userFullName(user)} - {user.title}
                    </button>
                  ))}
                  {!availableDelegationTargets.length ? <div className="rounded-lg bg-slate-50 p-3 text-center text-xs font-bold text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">کاربر قابل انتخابی باقی نمانده است.</div> : null}
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-4 text-xs font-bold leading-7 text-cyan-900 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-100">
              کسانی که جانشین {userFullName(selectedUser)} هستند:
              <div className="mt-2 flex flex-wrap gap-2">
                {delegateUsersForSelected.length ? delegateUsersForSelected.map((user) => (
                  <span className="rounded-full border border-cyan-200 bg-white px-3 py-1 text-cyan-700 dark:border-cyan-400/20 dark:bg-[#0b1626] dark:text-cyan-200" key={user.id}>
                    {userFullName(user)}
                  </span>
                )) : <span className="text-cyan-700/80 dark:text-cyan-100/80">هیچ کاربری هنوز جانشین این فرد نیست.</span>}
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <AssignmentDropZone items={visibleAssignedItems} title={assignment.assignedTitle} onDropItem={assignItem} onRemoveItem={removeItem} />
              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
                <div className="text-sm font-black text-slate-900 dark:text-white">{assignment.availableTitle}</div>
                <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">{assignment.hint}</p>
                <div className="mt-3 grid max-h-80 gap-2 overflow-y-auto pl-1">
                  {visibleAvailableItems.map((item) => (
                    <button className="cursor-grab rounded-lg border border-slate-200 bg-slate-50 p-3 text-right text-xs font-black text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 active:cursor-grabbing dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200 dark:hover:bg-emerald-500/10" draggable key={item.id} onClick={() => assignItem(item.id)} onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)} type="button">
                      {item.name}
                    </button>
                  ))}
                  {!visibleAvailableItems.length ? <div className="rounded-lg bg-slate-50 p-4 text-center text-xs font-bold text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">موردی برای تخصیص باقی نمانده است.</div> : null}
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
              فعلا هر پروژه یک واردکننده اصلی دارد، اما مدل «مالک داده به تفکیک بخش» هم در داده ذخیره می‌شود: `projectId + dataSection + userId + approverUserId`.
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {dataOwnerSections.map((section) => (
                  <div className="rounded-lg border border-amber-200 bg-white/70 p-3 dark:border-amber-400/20 dark:bg-[#0b1626]" key={section.id}>
                    {section.label}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function AssignmentDropZone({
  items,
  onDropItem,
  onRemoveItem,
  title,
}: {
  items: Array<{ id: string; name: string }>;
  onDropItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  title: string;
}) {
  const [isOver, setIsOver] = useState(false);
  return (
    <div
      className={`rounded-lg border-2 border-dashed bg-white p-4 transition dark:bg-[#132136] ${isOver ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10" : "border-slate-300 dark:border-slate-700"}`}
      onDragLeave={() => setIsOver(false)}
      onDragOver={(event) => {
        event.preventDefault();
        setIsOver(true);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsOver(false);
        const itemId = event.dataTransfer.getData("text/plain");
        if (itemId) onDropItem(itemId);
      }}
    >
      <div className="text-sm font-black text-slate-900 dark:text-white">{title}</div>
      <div className="mt-3 grid min-h-36 gap-2">
        {items.length ? (
          items.map((item) => (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-black text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300" key={item.id}>
              <span>{item.name}</span>
              <button className="rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] text-rose-700 dark:border-rose-400/30 dark:bg-[#0b1626] dark:text-rose-300" onClick={() => onRemoveItem(item.id)} type="button">حذف</button>
            </div>
          ))
        ) : (
          <div className="grid place-items-center rounded-lg bg-slate-50 p-6 text-center text-xs font-bold text-slate-500 dark:bg-[#0b1626] dark:text-slate-400">مورد را اینجا رها کنید.</div>
        )}
      </div>
    </div>
  );
}
