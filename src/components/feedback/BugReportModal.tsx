import { useEffect, useRef, useState } from "react";
import { BugIcon, PaperclipIcon, XIcon } from "../icons";
import type { AccessUser, BugReportAttachment, BugReportFilterContext, BugReportScreenshot } from "../../types/dashboard";
import type { BugReportScreenshotContext, PendingBugReportDraft } from "../../services/bugReportService";
import { createBugReportScreenshot, filesToAttachments, routeContextFromLocation } from "../../services/bugReportService";
import { closeModalAnimated } from "../../utils/modalAnimation";

type Area = PendingBugReportDraft["area"];
type Rect = { x: number; y: number; width: number; height: number };
type DragMode = "move" | "new" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw" | null;
type ShotContext = BugReportScreenshotContext & Pick<PendingBugReportDraft, "area" | "sectionId" | "sectionTitle">;

type BugReportModalProps = {
  currentUser: AccessUser | null;
  currentScreenshotContext?: BugReportScreenshotContext;
  draft: PendingBugReportDraft | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: { attachments: BugReportAttachment[]; message: string; recipientId: string; screenshots: BugReportScreenshot[] }) => Promise<void> | void;
  users: AccessUser[];
};

const BUG_REPORT_PLACEHOLDER = "مثلاً بنویس: دقیقاً کدام عدد، نمودار، فیلتر یا بخش صفحه مشکل دارد؟ اگر چند اسکرین‌شات گرفتی، توضیح بده در اسکرین‌شات ۱ و ۲ چه تفاوتی باید بررسی شود.";
const MIN_SIZE = 24;
const AUTO_SCROLL_EDGE = 72;
const AUTO_SCROLL_STEP = 28;

function currentArea(): Area | undefined {
  if (window.location.pathname.startsWith("/reporting")) return "reporting";
  if (window.location.pathname.startsWith("/admin")) return "admin";
  if (window.location.pathname.startsWith("/dashboard")) return "dashboard";
  return undefined;
}

function defaultTitle(sectionId: string) {
  if (sectionId.includes("financial")) return "اطلاعات مالی پروژه";
  if (sectionId.includes("progress")) return "اطلاعات پیشرفتی پروژه";
  return "اطلاعات کلی پروژه";
}

function activeReportingSection() {
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-report-area="reporting"][data-report-section-id]'));
  const visible = sections.find((section) => {
    const rect = section.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
  const sectionId = visible?.dataset.reportSectionId ?? "reporting-general";
  const heading = visible?.querySelector<HTMLElement>("h1,h2,h3,[data-card-title]");
  const sectionTitle = heading?.textContent?.replace(/\s+/g, " ").trim() || defaultTitle(sectionId);
  return { sectionId, sectionTitle };
}

function activeReportingProject() {
  const projectButton = Array.from(document.getElementsByTagName("button")).find((button) => {
    const text = button.textContent?.replace(/\s+/g, " ").trim() ?? "";
    return text.includes(" - ") && !text.includes("خروجی") && !text.includes("ورودی") && !text.includes("بازگشت");
  });
  const text = projectButton?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const splitAt = text.lastIndexOf(" - ");
  const projectName = splitAt > 0 ? text.slice(0, splitAt).trim() : undefined;
  const projectId = splitAt > 0 ? text.slice(splitAt + 3).trim() : undefined;
  const label = [projectName, projectId].filter(Boolean).join(" - ");
  return {
    filtersSummary: label ? ([{ label: "پروژه انتخاب‌شده در گزارش‌دهی", values: [label] }] as BugReportFilterContext[]) : undefined,
    projectId,
    projectName,
    projectNames: projectName ? [projectName] : undefined,
  };
}

function draftContext(draft: PendingBugReportDraft): ShotContext {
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

function routedContext(draft: PendingBugReportDraft, current?: BugReportScreenshotContext): ShotContext {
  const area = currentArea();
  if (area === "reporting") {
    return {
      ...draftContext(draft),
      ...current,
      ...activeReportingProject(),
      ...activeReportingSection(),
      area: "reporting",
      dashboardFilterState: undefined,
      dateRangeLabel: undefined,
    };
  }
  if (area === "admin") return { ...draftContext(draft), ...current, ...routeContextFromLocation(), area: "admin" };
  if (area === "dashboard") return { ...draftContext(draft), ...current, area: "dashboard", sectionId: "dashboard-page", sectionTitle: "داشبورد مدیریتی" };
  return { ...draftContext(draft), ...current };
}

function selectedSection(rect: Rect) {
  const x = Math.max(0, Math.min(window.innerWidth - 1, rect.x + rect.width / 2 - window.scrollX));
  const y = Math.max(0, Math.min(window.innerHeight - 1, rect.y + rect.height / 2 - window.scrollY));
  const section = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-report-section-id]");
  if (!section) return {};
  const sectionId = section.dataset.reportSectionId;
  const heading = section.querySelector<HTMLElement>("h1,h2,h3,[data-card-title]");
  return {
    area: section.dataset.reportArea as Area | undefined,
    sectionId,
    sectionTitle: heading?.textContent?.replace(/\s+/g, " ").trim() || (sectionId ? defaultTitle(sectionId) : undefined),
  };
}

function contextForShot(rect: Rect, draft: PendingBugReportDraft, current?: BugReportScreenshotContext): ShotContext {
  const routed = routedContext(draft, current);
  if (routed.area === "reporting") {
    return {
      ...routed,
      ...selectedSection(rect),
      ...activeReportingProject(),
      ...activeReportingSection(),
      area: "reporting",
      dashboardFilterState: undefined,
      dateRangeLabel: undefined,
    };
  }
  return { ...routed, ...selectedSection(rect) };
}

function clamp(value: number, min: number, max: number) { return Math.min(Math.max(value, min), max); }
function pageSize() { return { height: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight, window.innerHeight), width: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth, window.innerWidth) }; }
function normalizeRect(rect: Rect): Rect { const size = pageSize(); const width = clamp(rect.width, MIN_SIZE, size.width); const height = clamp(rect.height, MIN_SIZE, size.height); return { x: clamp(rect.x, 0, size.width - width), y: clamp(rect.y, 0, size.height - height), width, height }; }
function rectFromPoints(a: { x: number; y: number }, b: { x: number; y: number }) { return normalizeRect({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) }); }
function updateRectByDrag(rect: Rect, mode: DragMode, deltaX: number, deltaY: number) { if (!mode) return rect; const next = { ...rect }; if (mode === "move") { next.x += deltaX; next.y += deltaY; } if (mode.includes("e")) next.width += deltaX; if (mode.includes("s")) next.height += deltaY; if (mode.includes("w")) { next.x += deltaX; next.width -= deltaX; } if (mode.includes("n")) { next.y += deltaY; next.height -= deltaY; } return normalizeRect(next); }
function autoScrollIfNeeded(clientY: number) { if (clientY > window.innerHeight - AUTO_SCROLL_EDGE) { window.scrollBy({ top: AUTO_SCROLL_STEP, behavior: "auto" }); return; } if (clientY < AUTO_SCROLL_EDGE) window.scrollBy({ top: -AUTO_SCROLL_STEP, behavior: "auto" }); }
function hideScreenshotControls() { const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-internal-report-button="true"], [data-selection-control="true"]')); const previous = elements.map((element) => ({ element, opacity: element.style.opacity, pointerEvents: element.style.pointerEvents, visibility: element.style.visibility })); elements.forEach((element) => { element.style.opacity = "0"; element.style.pointerEvents = "none"; element.style.visibility = "hidden"; }); return () => previous.forEach(({ element, opacity, pointerEvents, visibility }) => { element.style.opacity = opacity; element.style.pointerEvents = pointerEvents; element.style.visibility = visibility; }); }

async function capture(rect: Rect) {
  await document.fonts?.ready;
  const restoreControls = hideScreenshotControls();
  try {
    await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
    const { domToCanvas } = await import("modern-screenshot");
    const full = await domToCanvas(document.body, { backgroundColor: document.documentElement.classList.contains("dark") ? "#07111f" : "#f8fafc", filter: (node: Node) => !(node instanceof HTMLElement && (node.dataset.internalReportButton === "true" || node.dataset.selectionControl === "true")), scale: Math.min(Math.max(window.devicePixelRatio || 1, 2), 3) });
    const size = pageSize();
    const sx = full.width / size.width;
    const sy = full.height / size.height;
    const x = clamp(Math.round(rect.x * sx), 0, full.width - 1);
    const y = clamp(Math.round(rect.y * sy), 0, full.height - 1);
    const width = clamp(Math.round(rect.width * sx), 1, full.width - x);
    const height = clamp(Math.round(rect.height * sy), 1, full.height - y);
    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;
    const context = output.getContext("2d");
    if (!context) throw new Error("Canvas context is not available");
    context.drawImage(full, x, y, width, height, 0, 0, width, height);
    return output.toDataURL("image/png");
  } finally {
    restoreControls();
  }
}

function createShot(dataUrl: string, number: number, context: ShotContext): BugReportScreenshot {
  const shot = createBugReportScreenshot(dataUrl, number, context);
  if (context.area === "reporting") {
    return {
      ...shot,
      ...activeReportingProject(),
      ...activeReportingSection(),
      area: "reporting",
      dashboardFilterState: undefined,
      dateRangeLabel: undefined,
    };
  }
  return { ...shot, area: shot.area ?? context.area, sectionId: shot.sectionId ?? context.sectionId, sectionTitle: shot.sectionTitle ?? context.sectionTitle };
}

function normalize(items: BugReportScreenshot[]) { return items.map((item, index) => ({ ...item, number: index + 1 })); }
function projectLabel(item?: Partial<ShotContext | BugReportScreenshot>) { return item?.projectNames?.length ? item.projectNames.join("، ") : item?.projectName; }
function visibleFilters(item?: Partial<ShotContext | BugReportScreenshot>) {
  const project = projectLabel(item);
  return (item?.filtersSummary ?? []).filter((filter) => {
    if (filter.label.includes("مدیر پروژه")) return false;
    if (project && filter.label.includes("پروژه")) return false;
    return true;
  });
}

function Snapshot({ item }: { item?: Partial<ShotContext | BugReportScreenshot> }) {
  return <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-200">
    {item?.routeLabel ? <div className="text-emerald-700 dark:text-emerald-300">مسیر: {item.routeLabel}</div> : null}
    {item?.routePath ? <div className="mt-1 text-left text-slate-500 dark:text-slate-400" dir="ltr">{item.routePath}</div> : null}
    {projectLabel(item) ? <div className="mt-1">پروژه‌های فیلترشده: {projectLabel(item)}</div> : null}
    {item?.dateRangeLabel ? <div className="mt-1">بازه تاریخی: {item.dateRangeLabel}</div> : null}
    {visibleFilters(item).map((filter) => <div className="mt-1" key={`${filter.label}-${filter.values.join("|")}`}>{filter.label}: {filter.values.join("، ")}</div>)}
  </div>;
}

function SelectOverlay({ onCancel, onSelect }: { onCancel: () => void; onSelect: (rect: Rect) => void }) {
  const [selection, setSelection] = useState<Rect | null>(null);
  const [scrollTick, setScrollTick] = useState(0);
  const dragRef = useRef<{ mode: DragMode; start: { x: number; y: number }; original: Rect | null } | null>(null);
  useEffect(() => { const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onCancel(); }; const handleScroll = () => setScrollTick((value) => value + 1); window.addEventListener("keydown", handleKeyDown); window.addEventListener("scroll", handleScroll, { passive: true }); return () => { window.removeEventListener("keydown", handleKeyDown); window.removeEventListener("scroll", handleScroll); }; }, [onCancel]);
  function point(event: React.PointerEvent) { return { x: event.clientX + window.scrollX, y: event.clientY + window.scrollY }; }
  function startDrag(event: React.PointerEvent, mode: DragMode) { event.preventDefault(); event.stopPropagation(); const p = point(event); dragRef.current = { mode, start: p, original: selection }; event.currentTarget.setPointerCapture?.(event.pointerId); if (!selection || mode === "new") setSelection({ x: p.x, y: p.y, width: MIN_SIZE, height: MIN_SIZE }); }
  function moveDrag(event: React.PointerEvent) { const drag = dragRef.current; if (!drag) return; event.preventDefault(); autoScrollIfNeeded(event.clientY); const p = point(event); const dx = p.x - drag.start.x; const dy = p.y - drag.start.y; if (!drag.original || drag.mode === "new") { setSelection(rectFromPoints(drag.start, p)); return; } setSelection(updateRectByDrag(drag.original, drag.mode, dx, dy)); }
  function endDrag(event: React.PointerEvent) { if (!dragRef.current) return; event.preventDefault(); event.stopPropagation(); dragRef.current = null; }
  function stop(event: React.PointerEvent | React.MouseEvent) { event.preventDefault(); event.stopPropagation(); }
  const handle = "absolute h-7 w-7 rounded-full border-2 border-white bg-amber-400 shadow-xl shadow-black/40 touch-none";
  const selectionStyle = selection ? { height: selection.height, left: selection.x - window.scrollX, top: selection.y - window.scrollY, width: selection.width } : undefined;
  void scrollTick;
  return <div className={`fixed inset-0 z-[9999] touch-none ${selection ? "bg-transparent" : "bg-slate-950/45 backdrop-blur-[1px]"}`} data-internal-report-button="true" onPointerDown={(event) => { if ((event.target as HTMLElement).closest('[data-selection-control="true"]')) return; if (event.target !== event.currentTarget) return; startDrag(event, "new"); }} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
    <div className="pointer-events-none absolute right-1/2 top-6 max-w-[calc(100vw-32px)] translate-x-1/2 rounded-2xl border border-white/20 bg-slate-950/80 px-4 py-3 text-center text-sm font-black text-white shadow-2xl">ناحیه مشکل‌دار را انتخاب کنید؛ سپس اندازه را تنظیم و تأیید کنید</div>
    {selection ? <div className="absolute border-2 border-amber-300 bg-transparent shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] touch-none" data-selection-control="true" style={selectionStyle} onPointerDown={(event) => startDrag(event, "move")}><button aria-label="تغییر اندازه بالا راست" className={`${handle} -right-4 -top-4 cursor-nesw-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "ne")} type="button" /><button aria-label="تغییر اندازه بالا چپ" className={`${handle} -left-4 -top-4 cursor-nwse-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "nw")} type="button" /><button aria-label="تغییر اندازه پایین راست" className={`${handle} -bottom-4 -right-4 cursor-nwse-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "se")} type="button" /><button aria-label="تغییر اندازه پایین چپ" className={`${handle} -bottom-4 -left-4 cursor-nesw-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "sw")} type="button" /><button aria-label="بزرگ کردن عرض از راست" className={`${handle} -right-4 top-1/2 -translate-y-1/2 cursor-ew-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "e")} type="button" /><button aria-label="بزرگ کردن عرض از چپ" className={`${handle} -left-4 top-1/2 -translate-y-1/2 cursor-ew-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "w")} type="button" /><button aria-label="بزرگ کردن ارتفاع از بالا" className={`${handle} left-1/2 -top-4 -translate-x-1/2 cursor-ns-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "n")} type="button" /><button aria-label="بزرگ کردن ارتفاع از پایین" className={`${handle} -bottom-4 left-1/2 -translate-x-1/2 cursor-ns-resize`} data-selection-control="true" onPointerDown={(event) => startDrag(event, "s")} type="button" /></div> : null}
    <div className="absolute bottom-5 left-1/2 flex w-[calc(100vw-32px)] max-w-md -translate-x-1/2 gap-2 rounded-2xl border border-white/15 bg-slate-950/85 p-2 shadow-2xl" data-selection-control="true" onPointerDown={stop} onPointerMove={stop} onPointerUp={stop}><button className="h-11 flex-1 rounded-xl bg-emerald-500 text-sm font-black text-emerald-950 disabled:cursor-not-allowed disabled:opacity-50" data-selection-control="true" disabled={!selection} onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (selection) onSelect(selection); }} onPointerDown={stop} type="button">تأیید اسکرین‌شات</button><button className="h-11 flex-1 rounded-xl border border-white/20 bg-white/10 text-sm font-black text-white" data-selection-control="true" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setSelection(null); }} onPointerDown={stop} type="button">انتخاب مجدد</button><button className="h-11 flex-1 rounded-xl border border-rose-300/40 bg-rose-500/20 text-sm font-black text-rose-100" data-selection-control="true" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onCancel(); }} onPointerDown={stop} type="button">لغو</button></div>
  </div>;
}

function Dock({ onCapture }: { onCapture: () => void }) { return <button className="fixed bottom-4 left-1/2 z-[260] h-12 -translate-x-1/2 rounded-2xl bg-emerald-600 px-6 text-sm font-black text-white shadow-2xl shadow-emerald-950/30 transition hover:-translate-y-0.5 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950" data-internal-report-button="true" onClick={onCapture} type="button">گرفتن اسکرین‌شات</button>; }

export function BugReportModal({ currentScreenshotContext, currentUser, draft, isOpen, onClose, onSubmit, users }: BugReportModalProps) {
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<BugReportAttachment[]>([]);
  const [shots, setShots] = useState<BugReportScreenshot[]>([]);
  const [view, setView] = useState<"form" | "route" | "select">("form");
  const [error, setError] = useState("");
  const [recipientId, setRecipientId] = useState("");

  useEffect(() => { if (!isOpen || !draft) return; setMessage(""); setAttachments([]); setShots([createShot(draft.screenshotDataUrl, 1, draftContext(draft))]); setView("form"); setError(""); setRecipientId(""); }, [draft, isOpen]);

  async function add(rect: Rect) { if (!draft) return; try { const context = contextForShot(rect, draft, currentScreenshotContext); const dataUrl = await capture(rect); setShots((items) => normalize([...items, createShot(dataUrl, items.length + 1, context)])); setView("form"); } catch { setError("اسکرین‌شات آماده نشد."); setView("route"); } }
  async function attach(files: FileList | null) { if (!files?.length) return; const nextAttachments = await filesToAttachments(Array.from(files)); setAttachments((items) => [...items, ...nextAttachments]); }
  async function submit() { if (!recipientId) { setError("لطفاً گیرنده را انتخاب کنید."); return; } if (!message.trim()) { setError("لطفاً توضیح گزارش را وارد کنید."); return; } await onSubmit({ attachments, message: message.trim(), recipientId, screenshots: normalize(shots) }); onClose(); }

  if (!isOpen || !draft) return null;
  if (view === "select") return <SelectOverlay onCancel={() => setView("route")} onSelect={add} />;
  if (view === "route") return <Dock onCapture={() => setView("select")} />;
  const recipients = users.filter((user) => user.status === "active" && user.id !== currentUser?.id);
  return <div aria-modal="true" className="fixed inset-0 z-[260] flex items-end justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:items-center" role="dialog"><section className="relative flex max-h-[calc(100dvh-24px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#101c2d]"><button className="absolute left-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-[#132136]" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button"><XIcon className="h-4 w-4" /></button><div className="border-b border-slate-100 px-4 py-4 pl-14 dark:border-slate-800"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><BugIcon className="h-5 w-5" /></div><div><h2 className="text-base font-black text-slate-900 dark:text-white">گزارش باگ - {draft.sectionTitle}</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">هر اسکرین‌شات با route، بخش و فیلتر همان لحظه ذخیره می‌شود.</p></div></div></div><div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]"><div><div className="mb-3 flex flex-col gap-2 sm:flex-row sm:justify-between"><span className="text-xs font-black text-slate-500">اسکرین‌شات‌ها</span><div className="flex gap-2"><button className="h-9 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700" onClick={() => setView("route")} type="button">تغییر صفحه/فیلتر و اسکرین‌شات بعدی</button><button className="h-9 rounded-xl bg-emerald-600 px-3 text-xs font-black text-white" onClick={() => setView("select")} type="button">اسکرین‌شات از همین صفحه</button></div></div><div className="grid gap-3 sm:grid-cols-2">{shots.map((shot) => <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-[#0b1626]" key={shot.id}><div className="flex justify-between border-b border-slate-200 px-3 py-2 text-xs font-black dark:border-slate-700"><span>اسکرین‌شات {shot.number}</span>{shot.number > 1 ? <button className="text-rose-500" onClick={() => setShots((items) => normalize(items.filter((item) => item.id !== shot.id)))} type="button">حذف</button> : null}</div><img className="max-h-64 w-full object-contain" src={shot.dataUrl} /><div className="p-2"><Snapshot item={shot} /></div></div>)}</div></div><div className="grid content-start gap-3"><label className="grid gap-1"><span className="text-xs font-bold text-slate-500">ارسال به</span><select className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold dark:border-slate-700 dark:bg-[#132136] dark:text-white" value={recipientId} onChange={(event) => setRecipientId(event.target.value)}><option value="">انتخاب کنید</option><option value="admin">مدیر سامانه</option>{recipients.map((user) => <option key={user.id} value={user.id}>{`${user.firstName} ${user.lastName}`.trim() || user.username}</option>)}</select></label><label className="grid gap-1"><span className="text-xs font-bold text-slate-500">توضیح مشترک گزارش</span><textarea className="min-h-40 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-400" placeholder={BUG_REPORT_PLACEHOLDER} value={message} onChange={(event) => setMessage(event.target.value)} /></label><label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm font-black"><PaperclipIcon className="h-4 w-4" />افزودن ضمیمه<input className="hidden" multiple onChange={(event) => attach(event.target.files)} type="file" /></label>{attachments.map((file) => <div className="text-xs font-bold" key={file.id}>{file.name}</div>)}{error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{error}</div> : null}</div></div></div><div className="border-t border-slate-100 p-3 dark:border-slate-800"><div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="h-11 rounded-xl border px-4 text-sm font-black" onClick={(event) => closeModalAnimated(event.currentTarget, onClose)} type="button">انصراف</button><button className="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white" onClick={submit} type="button">ثبت گزارش</button></div></div></section></div>;
}
