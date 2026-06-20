import { useEffect, useRef, useState, type ReactNode } from "react";
import { BugIcon } from "../icons";
import type { BugReportFilterContext } from "../../types/dashboard";

interface ReportableSectionProps {
  area: "dashboard" | "reporting" | "admin";
  children: ReactNode;
  className?: string;
  projectId?: string;
  projectName?: string;
  sectionId: string;
  sectionTitle: string;
  dateRangeLabel?: string;
  filtersSummary?: BugReportFilterContext[];
  projectNames?: string[];
  hideReportButton?: boolean;
  buttonPlacement?: "floating" | "inline";
  onOpenBugReport: (draft: {
    area: "dashboard" | "reporting" | "admin";
    projectId?: string;
    projectName?: string;
    screenshotDataUrl: string;
    sectionId: string;
    sectionTitle: string;
    dateRangeLabel?: string;
    filtersSummary?: BugReportFilterContext[];
    projectNames?: string[];
  }) => void;
}

type SelectionRect = { x: number; y: number; width: number; height: number };
type DragMode = "move" | "new" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw" | null;

const FLOATING_BUTTON_CLASS = "absolute left-3 -top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-lg shadow-slate-950/10 backdrop-blur transition hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-[#132136]/95 dark:text-slate-400 dark:shadow-black/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300";
const INLINE_BUTTON_CLASS = "flex h-10 w-fit items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-black text-rose-700 shadow-sm shadow-rose-950/5 transition hover:-translate-y-0.5 hover:bg-rose-100 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20";
const ADMIN_BUTTON_CLASS = "flex h-9 w-9 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-700 shadow-xl shadow-slate-950/15 transition hover:-translate-y-0.5 hover:bg-rose-50 dark:border-rose-400/30 dark:bg-[#132136] dark:text-rose-300 dark:hover:bg-rose-500/10";
const MIN_SIZE = 24;
const AUTO_SCROLL_EDGE = 72;
const AUTO_SCROLL_STEP = 28;

function AppLoader({ title }: { title: string }) {
  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md" data-internal-report-button="true">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-600/60 bg-[#07111f]/95 p-6 text-center shadow-2xl shadow-black/50">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-cyan-300/70 to-transparent" />
        <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/5 shadow-[0_0_45px_rgba(34,211,238,0.18)]">
          <div className="relative h-24 w-24 animate-[spin_1.4s_linear_infinite] rounded-full border border-cyan-300/30 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 shadow-inner">
            {Array.from({ length: 12 }).map((_, index) => (
              <span className="absolute left-1/2 top-1/2 h-2 w-10 origin-left rounded-full bg-gradient-to-r from-cyan-200/90 to-slate-500/20" key={index} style={{ transform: `rotate(${index * 30}deg) translateX(7px)` }} />
            ))}
            <div className="absolute inset-7 rounded-full border border-emerald-300/50 bg-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)]" />
          </div>
        </div>
        <div className="mt-5 text-lg font-black text-white">{title}</div>
        <p className="mt-2 text-sm font-bold leading-7 text-slate-400">تصویر انتخاب‌شده و فرم گزارش مشکل در حال آماده‌سازی است.</p>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-l from-cyan-300 via-emerald-300 to-cyan-300" /></div>
      </div>
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function documentSize() {
  return {
    width: Math.max(1, document.body.scrollWidth, document.documentElement.scrollWidth, window.innerWidth),
    height: Math.max(1, document.body.scrollHeight, document.documentElement.scrollHeight, window.innerHeight),
  };
}

function normalizeRect(rect: SelectionRect): SelectionRect {
  const size = documentSize();
  const width = clamp(rect.width, MIN_SIZE, size.width);
  const height = clamp(rect.height, MIN_SIZE, size.height);
  return {
    x: clamp(rect.x, 0, size.width - width),
    y: clamp(rect.y, 0, size.height - height),
    width,
    height,
  };
}

function rectFromPoints(a: { x: number; y: number }, b: { x: number; y: number }) {
  return normalizeRect({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) });
}

function updateRectByDrag(rect: SelectionRect, mode: DragMode, deltaX: number, deltaY: number) {
  if (!mode) return rect;
  const next = { ...rect };
  if (mode === "move") {
    next.x += deltaX;
    next.y += deltaY;
  }
  if (mode.includes("e")) next.width += deltaX;
  if (mode.includes("s")) next.height += deltaY;
  if (mode.includes("w")) {
    next.x += deltaX;
    next.width -= deltaX;
  }
  if (mode.includes("n")) {
    next.y += deltaY;
    next.height -= deltaY;
  }
  return normalizeRect(next);
}

function autoScrollIfNeeded(clientY: number) {
  if (clientY > window.innerHeight - AUTO_SCROLL_EDGE) {
    window.scrollBy({ top: AUTO_SCROLL_STEP, behavior: "auto" });
    return;
  }
  if (clientY < AUTO_SCROLL_EDGE) {
    window.scrollBy({ top: -AUTO_SCROLL_STEP, behavior: "auto" });
  }
}

async function captureSelection(selection: SelectionRect) {
  await document.fonts?.ready;
  const { domToCanvas } = await import("modern-screenshot");
  const requestedScale = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
  const fullCanvas = await domToCanvas(document.body, {
    backgroundColor: document.documentElement.classList.contains("dark") ? "#07111f" : "#f8fafc",
    scale: requestedScale,
    filter: (node: Node) => !(node instanceof HTMLElement && node.dataset.internalReportButton === "true"),
  });
  const size = documentSize();
  const scaleX = fullCanvas.width / size.width;
  const scaleY = fullCanvas.height / size.height;
  const sourceX = clamp(Math.round(selection.x * scaleX), 0, fullCanvas.width - 1);
  const sourceY = clamp(Math.round(selection.y * scaleY), 0, fullCanvas.height - 1);
  const sourceWidth = clamp(Math.round(selection.width * scaleX), 1, fullCanvas.width - sourceX);
  const sourceHeight = clamp(Math.round(selection.height * scaleY), 1, fullCanvas.height - sourceY);
  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = sourceWidth;
  croppedCanvas.height = sourceHeight;
  const context = croppedCanvas.getContext("2d");
  if (!context) throw new Error("Canvas context is not available");
  context.drawImage(fullCanvas, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, sourceWidth, sourceHeight);
  return croppedCanvas.toDataURL("image/png");
}

function SelectionOverlay({ isCapturing, onCancel, onSelect }: { isCapturing: boolean; onCancel: () => void; onSelect: (selection: SelectionRect) => void }) {
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [scrollTick, setScrollTick] = useState(0);
  const dragRef = useRef<{ mode: DragMode; start: { x: number; y: number }; original: SelectionRect | null } | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onCancel(); };
    const handleScroll = () => setScrollTick((value) => value + 1);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [onCancel]);

  function getPoint(event: React.PointerEvent) {
    return { x: event.clientX + window.scrollX, y: event.clientY + window.scrollY };
  }

  function startDrag(event: React.PointerEvent, mode: DragMode) {
    if (isCapturing) return;
    event.preventDefault();
    event.stopPropagation();
    const point = getPoint(event);
    dragRef.current = { mode, start: point, original: selection };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (!selection || mode === "new") setSelection({ x: point.x, y: point.y, width: MIN_SIZE, height: MIN_SIZE });
  }

  function moveDrag(event: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag || isCapturing) return;
    event.preventDefault();
    autoScrollIfNeeded(event.clientY);
    const point = getPoint(event);
    const deltaX = point.x - drag.start.x;
    const deltaY = point.y - drag.start.y;
    if (!drag.original || drag.mode === "new") {
      setSelection(rectFromPoints(drag.start, point));
      return;
    }
    setSelection(updateRectByDrag(drag.original, drag.mode, deltaX, deltaY));
  }

  function endDrag(event: React.PointerEvent) {
    if (!dragRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
  }

  function stopControlEvent(event: React.PointerEvent | React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  const handleClass = "absolute h-7 w-7 rounded-full border-2 border-white bg-amber-400 shadow-xl shadow-black/40 touch-none";
  const selectionStyle = selection ? { height: selection.height, left: selection.x - window.scrollX, top: selection.y - window.scrollY, width: selection.width } : undefined;
  void scrollTick;

  return (
    <div
      className={`fixed inset-0 z-[9999] touch-none ${selection ? "bg-transparent" : "bg-slate-950/45 backdrop-blur-[1px]"}`}
      data-internal-report-button="true"
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('[data-selection-control="true"]')) return;
        if (event.target !== event.currentTarget) return;
        startDrag(event, "new");
      }}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="pointer-events-none absolute right-1/2 top-6 max-w-[calc(100vw-32px)] translate-x-1/2 rounded-2xl border border-white/20 bg-slate-950/80 px-4 py-3 text-center text-sm font-black text-white shadow-2xl">ناحیه مشکل‌دار را انتخاب کنید؛ سپس اندازه را تنظیم و تأیید کنید</div>
      {selection ? (
        <div className="absolute border-2 border-amber-300 bg-transparent shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] touch-none" data-selection-control="true" style={selectionStyle} onPointerDown={(event) => startDrag(event, "move")}>
          <button aria-label="تغییر اندازه بالا راست" className={`${handleClass} -right-4 -top-4 cursor-nesw-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "ne")} type="button" />
          <button aria-label="تغییر اندازه بالا چپ" className={`${handleClass} -left-4 -top-4 cursor-nwse-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "nw")} type="button" />
          <button aria-label="تغییر اندازه پایین راست" className={`${handleClass} -bottom-4 -right-4 cursor-nwse-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "se")} type="button" />
          <button aria-label="تغییر اندازه پایین چپ" className={`${handleClass} -bottom-4 -left-4 cursor-nesw-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "sw")} type="button" />
          <button aria-label="بزرگ کردن عرض از راست" className={`${handleClass} -right-4 top-1/2 -translate-y-1/2 cursor-ew-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "e")} type="button" />
          <button aria-label="بزرگ کردن عرض از چپ" className={`${handleClass} -left-4 top-1/2 -translate-y-1/2 cursor-ew-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "w")} type="button" />
          <button aria-label="بزرگ کردن ارتفاع از بالا" className={`${handleClass} left-1/2 -top-4 -translate-x-1/2 cursor-ns-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "n")} type="button" />
          <button aria-label="بزرگ کردن ارتفاع از پایین" className={`${handleClass} -bottom-4 left-1/2 -translate-x-1/2 cursor-ns-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "s")} type="button" />
        </div>
      ) : null}
      <div className="absolute bottom-5 left-1/2 flex w-[calc(100vw-32px)] max-w-md -translate-x-1/2 gap-2 rounded-2xl border border-white/15 bg-slate-950/85 p-2 shadow-2xl" data-selection-control="true" onPointerDown={stopControlEvent} onPointerMove={stopControlEvent} onPointerUp={stopControlEvent}>
        <button className="h-11 flex-1 rounded-xl bg-emerald-500 text-sm font-black text-emerald-950 disabled:cursor-not-allowed disabled:opacity-50" data-selection-control="true" disabled={!selection || isCapturing} onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (selection) onSelect(selection); }} onPointerDown={stopControlEvent} type="button">تأیید اسکرین‌شات</button>
        <button className="h-11 flex-1 rounded-xl border border-white/20 bg-white/10 text-sm font-black text-white" data-selection-control="true" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setSelection(null); }} onPointerDown={stopControlEvent} type="button">انتخاب مجدد</button>
        <button className="h-11 flex-1 rounded-xl border border-rose-300/40 bg-rose-500/20 text-sm font-black text-rose-100" data-selection-control="true" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onCancel(); }} onPointerDown={stopControlEvent} type="button">لغو</button>
      </div>
    </div>
  );
}

export function ReportableSection({ area, children, className = "", dateRangeLabel, filtersSummary, hideReportButton = false, buttonPlacement, onOpenBugReport, projectId, projectName, projectNames, sectionId, sectionTitle }: ReportableSectionProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureError, setCaptureError] = useState(false);
  const [isSelectingArea, setIsSelectingArea] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  useEffect(() => {
    if (!captureError) return;
    const timer = window.setTimeout(() => setCaptureError(false), 2600);
    return () => window.clearTimeout(timer);
  }, [captureError]);
  async function handleSelectedArea(selection: SelectionRect) {
    if (isCapturing) return;
    setIsSelectingArea(false);
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    setIsCapturing(true);
    setCaptureError(false);
    setLoadingText("در حال آماده‌سازی تصویر انتخاب‌شده");
    try {
      const screenshotDataUrl = await captureSelection(selection);
      setLoadingText("در حال آماده‌سازی گزارش باگ");
      window.setTimeout(() => {
        onOpenBugReport({ area, dateRangeLabel, filtersSummary, projectId, projectName, projectNames, screenshotDataUrl, sectionId, sectionTitle });
        setLoadingText("");
      }, 120);
    } catch {
      setCaptureError(true);
      setLoadingText("");
    } finally {
      setIsCapturing(false);
    }
  }
  const isAdmin = area === "admin";
  const inline = buttonPlacement === "inline" || area === "reporting" || isAdmin;
  const buttonClassName = isAdmin ? ADMIN_BUTTON_CLASS : inline ? INLINE_BUTTON_CLASS : FLOATING_BUTTON_CLASS;
  const wrapperClassName = isAdmin ? "fixed right-4 top-20 z-[69] max-w-[calc(100vw-32px)]" : inline ? "relative mb-4 mr-auto w-fit max-w-full" : "contents";
  return (
    <section className={`${inline && !isAdmin ? "" : "relative"} ${className}`.trim()} data-report-area={area} data-report-section-id={sectionId} ref={sectionRef}>
      {!hideReportButton ? <div className={wrapperClassName} data-internal-report-button="true"><button aria-label={`گزارش مشکل ${sectionTitle}`} className={buttonClassName} disabled={isCapturing} onClick={() => { setCaptureError(false); setIsSelectingArea(true); }} title={captureError ? "ثبت تصویر انجام نشد" : "انتخاب ناحیه و گزارش مشکل"} type="button">{isAdmin ? <BugIcon className="h-4 w-4" /> : inline ? <><BugIcon className="h-4 w-4" />{isCapturing ? "در حال آماده‌سازی..." : captureError ? "ثبت تصویر انجام نشد" : "گزارش مشکل"}</> : <BugIcon className="h-4 w-4" />}</button></div> : null}
      {children}
      {isSelectingArea ? <SelectionOverlay isCapturing={isCapturing} onCancel={() => setIsSelectingArea(false)} onSelect={handleSelectedArea} /> : null}
      {loadingText ? <AppLoader title={loadingText} /> : null}
    </section>
  );
}
