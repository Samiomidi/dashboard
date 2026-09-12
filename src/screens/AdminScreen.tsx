import { useEffect, useMemo, useRef, useState } from "react";
import { RolesAdminSection, UsersAdminSection } from "../components/admin/RolesUsersAdminSection";
import { ReportableSection } from "../components/feedback/ReportableSection";
import { BugIcon, DatabaseIcon, SettingsIcon, ShieldIcon, UserIcon, UsersIcon } from "../components/icons";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { NumberField } from "../components/forms/Fields";
import type { PendingBugReportDraft } from "../services/bugReportService";
import { PROJECT_BUDGET_YEARS, type DashboardData, type DelegationContext } from "../types/dashboard";
import { BugReportsAdminSection, ClientsAdminSection, ProjectManagersReadOnlySection, ProjectsAdminSection, SimpleOptionsAdminSection } from "./AdminScreenSections.tsx";

type AdminTools = any;
type BaseTab = "clientTypes" | "clients" | "statuses" | "managers" | "costCenters" | "projects" | "hourlyRates";
type AdminTab = BaseTab | "bugReports" | "roles" | "users" | "generalSettings" | "security";
type AdminSidebarKey = "baseInfo" | "bugReports" | "roles" | "users" | "generalSettings" | "security";
type UsersTab = "access" | "activity" | "titles" | "users";

type Props = {
  adminBugReportUnreadCount: number;
  currentUserId: string;
  data: DashboardData;
  delegationContext?: DelegationContext;
  isDark: boolean;
  isSystemAdmin: boolean;
  isSidebarCollapsed: boolean;
  onBackHome: () => void;
  onDataChange: (data: DashboardData) => void;
  onMarkAdminBugReportsRead: (reportId: string) => void;
  onCloseBugReport: (reportId: string) => void;
  onOpenBugReport: (draft: PendingBugReportDraft) => void;
  onReplyBugReport: (reportId: string, message: string) => void;
  onReopenBugReport: (reportId: string) => void;
  onSidebarToggle: () => void;
  onToggleTheme: () => void;
  tools: AdminTools;
};

type ConfirmState = {
  confirmLabel: string;
  dangerTone?: "default" | "soft";
  description: string;
  isDanger?: boolean;
  onConfirm?: () => void;
  title: string;
};

const ADMIN_SIDEBAR_ITEMS = [
  { id: "baseInfo", label: "اطلاعات پایه پروژه‌ها", icon: DatabaseIcon },
  { id: "bugReports", label: "گزارش باگ", icon: BugIcon },
  { id: "roles", label: "نقش‌ها", icon: UsersIcon },
  { id: "users", label: "مدیریت کاربران", icon: UserIcon },
  { id: "generalSettings", label: "تنظیمات عمومی", icon: SettingsIcon },
  { id: "security", label: "امنیت", icon: ShieldIcon },
] satisfies Array<{ id: AdminSidebarKey; label: string; icon: typeof SettingsIcon }>;

const BASE_TABS: Array<{ id: BaseTab; label: string }> = [
  { id: "clientTypes", label: "نوع کارفرما" },
  { id: "clients", label: "کارفرماها" },
  { id: "statuses", label: "وضعیت‌های کلان" },
  { id: "managers", label: "مدیران پروژه" },
  { id: "costCenters", label: "مراکز هزینه" },
  { id: "projects", label: "پروژه‌ها و تخصیص‌ها" },
  { id: "hourlyRates", label: "نرخ نفرساعت" },
];

const ADMIN_TAB_ROUTES: Record<AdminTab, string> = {
  bugReports: "/admin/bug-reports",
  clientTypes: "/admin/base-info/client-types",
  clients: "/admin/base-info/clients",
  costCenters: "/admin/base-info/cost-centers",
  generalSettings: "/admin/settings",
  hourlyRates: "/admin/base-info/hourly-rates",
  managers: "/admin/base-info/managers",
  projects: "/admin/base-info/projects",
  roles: "/admin/roles",
  security: "/admin/security",
  statuses: "/admin/base-info/statuses",
  users: "/admin/users",
};

const BASE_INFO_ROUTE = "/admin/base-info";

const USERS_TAB_ROUTES: Record<UsersTab, string> = {
  access: "/admin/users/access",
  activity: "/admin/users/activity",
  titles: "/admin/users/titles",
  users: "/admin/users/list",
};

function adminRouteState(pathname = window.location.pathname): { adminTab: AdminTab; usersTab: UsersTab } {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/admin";
  if (normalizedPath === "/admin") return { adminTab: "bugReports", usersTab: "users" };
  if (normalizedPath === BASE_INFO_ROUTE) return { adminTab: "clientTypes", usersTab: "users" };
  const usersTab = (Object.entries(USERS_TAB_ROUTES).find(([, path]) => path === normalizedPath)?.[0] ?? "users") as UsersTab;
  if (normalizedPath.startsWith("/admin/users")) return { adminTab: "users", usersTab };
  const legacyBaseRoutes: Record<string, BaseTab> = {
    "/admin/client-types": "clientTypes",
    "/admin/clients": "clients",
    "/admin/cost-centers": "costCenters",
    "/admin/managers": "managers",
    "/admin/projects": "projects",
    "/admin/statuses": "statuses",
  };
  const adminTab = (legacyBaseRoutes[normalizedPath] ?? Object.entries(ADMIN_TAB_ROUTES).find(([, path]) => path === normalizedPath)?.[0] ?? "bugReports") as AdminTab;
  return { adminTab, usersTab: "users" };
}

function pushAdminRoute(path: string) {
  if (window.location.pathname === path) return;
  window.history.pushState({}, "", path);
}

function sidebarKeyForTab(tab: AdminTab): AdminSidebarKey {
  if (tab === "bugReports" || tab === "roles" || tab === "users" || tab === "generalSettings" || tab === "security") return tab;
  return "baseInfo";
}

function firstBaseTab(tab: AdminTab): BaseTab {
  return BASE_TABS.some((item) => item.id === tab) ? (tab as BaseTab) : "clientTypes";
}

function adminTabLabel(tab: AdminTab) {
  return BASE_TABS.find((item) => item.id === tab)?.label ?? ADMIN_SIDEBAR_ITEMS.find((item) => item.id === tab)?.label ?? "بخش جدید";
}

function usersTabLabel(tab: UsersTab) {
  if (tab === "access") return "دسترسی‌ها";
  if (tab === "activity") return "رفتار کاربران";
  if (tab === "titles") return "سمت‌ها";
  return "کاربران";
}

function adminSectionDescription(tab: AdminTab, usersTab: UsersTab) {
  if (tab === "bugReports") return "گزارش‌های ثبت‌شده کاربران، اسکرین‌شات‌ها و مسیر بازگشت هر گزارش.";
  if (tab === "roles") return "مدیریت نقش‌ها، ماتریس دسترسی‌ها و سطح مجوزهای هر نقش.";
  if (tab === "users") {
    if (usersTab === "access") return "کنترل دسترسی کاربران، تخصیص پروژه‌ها، مدیران و جانشین‌ها.";
    if (usersTab === "activity") return "رصد ورودها، رفتار کاربران و تاریخچه تغییرات بر اساس کاربر یا پروژه.";
    if (usersTab === "titles") return "مدیریت سمت‌های قابل انتخاب برای کاربران.";
    return "تعریف، ویرایش و فعال یا غیرفعال کردن کاربران سامانه.";
  }
  if (tab === "generalSettings") return "تنظیمات عمومی سامانه و گزینه‌های سراسری پنل.";
  if (tab === "security") return "ردپای تغییرات، جانشینی‌ها و رویدادهای امنیتی ثبت‌شده.";
  if (tab === "projects") return "مدیریت پروژه‌ها، اطلاعات پایه پروژه و تخصیص مدیر پروژه.";
  if (tab === "hourlyRates") return "تعریف نرخ هر نفرساعت مهندسی برای سال‌های بودجه پروژه.";
  return `${adminTabLabel(tab)}، گزینه‌های وابسته و ارتباط آن با پروژه‌ها.`;
}

function PlaceholderPanel({ title }: { title: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400">
      {title} در مرحله بعد به تنظیمات عملیاتی وصل می‌شود.
    </div>
  );
}

function AccessAuditPanel({ data }: { data: DashboardData }) {
  const items = [...(data.accessAudit ?? [])].reverse();
  if (!items.length) return <PlaceholderPanel title="امنیت" />;
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#132136]">
      <h3 className="text-base font-black text-slate-900 dark:text-white">ردپای جانشینی</h3>
      <div className="mt-4 grid gap-2">
        {items.slice(0, 30).map((item) => (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200" key={item.id}>
            <div className="font-black text-slate-900 dark:text-white">{item.actorUserName} روی پروژه {item.projectName ?? item.projectId} عمل {item.action} را انجام داد.</div>
            {item.changes?.length ? <div className="mt-1 text-slate-600 dark:text-slate-300">تعداد تغییرات ثبت‌شده: {item.changes.length.toLocaleString("fa-IR")}</div> : null}
            <div className="mt-1 text-cyan-700 dark:text-cyan-300">دسترسی از طرف: {item.delegatedFromUserNames.join("، ")}</div>
            <div className="mt-1 text-slate-500 dark:text-slate-400">{new Date(item.createdAt).toLocaleString("fa-IR")}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AdminScreen({
  adminBugReportUnreadCount,
  currentUserId,
  data,
  delegationContext,
  isDark,
  isSystemAdmin,
  isSidebarCollapsed,
  onBackHome,
  onDataChange,
  onMarkAdminBugReportsRead,
  onCloseBugReport,
  onOpenBugReport,
  onReplyBugReport,
  onReopenBugReport,
  onSidebarToggle,
  onToggleTheme,
  tools,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionFileInputRef = useRef<HTMLInputElement | null>(null);
  const initialRouteState = useMemo(() => adminRouteState(), []);
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>(initialRouteState.adminTab);
  const [activeUsersTab, setActiveUsersTab] = useState<UsersTab>(initialRouteState.usersTab);
  const [adminSearch, setAdminSearch] = useState("");
  const [editingData, setEditingData] = useState(() => tools.clone(data));
  const [message, setMessage] = useState("");
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [usersFormHasUnsavedChanges, setUsersFormHasUnsavedChanges] = useState(false);
  const [pendingProjectFocus, setPendingProjectFocus] = useState<string | null>(null);
  const [activeProjectHighlight, setActiveProjectHighlight] = useState<string | null>(null);

  useEffect(() => {
    setEditingData(tools.clone(data));
    setAdminSearch("");
    setUsersFormHasUnsavedChanges(false);
  }, [data, activeAdminTab, tools]);

  useEffect(() => {
    const routeState = adminRouteState();
    if (window.location.pathname === "/admin") {
      window.history.replaceState({}, "", ADMIN_TAB_ROUTES[routeState.adminTab]);
    }
    if (window.location.pathname.replace(/\/+$/, "") === BASE_INFO_ROUTE) {
      window.history.replaceState({}, "", ADMIN_TAB_ROUTES[routeState.adminTab]);
    }
    setActiveAdminTab(routeState.adminTab);
    setActiveUsersTab(routeState.usersTab);

    function handlePopState() {
      const nextRouteState = adminRouteState();
      setActiveAdminTab(nextRouteState.adminTab);
      setActiveUsersTab(nextRouteState.usersTab);
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (activeAdminTab !== "projects" || !pendingProjectFocus) return;
    const timer = window.setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-project-focus-id="${pendingProjectFocus}"]`);
      if (row) {
        row.scrollIntoView({ behavior: "smooth", block: "center" });
        setActiveProjectHighlight(pendingProjectFocus);
        window.setTimeout(() => setActiveProjectHighlight(null), 1800);
      }
      setPendingProjectFocus(null);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeAdminTab, editingData.projects, pendingProjectFocus]);

  const activeSidebarKey = sidebarKeyForTab(activeAdminTab);
  const isBaseInfoTab = activeSidebarKey === "baseInfo";
  const activeBaseTab = firstBaseTab(activeAdminTab);
  const adminHeaderTitle = activeAdminTab === "users" ? `مدیریت کاربران / ${usersTabLabel(activeUsersTab)}` : `پنل ادمین / ${adminTabLabel(activeAdminTab)}`;
  const adminHeaderDescription = adminSectionDescription(activeAdminTab, activeUsersTab);
  const hasUnsavedTabChanges = JSON.stringify(editingData) !== JSON.stringify(data);
  const hasUnsavedAdminChanges = hasUnsavedTabChanges || usersFormHasUnsavedChanges;
  const canSaveActiveTab = isBaseInfoTab || activeAdminTab === "roles" || (activeAdminTab === "users" && (activeUsersTab === "access" || activeUsersTab === "titles"));
  const clientTypeOptions = editingData.filters.filterGroups.find((item: any) => item.id === "clientType")?.options ?? [];
  const statusOptions = editingData.filters.filterGroups.find((item: any) => item.id === "status")?.options ?? [];
  const summaryCards = useMemo(
    () => [
      { label: "پروژه‌ها", value: editingData.projects.length },
      { label: "وضعیت‌ها", value: statusOptions.length },
      { label: "کارفرماها", value: tools.getFilterOptions(editingData, "client").length },
      { label: "نوع کارفرما", value: clientTypeOptions.length },
      { label: "مدیران پروژه", value: editingData.filters.projectManagers.length },
      { label: "کدهای مرکز هزینه", value: editingData.filters.costCenterCodes.length },
    ],
    [clientTypeOptions.length, editingData, statusOptions.length, tools],
  );

  function saveCurrentTab() {
    onDataChange(editingData);
    setUsersFormHasUnsavedChanges(false);
    setMessage("تغییرات این تب ذخیره شد.");
  }

  function commitUsersData(nextData: DashboardData) {
    setEditingData(nextData);
    onDataChange(nextData);
    setUsersFormHasUnsavedChanges(false);
    setMessage("تغییرات کاربر ذخیره شد.");
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextData = await tools.importAdminExcel(file, data);
      setEditingData(tools.normalizeAdminData(nextData));
      setMessage("فایل اکسل خوانده شد. تغییرات را بررسی و ذخیره کنید.");
    } catch {
      setMessage("فایل اکسل با قالب اطلاعات پایه سازگار نیست.");
    } finally {
      event.target.value = "";
    }
  }

  async function handleSectionImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const nextData = await tools.importSectionExcel(file, activeBaseTab, editingData);
      setEditingData(tools.normalizeAdminData(nextData));
      setMessage("فایل اکسل همین بخش خوانده شد.");
    } catch {
      setMessage("فایل اکسل این بخش قابل خواندن نیست.");
    } finally {
      event.target.value = "";
    }
  }

  function openConfirm(state: ConfirmState) {
    setConfirmState(state);
  }

  function openUnsavedNavigationConfirm(targetLabel: string, onConfirm: () => void, mode: "back" | "tab" = "tab") {
    openConfirm({
      confirmLabel: mode === "back" ? "خروج بدون ذخیره" : "تغییر بدون ذخیره",
      dangerTone: "soft",
      description:
        mode === "back"
          ? "تغییرات ذخیره‌نشده‌ای در پنل ادمین وجود دارد. قبل از خروج، از دکمه «ذخیره این تب» استفاده کنید؛ در غیر این صورت تغییرات فعلی از دست می‌رود."
          : `تغییرات ذخیره‌نشده‌ای در این بخش وجود دارد. قبل از رفتن به «${targetLabel}»، از دکمه «ذخیره این تب» استفاده کنید؛ در غیر این صورت تغییرات فعلی از دست می‌رود.`,
      isDanger: true,
      onConfirm,
      title: "تغییرات ذخیره‌نشده دارید",
    });
  }

  function runAfterUnsavedCheck(targetLabel: string, action: () => void, mode: "back" | "tab" = "tab") {
    if (!hasUnsavedAdminChanges) {
      action();
      return;
    }
    openUnsavedNavigationConfirm(targetLabel, () => {
      setEditingData(tools.clone(data));
      setUsersFormHasUnsavedChanges(false);
      setMessage("");
      action();
    }, mode);
  }

  function handleConnectedProjectClick(project: { id: string }) {
    runAfterUnsavedCheck(adminTabLabel("projects"), () => {
      setActiveAdminTab("projects");
      pushAdminRoute(ADMIN_TAB_ROUTES.projects);
      setPendingProjectFocus(project.id);
      setActiveProjectHighlight(project.id);
    });
  }

  function selectAdminTab(tab: AdminTab) {
    if (tab === activeAdminTab) return;
    runAfterUnsavedCheck(adminTabLabel(tab), () => {
      setActiveAdminTab(tab);
      if (tab !== "users") pushAdminRoute(ADMIN_TAB_ROUTES[tab]);
      else pushAdminRoute(USERS_TAB_ROUTES[activeUsersTab]);
    });
  }

  function selectUsersTab(tab: UsersTab) {
    if (activeAdminTab === "users" && tab === activeUsersTab) return;
    runAfterUnsavedCheck(usersTabLabel(tab), () => {
      setActiveUsersTab(tab);
      setActiveAdminTab("users");
      pushAdminRoute(USERS_TAB_ROUTES[tab]);
    });
  }

  function handleAdminSidebarSelect(key: string) {
    if (key === "baseInfo") {
      if (activeSidebarKey === "baseInfo") return;
      runAfterUnsavedCheck(adminTabLabel(activeBaseTab), () => {
        setActiveAdminTab(activeBaseTab);
        pushAdminRoute(ADMIN_TAB_ROUTES[activeBaseTab]);
      });
    }
    else selectAdminTab(key as AdminTab);
  }

  function handleBackHome() {
    runAfterUnsavedCheck("خانه", onBackHome, "back");
  }

  return (
    <>
      <Sidebar activeKey={activeSidebarKey} delegationContext={delegationContext} isCollapsed={isSidebarCollapsed} items={ADMIN_SIDEBAR_ITEMS} onSelect={handleAdminSidebarSelect} onToggle={onSidebarToggle} showBrandIcon={false} showBrandTitle={false} />
      <main className="min-h-screen bg-slate-100 pb-28 transition-[margin,colors] duration-300 md:mr-[var(--dashboard-sidebar-width,4rem)] md:pb-0 dark:bg-[#07111f]">
        <Header adminBugReportUnreadCount={isSystemAdmin ? adminBugReportUnreadCount : 0} delegationContext={delegationContext} isDark={isDark} onOpenAdminBugReports={isSystemAdmin ? () => selectAdminTab("bugReports") : undefined} onToggleTheme={onToggleTheme} />
        <section className="grid w-full gap-4 p-3 sm:p-4 lg:p-6">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/60 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/25">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <SettingsIcon className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-xl font-black text-slate-900 dark:text-white">{adminHeaderTitle}</h1>
                  <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">{adminHeaderDescription}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <ReportableSection area="admin" buttonPlacement="inline" onOpenBugReport={onOpenBugReport} sectionId="admin-toolbar" sectionTitle="پنل ادمین">
                  <span className="sr-only">گزارش مشکل پنل ادمین</span>
                </ReportableSection>
                <button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-black text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300" onClick={handleBackHome} type="button">
                  بازگشت به خانه
                </button>
              </div>
            </div>
            {isBaseInfoTab ? (
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button className="h-11 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950" onClick={() => tools.downloadAdminExcel(data)} type="button">خروجی کل اطلاعات</button>
                <button className="h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => fileInputRef.current?.click()} type="button">ورود اطلاعات کامل از اکسل</button>
                <input accept=".xlsx,.xls" className="hidden" onChange={handleImport} ref={fileInputRef} type="file" />
              </div>
            ) : null}
            {message ? <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{message}</div> : null}
          </div>

          {isBaseInfoTab ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{summaryCards.map((card) => <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]" key={card.label}><div className="text-sm font-bold text-slate-500 dark:text-slate-400">{card.label}</div><div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{card.value}</div></div>)}</div> : null}

          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0b1626]">
            {canSaveActiveTab ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {isBaseInfoTab && activeBaseTab !== "hourlyRates" ? <button className="h-10 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300" onClick={() => tools.downloadSectionExcel(editingData, activeBaseTab)} type="button">خروجی اکسل همین بخش</button> : null}
                  {isBaseInfoTab && activeBaseTab !== "hourlyRates" ? <button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300" onClick={() => sectionFileInputRef.current?.click()} type="button">ورود اکسل همین بخش</button> : null}
                  <button className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950" disabled={!hasUnsavedTabChanges} onClick={saveCurrentTab} type="button">ذخیره این تب</button>
                  <input accept=".xlsx,.xls" className="hidden" onChange={handleSectionImport} ref={sectionFileInputRef} type="file" />
                </div>
                {isBaseInfoTab ? <div className="mt-4 flex flex-wrap gap-2">
                  {BASE_TABS.map((tab) => (
                    <button className={`h-11 rounded-lg px-4 text-sm font-black transition ${activeBaseTab === tab.id ? "bg-emerald-500 text-emerald-950" : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"}`} key={tab.id} onClick={() => selectAdminTab(tab.id)} type="button">
                      {tab.label}
                    </button>
                  ))}
                </div> : null}
              </>
            ) : null}
            <label className="mt-4 grid gap-1 text-right">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">جستجو در همین تب</span>
              <input className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100" onChange={(event) => setAdminSearch(event.target.value)} value={adminSearch} />
            </label>
            <ReportableSection area="admin" hideReportButton onOpenBugReport={onOpenBugReport} sectionId={`admin-${activeAdminTab}`} sectionTitle="پنل ادمین">
              <div className="mt-4">
                {activeAdminTab === "bugReports" && <BugReportsAdminSection canReopen={isSystemAdmin} currentUserId={currentUserId} onClose={onCloseBugReport} onMarkRead={onMarkAdminBugReportsRead} onReopen={onReopenBugReport} onReply={onReplyBugReport} reports={editingData.bugReports ?? []} searchQuery={adminSearch} />}
                {activeAdminTab === "clientTypes" && <SimpleOptionsAdminSection data={editingData} label="نوع کارفرما" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="clientTypes" tools={tools} values={clientTypeOptions} />}
                {activeAdminTab === "clients" && <ClientsAdminSection data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}
                {activeAdminTab === "statuses" && <SimpleOptionsAdminSection data={editingData} label="وضعیت کلان" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="statuses" tools={tools} values={statusOptions} />}
                {activeAdminTab === "managers" && <ProjectManagersReadOnlySection data={editingData} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}
                {activeAdminTab === "costCenters" && <SimpleOptionsAdminSection data={editingData} label="کد مرکز هزینه" onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} section="costCenters" tools={tools} values={editingData.filters.costCenterCodes} />}
                {activeAdminTab === "projects" && <ProjectsAdminSection activeProjectHighlight={activeProjectHighlight} data={editingData} onChange={setEditingData} onConfirmAction={openConfirm} onProjectClick={handleConnectedProjectClick} searchQuery={adminSearch} tools={tools} />}
                {activeAdminTab === "hourlyRates" && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{PROJECT_BUDGET_YEARS.filter((year) => year.includes(adminSearch.trim())).map((year) => <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700" key={year}><NumberField label={`نرخ هر نفرساعت ${year}`} onChange={(value) => setEditingData((current) => ({ ...current, engineeringHourlyRates: { ...(current.engineeringHourlyRates ?? {}), [year]: value } }))} unit="ریال" value={editingData.engineeringHourlyRates?.[year] ?? ""} /></div>)}</div>}
                {activeAdminTab === "roles" && <RolesAdminSection data={editingData} onChange={setEditingData} searchQuery={adminSearch} />}
                {activeAdminTab === "users" && <UsersAdminSection activeTab={activeUsersTab} data={editingData} onActiveTabChange={selectUsersTab} onChange={setEditingData} onCommit={commitUsersData} onLocalDirtyChange={setUsersFormHasUnsavedChanges} searchQuery={adminSearch} />}
                {activeAdminTab === "generalSettings" && <PlaceholderPanel title="تنظیمات عمومی" />}
                {activeAdminTab === "security" && <AccessAuditPanel data={editingData} />}
              </div>
            </ReportableSection>
          </div>
        </section>
        <ConfirmModal cancelLabel="انصراف" confirmLabel={confirmState?.confirmLabel ?? ""} dangerTone={confirmState?.dangerTone} description={confirmState?.description} isDanger={confirmState?.isDanger} isOpen={Boolean(confirmState)} onCancel={() => setConfirmState(null)} onConfirm={confirmState?.onConfirm ? () => { const action = confirmState.onConfirm; setConfirmState(null); action(); } : undefined} title={confirmState?.title ?? ""} />
      </main>
    </>
  );
}
