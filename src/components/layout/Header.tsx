import { useEffect, useState, type ReactNode } from "react";
import { BellIcon, GridIcon, LayoutIcon, MoonIcon, SunIcon } from "../icons";

interface HeaderProps {
  isDark: boolean;
  onToggleTheme?: () => void;
}

function focusReturnedBugReport(attempt = 0) {
  const reportId = sessionStorage.getItem("bugReportReturnReportId");
  const report = reportId ? document.querySelector<HTMLElement>(`[data-bug-report-id="${reportId}"]`) : null;
  if (!report) {
    if (attempt < 16) window.setTimeout(() => focusReturnedBugReport(attempt + 1), 250);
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

export function Header({ isDark, onToggleTheme }: HeaderProps) {
  const [canReturnToBugReport, setCanReturnToBugReport] = useState(() => sessionStorage.getItem("bugReportReturnActive") === "1");
  const pathname = window.location.pathname;
  const pageTitle = pathname.startsWith("/admin")
    ? "پنل ادمین"
    : pathname.startsWith("/reporting")
      ? "پنل گزارش‌دهی"
      : "داشبورد مدیریتی";

  useEffect(() => {
    function handleReturnState(event: Event) {
      setCanReturnToBugReport(Boolean((event as CustomEvent<{ active?: boolean }>).detail?.active));
    }
    window.addEventListener("bugreport:return-state", handleReturnState);
    return () => window.removeEventListener("bugreport:return-state", handleReturnState);
  }, []);

  return (
    <header className="dashboard-header sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 py-3 backdrop-blur transition-colors sm:px-4 md:px-6 dark:border-slate-800 dark:bg-[#0b1626]/90">
      <div className="flex min-w-0 items-center gap-2">
        <GridIcon className="h-5 w-5 text-slate-700 dark:text-emerald-300" />
        <h1 className="truncate text-base font-extrabold text-slate-800 sm:text-xl dark:text-slate-100">
          {pageTitle}
        </h1>
      </div>
      <div className="flex items-center gap-2 text-slate-700 sm:gap-4 dark:text-slate-200">
        <button
          className="logout-icon-button h-9 w-9 rounded-lg text-rose-500 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
          onClick={() => window.dispatchEvent(new CustomEvent("dashboard:logout"))}
          type="button"
        >
          خروج از حساب
        </button>
        {canReturnToBugReport ? (
          <button
            className="h-9 rounded-lg bg-rose-600 px-3 text-xs font-black text-white shadow-lg shadow-rose-950/20 transition hover:bg-rose-700"
            onClick={() => {
              window.dispatchEvent(new CustomEvent("bugreport:return-to-admin"));
              window.setTimeout(() => focusReturnedBugReport(), 500);
            }}
            type="button"
          >
            بازگشت به گزارش باگ
          </button>
        ) : null}
        <IconButton label="اعلان‌ها">
          <BellIcon className="h-5 w-5" />
        </IconButton>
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
