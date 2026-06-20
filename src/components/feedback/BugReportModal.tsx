import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { BugIcon, PaperclipIcon, XIcon } from "../icons";
import type { BugReportAttachment, BugReportFilterContext, BugReportScreenshot } from "../../types/dashboard";
import type { BugReportScreenshotContext, PendingBugReportDraft } from "../../services/bugReportService";
import { createBugReportScreenshot, filesToAttachments } from "../../services/bugReportService";

interface BugReportModalProps {
  currentScreenshotContext?: BugReportScreenshotContext;
  draft: PendingBugReportDraft | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    attachments: BugReportAttachment[];
    message: string;
    screenshots: BugReportScreenshot[];
  }) => Promise<void> | void;
}

type SelectionRect = { x: number; y: number; width: number; height: number };
type DragMode = "move" | "new" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw" | null;
type ScreenshotContext = BugReportScreenshotContext & Pick<PendingBugReportDraft, "area" | "sectionId" | "sectionTitle">;

const MIN_SIZE = 24;
const AUTO_SCROLL_EDGE = 72;
const AUTO_SCROLL_STEP = 28;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function documentSize() {
  return {
    height: Math.max(1, document.body.scrollHeight, document.documentElement.scrollHeight, window.innerHeight),
    width: Math.max(1, document.body.scrollWidth, document.documentElement.scrollWidth, window.innerWidth),
  };
}

function normalizeRect(rect: SelectionRect): SelectionRect {
  const size = documentSize();
  const width = clamp(rect.width, MIN_SIZE, size.width);
  const height = clamp(rect.height, MIN_SIZE, size.height);
  return {
    height,
    width,
    x: clamp(rect.x, 0, size.width - width),
    y: clamp(rect.y, 0, size.height - height),
  };
}

function rectFromPoints(a: { x: number; y: number }, b: { x: number; y: number }) {
  return normalizeRect({ height: Math.abs(b.y - a.y), width: Math.abs(b.x - a.x), x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) });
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
  if (clientY < AUTO_SCROLL_EDGE) window.scrollBy({ top: -AUTO_SCROLL_STEP, behavior: "auto" });
}

async function captureSelection(selection: SelectionRect) {
  await document.fonts?.ready;
  const { domToCanvas } = await import("modern-screenshot");
  const requestedScale = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
  const fullCanvas = await domToCanvas(document.body, {
    backgroundColor: document.documentElement.classList.contains("dark") ? "#07111f" : "#f8fafc",
    filter: (node: Node) => !(node instanceof HTMLElement && node.dataset.internalReportButton === "true"),
    scale: requestedScale,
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

function CaptureLoader({ title }: { title: string }) {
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
        <p className="mt-2 text-sm font-bold leading-7 text-slate-400">ناحیه انتخاب‌شده در حال اضافه شدن به گزارش باگ است.</p>
      </div>
    </div>
  );
}

function ScreenshotSelectionOverlay({ isCapturing, onCancel, onSelect }: { isCapturing: boolean; onCancel: () => void; onSelect: (selection: SelectionRect) => void }) {
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [scrollTick, setScrollTick] = useState(0);
  const dragRef = useRef<{ mode: DragMode; original: SelectionRect | null; start: { x: number; y: number } } | null>(null);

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

  function getPoint(event: PointerEvent) {
    return { x: event.clientX + window.scrollX, y: event.clientY + window.scrollY };
  }

  function startDrag(event: PointerEvent, mode: DragMode) {
    if (isCapturing) return;
    event.preventDefault();
    event.stopPropagation();
    const point = getPoint(event);
    dragRef.current = { mode, original: selection, start: point };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (!selection || mode === "new") setSelection({ height: MIN_SIZE, width: MIN_SIZE, x: point.x, y: point.y });
  }

  function moveDrag(event: PointerEvent) {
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

  function endDrag(event: PointerEvent) {
    if (!dragRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
  }

  function stopControlEvent(event: PointerEvent | MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  const handleClass = "absolute h-7 w-7 rounded-full border-2 border-white bg-amber-400 shadow-xl shadow-black/40 touch-none";
  const selectionStyle = selection ? { height: selection.height, left: selection.x - window.scrollX, top: selection.y - window.scrollY, width: selection.width } : undefined;
  void scrollTick;

  return (
    <div className={`fixed inset-0 z-[9999] touch-none ${selection ? "bg-transparent" : "bg-slate-950/45 backdrop-blur-[1px]"}`} data-internal-report-button="true" onPointerCancel={endDrag} onPointerDown={(event) => { if ((event.target as HTMLElement).closest('[data-selection-control="true"]')) return; if (event.target !== event.currentTarget) return; startDrag(event, "new"); }} onPointerMove={moveDrag} onPointerUp={endDrag}>
      <div className="pointer-events-none absolute right-1/2 top-6 max-w-[calc(100vw-32px)] translate-x-1/2 rounded-2xl border border-white/20 bg-slate-950/80 px-4 py-3 text-center text-sm font-black text-white shadow-2xl">ناحیه اسکرین‌شات بعدی را انتخاب کنید؛ سپس تأیید کنید</div>
      {selection ? <div className="absolute border-2 border-amber-300 bg-transparent shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] touch-none" data-selection-control="true" onPointerDown={(event) => startDrag(event, "move")} style={selectionStyle}><button aria-label="تغییر اندازه بالا راست" className={`${handleClass} -right-4 -top-4 cursor-nesw-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "ne")} type="button" /><button aria-label="تغییر اندازه بالا چپ" className={`${handleClass} -left-4 -top-4 cursor-nwse-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "nw")} type="button" /><button aria-label="تغییر اندازه پایین راست" className={`${handleClass} -bottom-4 -right-4 cursor-nwse-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "se")} type="button" /><button aria-label="تغییر اندازه پایین چپ" className={`${handleClass} -bottom-4 -left-4 cursor-nesw-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "sw")} type="button" /><button aria-label="بزرگ کردن عرض از راست" className={`${handleClass} -right-4 top-1/2 -translate-y-1/2 cursor-ew-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "e")} type="button" /><button aria-label="بزرگ کردن عرض از چپ" className={`${handleClass} -left-4 top-1/2 -translate-y-1/2 cursor-ew-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "w")} type="button" /><button aria-label="بزرگ کردن ارتفاع از بالا" className={`${handleClass} left-1/2 -top-4 -translate-x-1/2 cursor-ns-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "n")} type="button" /><button aria-label="بزرگ کردن ارتفاع از پایین" className={`${handleClass} -bottom-4 left-1/2 -translate-x-1/2 cursor-ns-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "s")} type="button" /></div> : null}
      <div className="absolute bottom-5 left-1/2 flex w-[calc(100vw-32px)] max-w-md -translate-x-1/2 gap-2 rounded-2xl border border-white/15 bg-slate-950/85 p-2 shadow-2xl" data-selection-control="true" onPointerDown={stopControlEvent} onPointerMove={stopControlEvent} onPointerUp={stopControlEvent}>
        <button className="h-11 flex-1 rounded-xl bg-emerald-500 text-sm font-black text-emerald-950 disabled:cursor-not-allowed disabled:opacity-50" data-selection-control="true" disabled={!selection || isCapturing} onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (selection) onSelect(selection); }} onPointerDown={stopControlEvent} type="button">افزودن به گزارش</button>
        <button className="h-11 flex-1 rounded-xl border border-white/20 bg-white/10 text-sm font-black text-white" data-selection-control="true" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setSelection(null); }} onPointerDown={stopControlEvent} type="button">انتخاب مجدد</button>
        <button className="h-11 flex-1 rounded-xl border border-rose-300/40 bg-rose-500/20 text-sm font-black text-rose-100" data-selection-control="true" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onCancel(); }} onPointerDown={stopControlEvent} type="button">لغو</button>
      </div>
    </div>
  );
}

function normalizeScreenshotNumbers(items: BugReportScreenshot[]) {
  return items.map((item, index) => ({ ...item, number: index + 1 }));
}

function getDraftContext(draft: PendingBugReportDraft): ScreenshotContext {
  return {
    area: draft.area,
    dashboardFilterState: draft.dashboardFilterState,
    dateRangeLabel: draft.dateRangeLabel,
    filtersSummary: draft.filtersSummary,
    projectId: draft.projectId,
    projectName: draft.projectName,
    projectNames: draft.projectNames,
    sectionId: draft.sectionId,
    sectionTitle: draft.sectionTitle,
  };
}

function createScreenshot(dataUrl: string, number: number, context: ScreenshotContext) {
  return {
    ...createBugReportScreenshot(dataUrl, number, context),
    area: context.area,
    sectionId: context.sectionId,
    sectionTitle: context.sectionTitle,
  } satisfies BugReportScreenshot;
}

function getProjectLabel(context?: ScreenshotContext) {
  const projectNames = context?.projectNames?.filter(Boolean) ?? [];
  if (projectNames.length > 1) return projectNames.join("، ");
  return projectNames[0] ?? context?.projectName;
}

function hasFilterSnapshot(context?: ScreenshotContext) {
  return Boolean(context?.dateRangeLabel || getProjectLabel(context) || context?.filtersSummary?.length || context?.sectionTitle);
}

function inferSectionTitle(section: HTMLElement | null, fallback: string) {
  const heading = section?.querySelector<HTMLElement>("h1,h2,h3,[data-card-title]");
  const text = heading?.textContent?.replace(/\s+/g, " ").trim();
  return text || fallback;
}

function buildSelectedScreenshotContext(selection: SelectionRect, draft: PendingBugReportDraft, currentContext?: BugReportScreenshotContext): ScreenshotContext {
  const clientX = clamp(selection.x + selection.width / 2 - window.scrollX, 0, window.innerWidth - 1);
  const clientY = clamp(selection.y + selection.height / 2 - window.scrollY, 0, window.innerHeight - 1);
  const target = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
  const section = target?.closest<HTMLElement>("[data-report-section-id]") ?? null;
  const current = currentContext ?? {};
  return {
    ...getDraftContext(draft),
    ...current,
    area: (section?.dataset.reportArea as PendingBugReportDraft["area"] | undefined) ?? draft.area,
    sectionId: section?.dataset.reportSectionId ?? draft.sectionId,
    sectionTitle: inferSectionTitle(section, draft.sectionTitle),
  };
}

function FilterSummaryList({ filters }: { filters?: BugReportFilterContext[] }) {
  if (!filters?.length) return null;
  return (
    <div className="mt-2 grid gap-1.5">
      {filters.map((filter) => (
        <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200" key={`${filter.label}-${filter.values.join("|")}`}>
          <span className="font-black">{filter.label}: </span>
          <span>{filter.values.join("، ")}</span>
        </div>
      ))}
    </div>
  );
}

function ScreenshotFilterSnapshot({ context, title = "اطلاعات همین اسکرین‌شات" }: { context?: ScreenshotContext; title?: string }) {
  if (!hasFilterSnapshot(context)) {
    return <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-bold text-slate-500 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-400">برای این اسکرین‌شات فیلتر یا بخش خاصی ثبت نشده است.</div>;
  }

  const projectLabel = getProjectLabel(context);
  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/80 p-2 text-[11px] dark:border-slate-700 dark:bg-[#132136]/70">
      <div className="font-black text-slate-500 dark:text-slate-400">{title}</div>
      {context?.sectionTitle ? <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 font-black text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">بخش نرم‌افزار: {context.sectionTitle}</div> : null}
      {context?.dateRangeLabel ? <div className="mt-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-bold text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200">بازه تاریخی: {context.dateRangeLabel}</div> : null}
      {projectLabel ? <div className="mt-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-bold text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200">پروژه‌ها: {projectLabel}</div> : null}
      <FilterSummaryList filters={context?.filtersSummary} />
    </div>
  );
}

function getScreenshotContext(screenshot: BugReportScreenshot, draft: PendingBugReportDraft): ScreenshotContext {
  return {
    ...getDraftContext(draft),
    dashboardFilterState: screenshot.dashboardFilterState ?? draft.dashboardFilterState,
    dateRangeLabel: screenshot.dateRangeLabel ?? draft.dateRangeLabel,
    filtersSummary: screenshot.filtersSummary ?? draft.filtersSummary,
    projectId: screenshot.projectId ?? draft.projectId,
    projectName: screenshot.projectName ?? draft.projectName,
    projectNames: screenshot.projectNames ?? draft.projectNames,
    area: screenshot.area ?? draft.area,
    sectionId: screenshot.sectionId ?? draft.sectionId,
    sectionTitle: screenshot.sectionTitle ?? draft.sectionTitle,
  };
}

function NextScreenshotDock({ currentContext, onCancel, onCapture, onReturn }: { currentContext?: ScreenshotContext; onCancel: () => void; onCapture: () => void; onReturn: () => void }) {
  return (
    <div className="fixed bottom-4 left-1/2 z-[260] w-[calc(100vw-24px)] max-w-lg -translate-x-1/2 rounded-2xl border border-emerald-200 bg-white p-3 shadow-2xl shadow-slate-950/25 dark:border-emerald-400/30 dark:bg-[#101c2d] dark:shadow-black/50" data-internal-report-button="true">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><BugIcon className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-black text-slate-900 dark:text-white">گزارش باگ باز است؛ فیلترها را تغییر دهید</div>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500 dark:text-slate-400">بعد از تنظیم فیلترهای جدید، دکمه زیر را بزنید و ناحیه اسکرین‌شات بعدی را انتخاب کنید. فیلتر و بخش همان لحظه داخل کادر همان اسکرین‌شات ذخیره می‌شود.</p>
          <ScreenshotFilterSnapshot context={currentContext} title="فیلترهای فعلی برای اسکرین‌شات بعدی" />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button className="h-10 rounded-xl bg-emerald-600 px-3 text-xs font-black text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950" onClick={onCapture} type="button">گرفتن اسکرین‌شات با فیلتر فعلی</button>
        <button className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" onClick={onReturn} type="button">بازگشت به گزارش</button>
        <button className="h-10 rounded-xl border border-rose-200 px-3 text-xs font-black text-rose-600 transition hover:bg-rose-50 dark:border-rose-400/30 dark:text-rose-300 dark:hover:bg-rose-500/10" onClick={onCancel} type="button">لغو گزارش</button>
      </div>
    </div>
  );
}

export function BugReportModal({ currentScreenshotContext, draft, isOpen, onClose, onSubmit }: BugReportModalProps) {
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<BugReportAttachment[]>([]);
  const [screenshots, setScreenshots] = useState<BugReportScreenshot[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSelectingScreenshot, setIsSelectingScreenshot] = useState(false);
  const [isCapturingScreenshot, setIsCapturingScreenshot] = useState(false);
  const [isFilterChangeMode, setIsFilterChangeMode] = useState(false);
  const [error, setError] = useState("");

  const title = useMemo(() => {
    if (!draft) return "";
    return `گزارش باگ - ${draft.sectionTitle}`;
  }, [draft]);

  useEffect(() => {
    if (!isOpen || !draft) return;
    setMessage("");
    setAttachments([]);
    setScreenshots([createScreenshot(draft.screenshotDataUrl, 1, getDraftContext(draft))]);
    setError("");
    setIsSelectingScreenshot(false);
    setIsCapturingScreenshot(false);
    setIsFilterChangeMode(false);
  }, [draft, isOpen]);

  useEffect(() => {
    if (!isOpen || isSelectingScreenshot || isCapturingScreenshot || isFilterChangeMode) return;
    function handleKeyDown(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCapturingScreenshot, isFilterChangeMode, isOpen, isSelectingScreenshot, onClose]);

  async function handleFileChange(fileList: FileList | null) {
    if (!fileList?.length) return;
    try {
      const nextAttachments = await filesToAttachments(Array.from(fileList));
      setAttachments((current) => [...current, ...nextAttachments]);
      setError("");
    } catch {
      setError("فایل ضمیمه خوانده نشد. لطفاً دوباره تلاش کنید.");
    }
  }

  async function handleAddScreenshot(selection: SelectionRect) {
    if (!draft) return;
    setIsSelectingScreenshot(false);
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    setIsCapturingScreenshot(true);
    setError("");
    try {
      const context = buildSelectedScreenshotContext(selection, draft, currentScreenshotContext);
      const dataUrl = await captureSelection(selection);
      setScreenshots((current) => normalizeScreenshotNumbers([...current, createScreenshot(dataUrl, current.length + 1, context)]));
      setIsFilterChangeMode(false);
    } catch {
      setError("اسکرین‌شات جدید آماده نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsCapturingScreenshot(false);
    }
  }

  function removeScreenshot(id: string) {
    setScreenshots((current) => normalizeScreenshotNumbers(current.filter((item) => item.id !== id)));
  }

  async function handleSubmit() {
    if (!message.trim()) {
      setError("لطفاً توضیح باگ یا پیشنهاد را وارد کنید.");
      return;
    }
    if (!screenshots.length) {
      setError("حداقل یک اسکرین‌شات باید در گزارش باقی بماند.");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      await onSubmit({ attachments, message: message.trim(), screenshots: normalizeScreenshotNumbers(screenshots) });
      setMessage("");
      setAttachments([]);
      setScreenshots([]);
      onClose();
    } catch {
      setError("ثبت گزارش انجام نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isOpen || !draft) return null;
  if (isSelectingScreenshot) return <ScreenshotSelectionOverlay isCapturing={isCapturingScreenshot} onCancel={() => { setIsSelectingScreenshot(false); setIsFilterChangeMode(true); }} onSelect={handleAddScreenshot} />;
  if (isCapturingScreenshot) return <CaptureLoader title="در حال افزودن اسکرین‌شات" />;
  if (isFilterChangeMode) return <NextScreenshotDock currentContext={{ ...getDraftContext(draft), ...currentScreenshotContext }} onCancel={onClose} onCapture={() => setIsSelectingScreenshot(true)} onReturn={() => setIsFilterChangeMode(false)} />;

  return (
    <div className="fixed inset-0 z-[260] flex items-end justify-center overflow-y-auto bg-slate-950/45 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-4">
      <button aria-label="بستن گزارش باگ" className="fixed inset-0 cursor-default" onClick={onClose} type="button" />
      <section className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/30 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/50">
        <button aria-label="بستن" className="absolute left-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-700 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200" onClick={onClose} type="button"><XIcon className="h-4 w-4" /></button>
        <div className="shrink-0 border-b border-slate-100 px-4 py-4 pl-14 dark:border-slate-800"><div className="flex items-start gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><BugIcon className="h-5 w-5" /></div><div className="min-w-0"><h2 className="text-base font-black text-slate-900 dark:text-white">{title}</h2><p className="mt-1 text-sm leading-7 text-slate-500 dark:text-slate-400">هر اسکرین‌شات، فیلترها و بخش نرم‌افزار خودش را داخل کادر همان تصویر نگه می‌دارد. فقط متن توضیح گزارش مشترک است.</p></div></div></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <div className="grid gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div className="text-xs font-black text-slate-500 dark:text-slate-400">اسکرین‌شات‌های گزارش</div><div className="flex flex-col gap-2 sm:flex-row"><button className="h-9 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20" onClick={() => setIsFilterChangeMode(true)} type="button">تغییر فیلتر و گرفتن اسکرین‌شات بعدی</button><button className="h-9 rounded-xl bg-emerald-600 px-3 text-xs font-black text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950" onClick={() => setIsSelectingScreenshot(true)} type="button">افزودن اسکرین‌شات از همین حالت</button></div></div>
              <div className="grid gap-3 sm:grid-cols-2">
                {screenshots.map((screenshot) => {
                  const context = getScreenshotContext(screenshot, draft);
                  return <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626]" key={screenshot.id}><div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700"><span className="text-xs font-black text-slate-700 dark:text-slate-200">اسکرین‌شات {screenshot.number}</span>{screenshot.number > 1 ? <button className="text-xs font-black text-rose-500" onClick={() => removeScreenshot(screenshot.id)} type="button">حذف</button> : null}</div><img alt={`اسکرین‌شات ${screenshot.number}`} className="max-h-64 w-full object-contain" src={screenshot.dataUrl} /><div className="p-2"><ScreenshotFilterSnapshot context={context} /></div></div>;
                })}
              </div>
            </div>
            <div className="grid gap-3 content-start">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-300">اطلاعات بخش و فیلتر دیگر به‌صورت کلی در این ستون تکرار نمی‌شود؛ برای مقایسه دقیق، زیر هر اسکرین‌شات همان اطلاعات همان لحظه نمایش داده شده است.</div>
              <label className="grid gap-1 text-right"><span className="text-xs font-bold text-slate-500 dark:text-slate-400">توضیح مشترک گزارش</span><textarea className="min-h-40 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-500" onChange={(event) => setMessage(event.target.value)} placeholder="مثلاً: در اسکرین‌شات ۱ با فیلتر پروژه A مقدار درست نیست؛ در اسکرین‌شات ۲ بعد از تغییر فیلتر به پروژه B رفتار نمودار را مقایسه کنید." value={message} /></label>
              <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-black text-slate-600 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800"><PaperclipIcon className="h-4 w-4" /><span>افزودن ضمیمه</span><input className="hidden" multiple onChange={(event) => handleFileChange(event.target.files)} type="file" /></label>
              {attachments.length ? <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]"><div className="mb-2 text-xs font-black text-slate-500 dark:text-slate-400">فایل‌های ضمیمه</div><div className="grid max-h-32 gap-2 overflow-y-auto">{attachments.map((attachment) => <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-800 dark:text-slate-200" key={attachment.id}><span className="truncate">{attachment.name}</span><button className="shrink-0 text-rose-500 transition hover:text-rose-600" onClick={() => setAttachments((current) => current.filter((item) => item.id !== attachment.id))} type="button">حذف</button></div>)}</div></div> : null}
              {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</div> : null}
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-slate-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 dark:border-slate-800 dark:bg-[#101c2d]/95"><div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" onClick={onClose} type="button">انصراف</button><button className="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950" disabled={isSubmitting} onClick={handleSubmit} type="button">{isSubmitting ? "در حال ثبت..." : "ثبت گزارش"}</button></div></div>
      </section>
    </div>
  );
}
