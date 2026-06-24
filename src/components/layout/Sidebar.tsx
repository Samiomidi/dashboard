import { useEffect, useRef, type ComponentType } from "react";
import { sidebarItems } from "../../data/dashboardData";
import type { DelegationContext } from "../../types/dashboard";
import { BuildingIcon, PanelIcon, UserIcon } from "../icons";

type SidebarNavItem = (typeof sidebarItems)[number] & {
  icon: ComponentType<{ className?: string }>;
};

interface SidebarProps {
  activeKey?: string;
  delegationContext?: DelegationContext;
  isCollapsed: boolean;
  items?: SidebarNavItem[];
  onSelect?: (key: string, item?: SidebarNavItem) => void;
  onToggle?: () => void;
  showBrandIcon?: boolean;
  showBrandTitle?: boolean;
  title?: string;
}

interface SidebarItemProps {
  label: string;
  icon: ComponentType<{ className?: string }>;
  active?: boolean;
  isCollapsed: boolean;
  onClick?: () => void;
}

function currentSidebarUser() {
  if (typeof sessionStorage === "undefined") {
    return { name: "کاربر", title: "" };
  }
  try {
    const user = JSON.parse(sessionStorage.getItem("dashboard-current-user") ?? "{}");
    const name = user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username || "کاربر";
    const title = user.title || user.roleName || (user.username === "admin" ? "ادمین" : "");
    return { name: user.username === "admin" ? "ادمین" : name, title };
  } catch {
    return { name: "کاربر", title: "" };
  }
}

export function Sidebar({
  activeKey,
  delegationContext,
  isCollapsed,
  items = sidebarItems as SidebarNavItem[],
  onSelect,
  onToggle,
  showBrandIcon = true,
  showBrandTitle = true,
  title = "داشبورد مدیریتی",
}: SidebarProps) {
  const sidebarRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const updateWidth = () =>
      document.documentElement.style.setProperty(
        "--dashboard-sidebar-width",
        `${sidebar.getBoundingClientRect().width}px`,
      );
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(sidebar);
    return () => observer.disconnect();
  }, []);

  return (
    <aside
      className={[
        "fixed inset-x-0 bottom-0 z-50 flex h-24 border-t border-white/10 bg-[#1e2d4a] text-slate-400 shadow-2xl shadow-slate-950/20 transition-all duration-300 md:inset-x-auto md:bottom-auto md:right-0 md:top-0 md:h-screen md:flex-col md:border-t-0 dark:bg-[#07111f] dark:text-slate-500",
        isCollapsed ? "md:w-16" : "md:w-max",
      ].join(" ")}
      data-internal-report-button="true"
      ref={sidebarRef}
    >
      <BrandBlock isCollapsed={isCollapsed} onToggle={onToggle} showBrandIcon={showBrandIcon} showBrandTitle={showBrandTitle} title={title} />
      <nav
        className={[
          "no-scrollbar flex flex-1 items-stretch gap-1 overflow-x-auto overflow-y-hidden px-1.5 py-2 md:flex-col md:px-0",
          isCollapsed
            ? "md:overflow-visible"
            : "md:overflow-x-hidden md:overflow-y-auto",
        ].join(" ")}
      >
        {items.map((item) => {
          const key = item.id ?? item.label;
          return (
            <SidebarItem
              active={activeKey ? activeKey === key : item.active}
              icon={item.icon as ComponentType<{ className?: string }>}
              isCollapsed={isCollapsed}
              key={item.label}
              label={item.label}
              onClick={() => onSelect?.(key, item)}
            />
          );
        })}
      </nav>
      <UserBlock delegationContext={delegationContext} isCollapsed={isCollapsed} />
    </aside>
  );
}

function BrandBlock({
  isCollapsed,
  onToggle,
  showBrandIcon,
  showBrandTitle,
  title,
}: {
  isCollapsed: boolean;
  onToggle?: () => void;
  showBrandIcon: boolean;
  showBrandTitle: boolean;
  title: string;
}) {
  return (
    <div className="hidden border-b border-white/10 p-3 md:block">
      <button
        aria-label={isCollapsed ? "باز کردن سایدبار" : "جمع کردن سایدبار"}
        className={`${showBrandIcon || showBrandTitle ? "mb-3" : ""} flex h-9 w-full items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10 hover:text-white`}
        onClick={onToggle}
        type="button"
      >
        <PanelIcon
          className={`h-4 w-4 transition-transform duration-300 ${
            isCollapsed ? "rotate-180" : ""
          }`}
        />
      </button>

      {showBrandIcon || showBrandTitle ? <div
        className={`flex items-center gap-2 ${isCollapsed ? "justify-center" : ""}`}
      >
        {showBrandIcon ? (
          <div className="rounded-lg bg-white/10 p-2 dark:bg-emerald-400/10">
            <BuildingIcon className="h-7 w-7 text-emerald-300" />
          </div>
        ) : null}
        {!isCollapsed && showBrandTitle && (
          <span className="text-xs font-bold leading-5 text-slate-200">
            {title}
          </span>
        )}
      </div> : null}
    </div>
  );
}

function UserBlock({ delegationContext, isCollapsed }: { delegationContext?: DelegationContext; isCollapsed: boolean }) {
  const user = currentSidebarUser();
  return (
    <div
      className={`hidden border-t border-white/10 px-2 py-3 md:flex ${
        isCollapsed
          ? "flex-col items-center gap-1"
          : "items-center gap-2"
      }`}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 dark:bg-slate-800">
        <UserIcon className="h-5 w-5 text-slate-400 dark:text-slate-300" />
      </div>
      {!isCollapsed && (
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-slate-200">
            {user.name}
          </div>
          {user.title ? <div className="truncate text-[10px] text-slate-500">{user.title}</div> : null}
          {delegationContext?.sources.length ? <div className="mt-1 truncate text-[10px] font-bold text-cyan-300">جانشین {delegationContext.sources.length} نفر</div> : null}
        </div>
      )}
      {isCollapsed && delegationContext?.sources.length ? <div className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> : null}
    </div>
  );
}
function SidebarItem({
  label,
  icon: Icon,
  active,
  isCollapsed,
  onClick,
}: SidebarItemProps) {
  return (
    <button
      className={[
        "group relative flex min-w-[4.25rem] flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] leading-4 transition hover:text-white min-[390px]:min-w-[4.75rem] min-[390px]:text-[11px] sm:min-w-20 sm:text-xs md:min-w-0 md:flex-row md:border-r-4 md:px-3 md:py-3 md:text-xs md:leading-5",
        isCollapsed
          ? "md:justify-center md:rounded-none"
          : "md:justify-start md:rounded-none md:px-3",
        active
          ? "bg-emerald-500/15 text-white md:border-emerald-400"
          : "border-transparent text-slate-400 dark:text-slate-500",
      ].join(" ")}
      onClick={onClick}
      type="button"
    >
      <Icon className="h-4 w-4 min-[390px]:h-5 min-[390px]:w-5" />
      <span
        className={`${
          isCollapsed ? "md:hidden" : ""
        } max-w-16 whitespace-normal text-center leading-4 md:max-w-none md:whitespace-nowrap md:text-right md:leading-5`}
      >
        {label}
      </span>
      {isCollapsed && (
        <span className="pointer-events-none invisible absolute right-[calc(100%+0.5rem)] top-1/2 z-[999] -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 opacity-0 shadow-lg shadow-slate-900/10 transition group-hover:visible group-hover:opacity-100 dark:border-slate-700 dark:bg-[#101c2d] dark:text-slate-100">
          {label}
        </span>
      )}
    </button>
  );
}
