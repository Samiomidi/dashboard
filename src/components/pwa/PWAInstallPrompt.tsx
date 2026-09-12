import { useEffect, useMemo, useState } from "react";
import { closeModalAnimated } from "../../utils/modalAnimation";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const INSTALL_PROMPT_DISMISSED_KEY = "dashboard-pwa-install-dismissed";
const INSTALL_PROMPT_DELAY_MS = 4500;

function isStandaloneDisplayMode() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isAppleMobileDevice() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [showManualInstallHelp, setShowManualInstallHelp] = useState(false);

  const shouldShowInstallPrompt = useMemo(() => {
    if (typeof window === "undefined") return false;
    if (isStandaloneDisplayMode()) return false;
    return localStorage.getItem(INSTALL_PROMPT_DISMISSED_KEY) !== "true";
  }, []);

  useEffect(() => {
    if (!shouldShowInstallPrompt) return;

    let timerId: number | undefined;

    function showPromptAfterDelay() {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        setIsVisible(true);
      }, INSTALL_PROMPT_DELAY_MS);
    }

    function handleBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      showPromptAfterDelay();
    }

    function handleAppInstalled() {
      localStorage.setItem(INSTALL_PROMPT_DISMISSED_KEY, "true");
      setIsVisible(false);
      setDeferredPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (isAppleMobileDevice()) {
      timerId = window.setTimeout(() => {
        setShowManualInstallHelp(true);
        setIsVisible(true);
      }, INSTALL_PROMPT_DELAY_MS);
    }

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [shouldShowInstallPrompt]);

  async function handleInstall() {
    if (!deferredPrompt) {
      setShowManualInstallHelp(true);
      return;
    }

    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;

    if (choice.outcome === "accepted") {
      localStorage.setItem(INSTALL_PROMPT_DISMISSED_KEY, "true");
      setIsVisible(false);
    }

    setDeferredPrompt(null);
  }

  function handleDismiss() {
    localStorage.setItem(INSTALL_PROMPT_DISMISSED_KEY, "true");
    setIsVisible(false);
  }

  if (!shouldShowInstallPrompt || !isVisible) {
    return null;
  }

  return (
    <div aria-modal="true" className="fixed inset-0 z-[1200] flex items-end justify-center bg-slate-950/55 px-3 pb-4 pt-6 backdrop-blur-sm sm:items-center sm:p-6" role="dialog">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/20 bg-white shadow-2xl shadow-slate-950/30 dark:border-slate-700 dark:bg-[#101c2d]">
        <div className="bg-gradient-to-l from-emerald-600 to-teal-500 px-5 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/18 ring-1 ring-white/25">
              <img
                alt="داشبورد مدیریتی توربوتک"
                className="h-10 w-10"
                src="/icons/pwa-icon.svg"
              />
            </div>
            <div>
              <h2 className="text-base font-black leading-7">
                نصب داشبورد مدیریتی توربوتک
              </h2>
              <p className="mt-1 text-xs font-bold leading-6 text-emerald-50">
                دسترسی سریع‌تر به داشبورد Turbotec با ظاهر یک اپلیکیشن حرفه‌ای
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-5 py-5 text-slate-700 dark:text-slate-200">
          <div className="grid gap-2 text-xs font-bold leading-6">
            <div className="rounded-2xl bg-slate-50 px-3 py-2 dark:bg-[#132136]">
              بدون نیاز به باز کردن مرورگر، مستقیماً وارد داشبورد مدیریتی
              توربوتک شوید.
            </div>
            <div className="rounded-2xl bg-slate-50 px-3 py-2 dark:bg-[#132136]">
              نصب سبک است و با آیکون توربین Turbotec روی صفحه اصلی یا دسکتاپ
              قرار می‌گیرد.
            </div>
          </div>

          {showManualInstallHelp && !deferredPrompt ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs font-bold leading-6 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
              در صورت نمایش ندادن دکمه نصب خودکار، از منوی مرورگر گزینه
              <span className="font-black"> Add to Home screen </span>
              یا
              <span className="font-black"> Install app </span>
              را انتخاب کنید.
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={(event) => closeModalAnimated(event.currentTarget, handleDismiss)}
              type="button"
            >
              بعداً نصب می‌کنم
            </button>
            <button
              className="h-11 rounded-xl bg-emerald-600 px-5 text-sm font-black text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
              onClick={handleInstall}
              type="button"
            >
              نصب Turbotec
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
