import { useEffect, useLayoutEffect, useRef, useState } from "react";

type Tone = "emerald" | "amber" | "slate";
type Placement = "top" | "bottom";

const TONE: Record<Tone, { border: string; icon: string; title: string }> = {
  amber: { border: "border-amber-200 dark:border-amber-400/30", icon: "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300", title: "text-amber-700 dark:text-amber-300" },
  emerald: { border: "border-emerald-200 dark:border-emerald-400/30", icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300", title: "text-emerald-700 dark:text-emerald-300" },
  slate: { border: "border-slate-200 dark:border-slate-600", icon: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100", title: "text-slate-700 dark:text-slate-200" },
};

function localize(text?: string) {
  if (!text) return text;
  return text
    .replace("CPI = Actual / Spent * 100", "CPI = EV ÷ AC × ۱۰۰")
    .replace("SPI = Actual / Planned * 100", "SPI = EV ÷ PV × ۱۰۰")
    .replace("Financial = Received / Total Cost * 100", "شاخص مالی = کل پول دریافتی تا کنون ÷ کل هزینه انجام شده تا کنون × ۱۰۰")
    .replace("Physical Progress = latest valid Actual value in S-Curve", "پیشرفت فیزیکی = آخرین مقدار معتبر دیتاست واقعی در جدول S-Curve")
    .replace("Progress = latest valid Actual value in S-Curve", "پیشرفت = آخرین مقدار معتبر دیتاست واقعی در جدول S-Curve")
    .replace("Documents = latest valid Documents value in S-Curve", "مدارک = آخرین مقدار معتبر دیتاست مدارک در جدول S-Curve")
    .replace("Spent = latest valid Spent value in S-Curve", "صرف شده = آخرین مقدار معتبر دیتاست صرف شده در جدول S-Curve")
    .replace("Actual Cost % = Actual Cost Amount / Total Budget * 100", "هزینه واقعی = مبلغ ریالی هزینه شده ÷ بودجه کل × ۱۰۰")
    .replace("Planned = latest valid Planned value in S-Curve", "برنامه = آخرین مقدار معتبر دیتاست برنامه در جدول S-Curve")
    .replace("Actual is the latest valid value from the S-Curve actual dataset. Spent is the latest valid value from the S-Curve spent dataset.", "CPI مخفف Cost Performance Index است. EV یا ارزش کسب شده برابر است با درصد پیشرفت واقعی ضربدر بودجه کل پروژه. AC یا هزینه واقعی برابر است با کل هزینه انجام شده تا کنون. بنابراین CPI از تقسیم کل ارزش کسب شده تا کنون بر کل هزینه انجام شده تا کنون به دست می آید.")
    .replace("Actual and Planned are read from the latest valid S-Curve values.", "SPI مخفف Schedule Performance Index است. EV یا ارزش کسب شده برابر است با درصد پیشرفت واقعی ضربدر بودجه کل پروژه. PV یا ارزش برنامه ریزی شده برابر است با درصد پیشرفت برنامه ای ضربدر بودجه کل پروژه. بنابراین SPI از تقسیم کل ارزش کسب شده تا کنون بر کل ارزش برنامه ریزی شده به دست می آید.")
    .replace("Received and Total Cost are read from the cost rows.", "شاخص مالی از تقسیم کل پول دریافتی تا کنون بر کل هزینه انجام شده تا کنون محاسبه می شود.");
}

function isTouchDevice() {
  return typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches;
}

function getPosition(button: HTMLElement, tooltip: HTMLElement) {
  const rect = button.getBoundingClientRect();
  const tooltipWidth = Math.min(320, window.innerWidth - 24);
  const tooltipHeight = tooltip.offsetHeight || 160;
  const hasRoomAbove = rect.top >= tooltipHeight + 12;
  const hasRoomBelow = window.innerHeight - rect.bottom >= tooltipHeight + 12;
  const placement: Placement = hasRoomAbove || !hasRoomBelow ? "top" : "bottom";
  const left = Math.min(Math.max(rect.left + rect.width / 2 - tooltipWidth / 2, 12), window.innerWidth - tooltipWidth - 12);
  const top = placement === "top" ? Math.max(12, rect.top - tooltipHeight - 12) : Math.min(window.innerHeight - tooltipHeight - 12, rect.bottom + 12);
  const arrowLeft = Math.min(Math.max(rect.left + rect.width / 2 - left - 8, 16), tooltipWidth - 32);
  return { arrowLeft, left, placement, top, width: tooltipWidth };
}

export function FormulaTooltip({ formula, source, title, tone = "emerald" }: { formula: string; source?: string; title: string; tone?: Tone }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ arrowLeft: 24, left: 0, placement: "top" as Placement, top: 0, width: 320 });
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const toneClass = TONE[tone];

  function updatePosition() {
    if (!buttonRef.current || !tooltipRef.current) return;
    setPosition(getPosition(buttonRef.current, tooltipRef.current));
  }

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, formula, title]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || tooltipRef.current?.contains(target)) return;
      setOpen(false);
    }
    function closeOnEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEsc);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEsc);
    };
  }, [open]);

  return (
    <span className="inline-flex shrink-0 items-center align-middle" onMouseEnter={() => !isTouchDevice() && setOpen(true)} onMouseLeave={() => !isTouchDevice() && setOpen(false)}>
      <button aria-expanded={open} aria-label={`نمایش فرمول ${title}`} className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black outline-none transition hover:scale-110 focus:ring-2 ${toneClass.icon}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpen((value) => !value); }} ref={buttonRef} type="button">؟</button>
      <div className={`fixed z-[9999] rounded-2xl border bg-white p-3 text-right text-[11px] font-bold leading-6 text-slate-700 shadow-2xl shadow-slate-950/20 transition-opacity duration-150 dark:bg-[#101c2d] dark:text-slate-200 ${toneClass.border} ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} ref={tooltipRef} style={{ left: position.left, top: position.top, width: position.width }}>
        <div className={`mb-1 text-xs font-black ${toneClass.title}`}>فرمول محاسبه {title}</div>
        <div>{localize(formula)}</div>
        {source ? <div className="mt-2 text-slate-500 dark:text-slate-400">{localize(source)}</div> : null}
        <div className={`absolute h-4 w-4 rotate-45 border bg-white dark:bg-[#101c2d] ${toneClass.border} ${position.placement === "top" ? "-bottom-2 border-r border-b border-t-0 border-l-0" : "-top-2 border-l border-t border-r-0 border-b-0"}`} style={{ left: position.arrowLeft }} />
      </div>
    </span>
  );
}
