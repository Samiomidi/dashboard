import type { ReactNode } from "react";
import { BellIcon, GridIcon, LayoutIcon, MoonIcon, SunIcon } from "../icons";

interface HeaderProps {
  isDark: boolean;
  onToggleTheme?: () => void;
}

export function Header({ isDark, onToggleTheme }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 py-3 backdrop-blur transition-colors sm:px-4 md:px-6 dark:border-slate-800 dark:bg-[#0b1626]/90">
      <div className="flex min-w-0 items-center gap-2">
        <GridIcon className="h-5 w-5 text-slate-700 dark:text-emerald-300" />
        <h1 className="truncate text-base font-extrabold text-slate-800 sm:text-xl dark:text-slate-100">
          پنل مدیریتی
        </h1>
      </div>
      <div className="flex items-center gap-2 text-slate-700 sm:gap-4 dark:text-slate-200">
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
