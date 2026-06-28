import { FolderIcon } from "../components/icons";
import { Header } from "../components/layout/Header";

interface HomeScreenProps {
  canOpenAdmin?: boolean;
  canOpenDashboard?: boolean;
  canOpenReporting?: boolean;
  isDark: boolean;
  onOpenAdmin: () => void;
  onOpenDashboard: () => void;
  onOpenReporting: () => void;
  onToggleTheme: () => void;
}

export default function HomeScreen({
  canOpenAdmin = false,
  canOpenDashboard = true,
  canOpenReporting = true,
  isDark,
  onOpenAdmin,
  onOpenDashboard,
  onOpenReporting,
  onToggleTheme,
}: HomeScreenProps) {
  return (
    <main className="home-shell flex min-h-screen flex-col bg-slate-100 transition-colors dark:bg-[#07111f]">
      <Header isDark={isDark} onToggleTheme={onToggleTheme} />
      <section className="home-landing-section flex flex-1 items-center justify-center p-4">
        <div className="home-landing-card w-fit max-w-full rounded-lg border border-slate-200 bg-white p-5 text-center shadow-xl shadow-slate-200/70 dark:border-slate-800 dark:bg-[#0b1626] dark:shadow-black/30">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <FolderIcon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            سامانه مدیریت و گزارش‌دهی
          </h1>
          <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
            لطفاً مسیر موردنظر را انتخاب کنید.
          </p>

          <div
            className={`mx-auto mt-6 grid w-fit max-w-full gap-3 ${canOpenDashboard ? "sm:grid-cols-1 lg:grid-cols-1" : "sm:grid-cols-1"} ${canOpenReporting ? "sm:grid-cols-1 lg:grid-cols-2" : "sm:grid-cols-1"} ${canOpenAdmin ? "sm:grid-cols-1 lg:grid-cols-3" : "sm:grid-cols-1"}`}
          >
            {canOpenReporting ? (
              <HomeButton
                onClick={onOpenReporting}
                subtitle="ورود اطلاعات و ثبت گزارش"
                title="ورود به پنل گزارش‌دهی"
              />
            ) : null}
            {canOpenDashboard ? (
              <HomeButton
                onClick={onOpenDashboard}
                subtitle="مشاهده داشبوردهای مدیریتی"
                title="ورود به داشبورد مدیریتی"
              />
            ) : null}{" "}
            {canOpenAdmin ? (
              <HomeButton
                onClick={onOpenAdmin}
                subtitle="مدیریت کاربران، دسترسی‌ها و اطلاعات پایه"
                title="پنل ادمین"
              />
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}

function HomeButton({
  onClick,
  subtitle,
  title,
}: {
  onClick: () => void;
  subtitle: string;
  title: string;
}) {
  return (
    <button
      className="min-h-36 min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-5 text-right transition sm:min-w-72 hover:border-emerald-300 hover:bg-emerald-50 hover:shadow-lg hover:shadow-emerald-900/10 dark:border-slate-700 dark:bg-[#132136] dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10"
      onClick={onClick}
      type="button"
    >
      <div className="text-lg font-black text-slate-900 dark:text-white">
        {title}
      </div>
      <div className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
        {subtitle}
      </div>
    </button>
  );
}
