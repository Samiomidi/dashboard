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

type CaptureDraft = {
  screenshotDataUrl: string;
};

const OKLAB_COLOR_PATTERN = /oklab\(([^)]+)\)/gi;
const OKLCH_COLOR_PATTERN = /oklch\(([^)]+)\)/gi;
const UNSUPPORTED_COLOR_PATTERN = /okl(?:ab|ch)\(/i;
const CARD_REPORT_BUTTON_CLASS =
  "absolute left-3 -top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-lg shadow-slate-950/10 backdrop-blur transition hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-[#132136]/95 dark:text-slate-400 dark:shadow-black/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300";
const DASHBOARD_SECTION_REPORT_BUTTON_CLASS = CARD_REPORT_BUTTON_CLASS;
const REPORTING_SECTION_REPORT_BUTTON_CLASS =
  "flex h-10 w-fit items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-black text-rose-700 shadow-sm shadow-rose-950/5 transition hover:-translate-y-0.5 hover:bg-rose-100 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20";
const INTERNAL_REPORT_BUTTON_ICON = `
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 2l1.88 1.88" />
    <path d="M14.12 3.88L16 2" />
    <path d="9 7.13V6a3 3 0 0 1 6 0v1.13" />
    <path d="M12 20c-3.31 0-6-2.69-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.31-2.69 6-6 6Z" />
    <path d="M4 13H2" />
    <path d="22 13h-2" />
    <path d="M5 19l2-2" />
    <path d="M19 19l-2-2" />
    <path d="M12 7v13" />
  </svg>
`;

function clamp(value: number, min = 0, max = 1) {
  return Math.min(Math.max(value, min), max);
}

function parseOklabChannel(value: string, maxPercentValue = 1) {
  const trimmedValue = value.trim();
  if (trimmedValue.endsWith("%")) return (Number.parseFloat(trimmedValue) / 100) * maxPercentValue;
  return Number.parseFloat(trimmedValue);
}

function parseHue(value: string) {
  const trimmedValue = value.trim();
  const numericValue = Number.parseFloat(trimmedValue);
  if (trimmedValue.endsWith("rad")) return (numericValue * 180) / Math.PI;
  if (trimmedValue.endsWith("turn")) return numericValue * 360;
  if (trimmedValue.endsWith("grad")) return numericValue * 0.9;
  return numericValue;
}

function linearSrgbToSrgb(value: number) {
  const normalizedValue = clamp(value);
  if (normalizedValue <= 0.0031308) return normalizedValue * 12.92;
  return 1.055 * Math.pow(normalizedValue, 1 / 2.4) - 0.055;
}

function oklabToRgb(lightness: number, a: number, b: number, alpha = 1) {
  if ([lightness, a, b, alpha].some((channel) => Number.isNaN(channel))) return null;
  const longCone = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mediumCone = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const shortCone = lightness - 0.0894841775 * a - 1.291485548 * b;
  const red = linearSrgbToSrgb(4.0767416621 * longCone ** 3 - 3.3077115913 * mediumCone ** 3 + 0.2309699292 * shortCone ** 3);
  const green = linearSrgbToSrgb(-1.2684380046 * longCone ** 3 + 2.6097574011 * mediumCone ** 3 - 0.3413193965 * shortCone ** 3);
  const blue = linearSrgbToSrgb(-0.0041960863 * longCone ** 3 - 0.7034186147 * mediumCone ** 3 + 1.707614701 * shortCone ** 3);
  const rgbChannels = [red, green, blue].map((channel) => Math.round(channel * 255));
  if (alpha < 1) return `rgba(${rgbChannels.join(", ")}, ${clamp(alpha)})`;
  return `rgb(${rgbChannels.join(", ")})`;
}

function oklchToRgb(oklchValue: string) {
  const [colorPart, alphaPart] = oklchValue.split("/").map((part) => part.trim());
  const channels = colorPart.split(/\s+/).filter(Boolean);
  if (channels.length < 3) return oklchValue;
  const lightness = parseOklabChannel(channels[0]);
  const chroma = parseOklabChannel(channels[1]);
  const hueRadians = (parseHue(channels[2]) * Math.PI) / 180;
  const alpha = alphaPart ? parseOklabChannel(alphaPart) : 1;
  return oklabToRgb(lightness, chroma * Math.cos(hueRadians), chroma * Math.sin(hueRadians), alpha) ?? oklchValue;
}

function oklabColorToRgb(oklabValue: string) {
  const [colorPart, alphaPart] = oklabValue.split("/").map((part) => part.trim());
  const channels = colorPart.split(/\s+/).filter(Boolean);
  if (channels.length < 3) return oklabValue;
  const lightness = parseOklabChannel(channels[0]);
  const a = parseOklabChannel(channels[1], 0.4);
  const b = parseOklabChannel(channels[2], 0.4);
  const alpha = alphaPart ? parseOklabChannel(alphaPart) : 1;
  return oklabToRgb(lightness, a, b, alpha) ?? oklabValue;
}

function replaceUnsupportedColors(value: string) {
  return value.replace(OKLCH_COLOR_PATTERN, (_, oklchValue: string) => oklchToRgb(oklchValue)).replace(OKLAB_COLOR_PATTERN, (_, oklabValue: string) => oklabColorToRgb(oklabValue));
}

function normalizeElementStyles(element: HTMLElement, computedStyle: CSSStyleDeclaration) {
  for (let index = 0; index < computedStyle.length; index += 1) {
    const property = computedStyle.item(index);
    const value = computedStyle.getPropertyValue(property);
    if (!UNSUPPORTED_COLOR_PATTERN.test(value)) continue;
    element.style.setProperty(property, replaceUnsupportedColors(value), computedStyle.getPropertyPriority(property));
  }
}

function normalizePseudoElementStyles(element: HTMLElement, computedStyle: CSSStyleDeclaration, pseudoElement: "::before" | "::after") {
  const content = computedStyle.getPropertyValue("content");
  if (!content || content === "none") return;
  const className = `html2canvas-capture-${pseudoElement.slice(2)}-${Math.random().toString(36).slice(2)}`;
  const styleRules: string[] = [];
  for (let index = 0; index < computedStyle.length; index += 1) {
    const property = computedStyle.item(index);
    const value = computedStyle.getPropertyValue(property);
    if (UNSUPPORTED_COLOR_PATTERN.test(value)) styleRules.push(`${property}: ${replaceUnsupportedColors(value)} !important;`);
  }
  if (!styleRules.length) return;
  element.classList.add(className);
  const styleElement = element.ownerDocument.createElement("style");
  styleElement.textContent = `.${className}${pseudoElement}{${styleRules.join("")}}`;
  element.ownerDocument.head.appendChild(styleElement);
}

function hideCaptureOnlyElements(documentClone: Document) {
  documentClone.querySelectorAll<HTMLElement>('[data-internal-report-button="true"]').forEach((element) => element.remove());
}

function normalizeCaptureTree(documentClone: Document) {
  hideCaptureOnlyElements(documentClone);
  const elements = Array.from(documentClone.querySelectorAll<HTMLElement>("*"));
  for (const element of elements) {
    element.style.transition = "none";
    element.style.animation = "none";
    const computedStyle = documentClone.defaultView?.getComputedStyle(element);
    if (!computedStyle) continue;
    normalizeElementStyles(element, computedStyle);
    const beforeStyle = documentClone.defaultView?.getComputedStyle(element, "::before");
    if (beforeStyle) normalizePseudoElementStyles(element, beforeStyle, "::before");
    const afterStyle = documentClone.defaultView?.getComputedStyle(element, "::after");
    if (afterStyle) normalizePseudoElementStyles(element, afterStyle, "::after");
  }
}

function copyLiveFormValues(sourceElement: HTMLElement, clonedElement: HTMLElement) {
  const sourceFields = Array.from(sourceElement.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
  const clonedFields = Array.from(clonedElement.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
  sourceFields.forEach((sourceField, index) => {
    const clonedField = clonedFields[index];
    if (!clonedField) return;
    clonedField.value = sourceField.value;
  });
}

function prepareDetachedCaptureElement(targetElement: HTMLElement) {
  const rectangle = targetElement.getBoundingClientRect();
  const width = Math.max(1, Math.ceil(rectangle.width));
  const clonedElement = targetElement.cloneNode(true) as HTMLElement;
  const wrapperElement = document.createElement("div");
  const isDark = Boolean(targetElement.closest(".dark"));
  const captureBackground = isDark ? "#07111f" : "#f8fafc";
  copyLiveFormValues(targetElement, clonedElement);
  wrapperElement.dir = document.documentElement.dir || "rtl";
  wrapperElement.className = isDark ? "dark" : "";
  wrapperElement.style.position = "fixed";
  wrapperElement.style.left = "-10000px";
  wrapperElement.style.top = "0";
  wrapperElement.style.width = `${width}px`;
  wrapperElement.style.height = "auto";
  wrapperElement.style.overflow = "visible";
  wrapperElement.style.pointerEvents = "none";
  wrapperElement.style.zIndex = "-1";
  wrapperElement.style.background = captureBackground;
  clonedElement.style.boxSizing = "border-box";
  clonedElement.style.margin = "0";
  clonedElement.style.maxWidth = "none";
  clonedElement.style.minHeight = "0";
  clonedElement.style.height = "auto";
  clonedElement.style.maxHeight = "none";
  clonedElement.style.transform = "none";
  clonedElement.style.transition = "none";
  clonedElement.style.width = `${width}px`;
  clonedElement.style.backgroundColor = window.getComputedStyle(targetElement).backgroundColor === "rgba(0, 0, 0, 0)" ? captureBackground : window.getComputedStyle(targetElement).backgroundColor;
  clonedElement.querySelectorAll<HTMLElement>('[data-internal-report-button="true"]').forEach((element) => element.remove());
  wrapperElement.appendChild(clonedElement);
  document.body.appendChild(wrapperElement);
  return { captureBackground, clonedElement, width, wrapperElement };
}

async function captureElementAsDataUrl(targetElement: HTMLElement) {
  await document.fonts?.ready;
  const { default: html2canvas } = await import("html2canvas");
  const { captureBackground, clonedElement, width, wrapperElement } = prepareDetachedCaptureElement(targetElement);
  await new Promise((resolve) => window.requestAnimationFrame(resolve));
  const height = Math.max(1, Math.ceil(clonedElement.scrollHeight || clonedElement.getBoundingClientRect().height));
  const scale = Math.min(Math.max(window.devicePixelRatio || 1, 2.5), 3);
  wrapperElement.style.height = `${height}px`;
  try {
    const canvas = await html2canvas(wrapperElement, { backgroundColor: captureBackground, height, logging: false, scale, scrollX: 0, scrollY: 0, useCORS: true, width, windowHeight: height, windowWidth: width, onclone: normalizeCaptureTree });
    return canvas.toDataURL("image/png");
  } finally {
    wrapperElement.remove();
  }
}

async function captureViewportSelectionAsDataUrl(selection: SelectionRect) {
  await document.fonts?.ready;
  const { default: html2canvas } = await import("html2canvas");
  const scale = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
  const backgroundColor = document.documentElement.classList.contains("dark") ? "#07111f" : "#f8fafc";
  const canvas = await html2canvas(document.body, {
    backgroundColor,
    height: Math.max(1, Math.round(selection.height)),
    logging: false,
    onclone: normalizeCaptureTree,
    scale,
    scrollX: 0,
    scrollY: 0,
    useCORS: true,
    width: Math.max(1, Math.round(selection.width)),
    windowHeight: document.documentElement.scrollHeight,
    windowWidth: document.documentElement.scrollWidth,
    x: Math.max(0, selection.x + window.scrollX),
    y: Math.max(0, selection.y + window.scrollY),
  });
  return canvas.toDataURL("image/png");
}

function SelectionOverlay({ isCapturing, onCancel, onSelect }: { isCapturing: boolean; onCancel: () => void; onSelect: (selection: SelectionRect) => void }) {
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [selection, setSelection] = useState<SelectionRect | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  function rectFromPoints(start: { x: number; y: number }, end: { x: number; y: number }) {
    return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
  }

  return (
    <div
      className="fixed inset-0 z-[9999] cursor-crosshair bg-slate-950/45 backdrop-blur-[1px]"
      data-internal-report-button="true"
      onMouseDown={(event) => {
        if (isCapturing) return;
        const point = { x: event.clientX, y: event.clientY };
        setStartPoint(point);
        setSelection({ x: point.x, y: point.y, width: 0, height: 0 });
      }}
      onMouseMove={(event) => {
        if (!startPoint || isCapturing) return;
        setSelection(rectFromPoints(startPoint, { x: event.clientX, y: event.clientY }));
      }}
      onMouseUp={(event) => {
        if (!startPoint || isCapturing) return;
        const nextSelection = rectFromPoints(startPoint, { x: event.clientX, y: event.clientY });
        setStartPoint(null);
        setSelection(nextSelection);
        if (nextSelection.width < 8 || nextSelection.height < 8) return;
        onSelect(nextSelection);
      }}
    >
      <div className="pointer-events-none absolute right-1/2 top-6 translate-x-1/2 rounded-2xl border border-white/20 bg-slate-950/80 px-4 py-3 text-center text-sm font-black text-white shadow-2xl">
        {isCapturing ? "در حال آماده‌سازی تصویر انتخاب‌شده..." : "ناحیه مشکل‌دار را با موس انتخاب کنید؛ برای لغو Esc را بزنید"}
      </div>
      {selection ? (
        <div
          className="absolute border-2 border-amber-300 bg-amber-300/15 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]"
          style={{ height: selection.height, left: selection.x, top: selection.y, width: selection.width }}
        />
      ) : null}
      <button className="absolute left-6 top-6 rounded-xl border border-white/20 bg-white px-4 py-2 text-xs font-black text-slate-800 shadow-xl" onClick={onCancel} type="button">
        لغو انتخاب
      </button>
    </div>
  );
}

export function ReportableSection({ area, children, className = "", dateRangeLabel, filtersSummary, onOpenBugReport, projectId, projectName, projectNames, sectionId, sectionTitle }: ReportableSectionProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureError, setCaptureError] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSelectingArea, setIsSelectingArea] = useState(false);

  useEffect(() => {
    if (!captureError) return;
    const timer = window.setTimeout(() => setCaptureError(false), 2600);
    return () => window.clearTimeout(timer);
  }, [captureError]);

  function openBugReport({ screenshotDataUrl }: CaptureDraft) {
    onOpenBugReport({ area, dateRangeLabel, filtersSummary, projectId, projectName, projectNames, screenshotDataUrl, sectionId, sectionTitle });
  }

  async function captureSectionReport() {
    const targetElement = sectionRef.current;
    if (!targetElement || isCapturing) return;
    setIsCapturing(true);
    setCaptureError(false);
    setIsMenuOpen(false);
    try {
      openBugReport({ screenshotDataUrl: await captureElementAsDataUrl(targetElement) });
    } catch {
      setCaptureError(true);
    } finally {
      setIsCapturing(false);
    }
  }

  async function captureSelectedArea(selection: SelectionRect) {
    if (isCapturing) return;
    setIsCapturing(true);
    setCaptureError(false);
    setIsMenuOpen(false);
    try {
      openBugReport({ screenshotDataUrl: await captureViewportSelectionAsDataUrl(selection) });
      setIsSelectingArea(false);
    } catch {
      setCaptureError(true);
    } finally {
      setIsCapturing(false);
    }
  }

  const isReportingArea = area === "reporting";
  const buttonClassName = isReportingArea ? REPORTING_SECTION_REPORT_BUTTON_CLASS : DASHBOARD_SECTION_REPORT_BUTTON_CLASS;
  const menuClassName = isReportingArea
    ? "absolute right-0 top-12 z-40 grid min-w-56 gap-2 rounded-2xl border border-slate-200 bg-white p-2 text-right shadow-2xl shadow-slate-950/15 dark:border-slate-700 dark:bg-[#132136]"
    : "absolute left-3 top-7 z-40 grid min-w-56 gap-2 rounded-2xl border border-slate-200 bg-white p-2 text-right shadow-2xl shadow-slate-950/15 dark:border-slate-700 dark:bg-[#132136]";

  return (
    <section className={`${isReportingArea ? "" : "relative"} ${className}`.trim()} data-report-area={area} data-report-section-id={sectionId} ref={sectionRef}>
      <div className={isReportingArea ? "relative mb-4 mr-auto w-fit" : "contents"} data-internal-report-button="true">
        <button
          aria-label={`گزارش مشکل ${sectionTitle}`}
          className={buttonClassName}
          disabled={isCapturing}
          onClick={() => setIsMenuOpen((current) => !current)}
          title={captureError ? "ثبت تصویر انجام نشد" : "گزارش مشکل"}
          type="button"
        >
          {isReportingArea ? (
            <>
              <BugIcon className="h-4 w-4" />
              {isCapturing ? "در حال آماده‌سازی گزارش..." : captureError ? "ثبت تصویر انجام نشد" : "گزارش مشکل"}
            </>
          ) : (
            <span dangerouslySetInnerHTML={{ __html: INTERNAL_REPORT_BUTTON_ICON }} />
          )}
        </button>
        {isMenuOpen ? (
          <div className={menuClassName} data-internal-report-button="true">
            <button className="rounded-xl px-3 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800" onClick={captureSectionReport} type="button">
              گزارش همین بخش
            </button>
            <button
              className="rounded-xl px-3 py-2 text-sm font-black text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
              onClick={() => {
                setIsMenuOpen(false);
                setCaptureError(false);
                setIsSelectingArea(true);
              }}
              type="button"
            >
              انتخاب ناحیه و گزارش
            </button>
          </div>
        ) : null}
      </div>
      {children}
      {isSelectingArea ? <SelectionOverlay isCapturing={isCapturing} onCancel={() => setIsSelectingArea(false)} onSelect={captureSelectedArea} /> : null}
    </section>
  );
}
