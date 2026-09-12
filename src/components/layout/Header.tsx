import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BellIcon,
  BugIcon,
  FolderIcon,
  GridIcon,
  LayoutIcon,
  MoonIcon,
  SunIcon,
} from "../icons";
import type { DelegationContext } from "../../types/dashboard";
import { dueProjectCalendarReminders, readProjectCalendarReminders, writeProjectCalendarReminders } from "../../services/projectCalendarService";

interface HeaderProps {
  adminBugReportUnreadCount?: number;
  delegationContext?: DelegationContext;
  isDark: boolean;
  onToggleTheme?: () => void;
  onOpenAdminBugReports?: () => void;
  projectSummary?: {
    name: string;
    manager: string;
    status: string;
  };
}

function hasOwnedBugReportReturnState() {
  if (sessionStorage.getItem("bugReportReturnActive") !== "1") return false;
  const ownerId = sessionStorage.getItem("bugReportReturnOwnerId");
  try {
    const currentUser = JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "null") as { id?: string } | null;
    return Boolean(ownerId && currentUser?.id === ownerId);
  } catch {
    return false;
  }
}

function currentSessionUserId() {
  try {
    return (JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "null") as { id?: string } | null)?.id ?? "";
  } catch {
    return "";
  }
}

function focusReturnedBugReport(attempt = 0) {
  const reportId = sessionStorage.getItem("bugReportReturnReportId");
  const report = reportId
    ? document.querySelector<HTMLElement>(`[data-bug-report-id="${reportId}"]`)
    : null;
  if (!report) {
    if (attempt < 16)
      window.setTimeout(() => focusReturnedBugReport(attempt + 1), 250);
    return;
  }
  report.scrollIntoView({ behavior: "smooth", block: "center" });
  report.style.borderColor = "rgb(16 185 129)";
  report.style.boxShadow = "0 0 0 4px rgb(16 185 129 / 0.32)";
  report.style.transition = "border-color 300ms, box-shadow 300ms";
  window.setTimeout(() => {
    report.style.borderColor = "";
    report.style.boxShadow = "";
    report.style.transition = "";
  }, 4500);
}

export function Header({
  adminBugReportUnreadCount = 0,
  delegationContext,
  isDark,
  onToggleTheme,
  onOpenAdminBugReports,
  projectSummary,
}: HeaderProps) {
  const [canReturnToBugReport, setCanReturnToBugReport] = useState(
    hasOwnedBugReportReturnState,
  );
  const [inboxCount, setInboxCount] = useState(() =>
    Number(sessionStorage.getItem("dashboard-inbox-pending-count") ?? 0),
  );
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const [calendarNotifications, setCalendarNotifications] = useState(() => {
    try {
      const user = JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "null") as { id?: string } | null;
      return dueProjectCalendarReminders(user?.id);
    } catch {
      return dueProjectCalendarReminders();
    }
  });
  const [globalAdminBugState, setGlobalAdminBugState] = useState(() => ({
    count: Number(sessionStorage.getItem("dashboard-admin-bug-count") ?? 0),
    visible: sessionStorage.getItem("dashboard-admin-bug-visible") === "1",
  }));
  const pathname = window.location.pathname;
  const pageTitle = pathname.startsWith("/admin")
    ? "پنل ادمین"
    : pathname.startsWith("/inbox")
      ? "کارتابل"
      : pathname.startsWith("/reporting")
        ? "پنل گزارش‌دهی"
        : "داشبورد مدیریتی";

  useEffect(() => {
    if (!isNotificationOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      if (!notificationRef.current?.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    return () => document.removeEventListener("pointerdown", handleOutsideClick);
  }, [isNotificationOpen]);

  useEffect(() => {
    function syncCalendarNotifications() {
      try {
        const user = JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "null") as { id?: string } | null;
        setCalendarNotifications(dueProjectCalendarReminders(user?.id));
      } catch {
        setCalendarNotifications(dueProjectCalendarReminders());
      }
    }
    window.addEventListener("dashboard:calendar-reminders", syncCalendarNotifications);
    const timer = window.setInterval(syncCalendarNotifications, 60_000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("dashboard:calendar-reminders", syncCalendarNotifications);
    };
  }, []);

  useEffect(() => {
    function handleReturnState(event: Event) {
      setCanReturnToBugReport(
        Boolean((event as CustomEvent<{ active?: boolean }>).detail?.active),
      );
    }
    window.addEventListener("bugreport:return-state", handleReturnState);
    return () =>
      window.removeEventListener("bugreport:return-state", handleReturnState);
  }, []);

  useEffect(() => {
    function syncAdminBugState() {
      setGlobalAdminBugState({
        count: Number(sessionStorage.getItem("dashboard-admin-bug-count") ?? 0),
        visible: sessionStorage.getItem("dashboard-admin-bug-visible") === "1",
      });
    }
    function handleAdminBugCount(event: Event) {
      const detail = (event as CustomEvent<{ count?: number; visible?: boolean }>).detail;
      setGlobalAdminBugState({ count: Number(detail?.count ?? 0), visible: Boolean(detail?.visible) });
    }
    window.addEventListener("dashboard:admin-bug-count", handleAdminBugCount);
    syncAdminBugState();
    const timer = window.setTimeout(syncAdminBugState, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("dashboard:admin-bug-count", handleAdminBugCount);
    };
  }, []);

  useEffect(() => {
    function handleInboxCount(event: Event) {
      setInboxCount(
        Number((event as CustomEvent<{ count?: number }>).detail?.count ?? 0),
      );
    }
    window.addEventListener("dashboard:inbox-count", handleInboxCount);
    return () =>
      window.removeEventListener("dashboard:inbox-count", handleInboxCount);
  }, []);

  return (
    <header className={`dashboard-header sticky top-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 py-3 backdrop-blur transition-colors sm:px-4 md:px-6 dark:border-slate-800 dark:bg-[#0b1626]/90 ${isNotificationOpen ? "z-[10000]" : "z-30"}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <GridIcon className="h-5 w-5 text-slate-700 dark:text-emerald-300" />
        <h1 className="truncate text-base font-extrabold text-slate-800 sm:text-xl dark:text-slate-100">
          {pageTitle}
        </h1>
        {projectSummary ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-r border-slate-300 pr-3 text-xs font-bold text-slate-500 dark:border-slate-600 dark:text-slate-300">
            <span className="truncate text-sm font-extrabold text-slate-700 dark:text-slate-100">
              {projectSummary.name}
            </span>
            <span className="truncate">
              مدیر پروژه: {projectSummary.manager}
            </span>
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2 text-slate-700 sm:gap-4 dark:text-slate-200">
        {(onOpenAdminBugReports || globalAdminBugState.visible) ? (
          <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white" onClick={onOpenAdminBugReports ?? (() => { window.history.pushState({}, "", "/admin/bug-reports"); window.dispatchEvent(new PopStateEvent("popstate")); })} title="گزارش‌های باگ" type="button">
            <BugIcon className="h-5 w-5" />
            {(onOpenAdminBugReports ? adminBugReportUnreadCount : globalAdminBugState.count) > 0 ? <span className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white">{(onOpenAdminBugReports ? adminBugReportUnreadCount : globalAdminBugState.count).toLocaleString("fa-IR")}</span> : null}
          </button>
        ) : null}
        {delegationContext?.sources.length ? (
          <div className="group relative">
            <button
              className="h-9 rounded-lg border border-cyan-200 bg-cyan-50 px-3 text-xs font-black text-cyan-700 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-200"
              type="button"
            >
              جانشین {delegationContext.sources.length} نفر
            </button>
            <div className="pointer-events-none invisible absolute left-0 top-[calc(100%+0.5rem)] z-[500] w-56 rounded-xl border border-slate-200 bg-white p-3 text-xs font-bold leading-6 text-slate-600 opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-200">
              {delegationContext.sources.map((source) => (
                <div key={source.id}>{source.name}</div>
              ))}
            </div>
          </div>
        ) : null}
        <button
          className="logout-icon-button h-9 w-9 rounded-lg text-rose-500 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("dashboard:logout"))
          }
          type="button"
        >
          خروج از حساب
        </button>
        {canReturnToBugReport ? (
          <button
            className="h-9 rounded-lg bg-rose-600 px-3 text-xs font-black text-white shadow-lg shadow-rose-950/20 transition hover:bg-rose-700"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("bugreport:return-to-admin"),
              );
              window.setTimeout(() => focusReturnedBugReport(), 500);
            }}
            type="button"
          >
            بازگشت به گزارش باگ
          </button>
        ) : null}
        <div className="relative" ref={notificationRef}>
          <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" onClick={() => setIsNotificationOpen((current) => !current)} title="اعلان‌ها" type="button"><BellIcon className="h-5 w-5" />{calendarNotifications.length ? <span className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white">{calendarNotifications.length.toLocaleString("fa-IR")}</span> : null}</button>
          {isNotificationOpen ? <div className="absolute left-0 top-[calc(100%+0.5rem)] z-[10010] w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#101c2d]"><div className="border-b border-slate-200 px-3 py-2 text-sm font-black text-slate-800 dark:border-slate-700 dark:text-white">اعلان‌های تقویم پروژه</div><div className="max-h-80 overflow-y-auto">{calendarNotifications.length ? calendarNotifications.map((item) => <div className="border-b border-slate-100 p-3 last:border-b-0 dark:border-slate-800" key={item.id}><div className="text-xs font-black text-slate-800 dark:text-slate-100">{item.title}</div><div className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">{item.projectName}</div>{item.note ? <div className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{item.note}</div> : null}<button className="mt-2 text-xs font-black text-emerald-600 dark:text-emerald-300" onClick={() => { const all = readProjectCalendarReminders().map((reminder) => reminder.id === item.id ? { ...reminder, completedByUserIds: Array.from(new Set([...(reminder.completedByUserIds ?? []), currentSessionUserId()].filter(Boolean))) } : reminder); writeProjectCalendarReminders(all); }} type="button">انجام شد</button></div>) : <div className="p-5 text-center text-xs font-bold text-slate-500 dark:text-slate-400">اعلان سررسیدشده‌ای ندارید.</div>}</div></div> : null}
        </div>
        <button
          className="relative flex h-9 items-center gap-2 rounded-lg px-2 text-xs font-black text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          onClick={() => {
            if (window.location.pathname === "/inbox") return;
            window.history.pushState({}, "", "/inbox");
            window.dispatchEvent(new PopStateEvent("popstate"));
          }}
          title="کارتابل"
          type="button"
        >
          <FolderIcon className="h-5 w-5" />
          {inboxCount > 0 ? (
            <span className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white">
              {inboxCount.toLocaleString("fa-IR")}
            </span>
          ) : null}
        </button>
        <IconButton
          label={isDark ? "حالت روشن" : "حالت تاریک"}
          onClick={onToggleTheme}
        >
          {isDark ? (
            <SunIcon className="h-5 w-5 text-amber-300" />
          ) : (
            <MoonIcon className="h-5 w-5" />
          )}
        </IconButton>
        <IconButton label="چیدمان">
          <LayoutIcon className="h-5 w-5" />
        </IconButton>
      </div>
    </header>
  );
}

interface IconButtonProps {
  label: string;
  children: ReactNode;
  onClick?: () => void;
}

function IconButton({ label, children, onClick }: IconButtonProps) {
  return (
    <button
      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}
