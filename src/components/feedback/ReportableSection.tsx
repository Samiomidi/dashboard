import { useEffect, useRef, useState, type ReactNode } from "react";
import html2canvas from "html2canvas";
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

const OKLAB_COLOR_PATTERN = /oklab\(([^)]+)\)/gi;
const OKLCH_COLOR_PATTERN = /oklch\(([^)]+)\)/gi;
const UNSUPPORTED_COLOR_PATTERN = /okl(?:ab|ch)\(/i;
const CARD_REPORT_BUTTON_CLASS =
  "absolute left-3 -top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-lg shadow-slate-950/10 backdrop-blur transition hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-[#132136]/95 dark:text-slate-400 dark:shadow-black/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300";
const DASHBOARD_SECTION_REPORT_BUTTON_CLASS = CARD_REPORT_BUTTON_CLASS;
const REPORTING_SECTION_REPORT_BUTTON_CLASS =
  "mb-4 mr-auto flex h-10 w-fit items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-black text-rose-700 shadow-sm shadow-rose-950/5 transition hover:-translate-y-0.5 hover:bg-rose-100 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20";
const INTERNAL_REPORT_BUTTON_ICON = `
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 2l1.88 1.88" />
    <path d="M14.12 3.88L16 2" />
    <path d="M9 7.13V6a3 3 0 0 1 6 0v1.13" />
    <path d="M12 20c-3.31 0-6-2.69-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.31-2.69 6-6 6Z" />
    <path d="M4 13H2" />
    <path d="M22 13h-2" />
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

  if (trimmedValue.endsWith("%")) {
    return (Number.parseFloat(trimmedValue) / 100) * maxPercentValue;
  }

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

  if (normalizedValue <= 0.0031308) {
    return normalizedValue * 12.92;
  }

  return 1.055 * Math.pow(normalizedValue, 1 / 2.4) - 0.055;
}

function oklabToRgb(lightness: number, a: number, b: number, alpha = 1) {
  if ([lightness, a, b, alpha].some((channel) => Number.isNaN(channel))) {
    return null;
  }

  const longCone = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mediumCone = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const shortCone = lightness - 0.0894841775 * a - 1.291485548 * b;

  const longConeCubed = longCone ** 3;
  const mediumConeCubed = mediumCone ** 3;
  const shortConeCubed = shortCone ** 3;

  const red = linearSrgbToSrgb(
    4.0767416621 * longConeCubed -
      3.3077115913 * mediumConeCubed +
      0.2309699292 * shortConeCubed,
  );
  const green = linearSrgbToSrgb(
    -1.2684380046 * longConeCubed +
      2.6097574011 * mediumConeCubed -
      0.3413193965 * shortConeCubed,
  );
  const blue = linearSrgbToSrgb(
    -0.0041960863 * longConeCubed -
      0.7034186147 * mediumConeCubed +
      1.707614701 * shortConeCubed,
  );

  const rgbChannels = [red, green, blue].map((channel) =>
    Math.round(channel * 255),
  );

  if (alpha < 1) {
    return `rgba(${rgbChannels.join(", ")}, ${clamp(alpha)})`;
  }

  return `rgb(${rgbChannels.join(", ")})`;
}

function oklchToRgb(oklchValue: string) {
  const [colorPart, alphaPart] = oklchValue
    .split("/")
    .map((part) => part.trim());
  const channels = colorPart.split(/\s+/).filter(Boolean);

  if (channels.length < 3) return oklchValue;

  const lightness = parseOklabChannel(channels[0]);
  const chroma = parseOklabChannel(channels[1]);
  const hueRadians = (parseHue(channels[2]) * Math.PI) / 180;
  const alpha = alphaPart ? parseOklabChannel(alphaPart) : 1;

  const a = chroma * Math.cos(hueRadians);
  const b = chroma * Math.sin(hueRadians);

  return oklabToRgb(lightness, a, b, alpha) ?? oklchValue;
}

function oklabColorToRgb(oklabValue: string) {
  const [colorPart, alphaPart] = oklabValue
    .split("/")
    .map((part) => part.trim());
  const channels = colorPart.split(/\s+/).filter(Boolean);

  if (channels.length < 3) return oklabValue;

  const lightness = parseOklabChannel(channels[0]);
  const a = parseOklabChannel(channels[1], 0.4);
  const b = parseOklabChannel(channels[2], 0.4);
  const alpha = alphaPart ? parseOklabChannel(alphaPart) : 1;

  return oklabToRgb(lightness, a, b, alpha) ?? oklabValue;
}

function replaceUnsupportedColors(value: string) {
  return value
    .replace(OKLCH_COLOR_PATTERN, (_, oklchValue: string) =>
      oklchToRgb(oklchValue),
    )
    .replace(OKLAB_COLOR_PATTERN, (_, oklabValue: string) =>
      oklabColorToRgb(oklabValue),
    );
}

function normalizeElementStyles(
  element: HTMLElement,
  computedStyle: CSSStyleDeclaration,
) {
  for (let index = 0; index < computedStyle.length; index += 1) {
    const property = computedStyle.item(index);
    const value = computedStyle.getPropertyValue(property);

    if (!UNSUPPORTED_COLOR_PATTERN.test(value)) continue;

    element.style.setProperty(
      property,
      replaceUnsupportedColors(value),
      computedStyle.getPropertyPriority(property),
    );
  }
}

function normalizePseudoElementStyles(
  element: HTMLElement,
  computedStyle: CSSStyleDeclaration,
  pseudoElement: "::before" | "::after",
) {
  const content = computedStyle.getPropertyValue("content");

  if (!content || content === "none") return;

  const className = `html2canvas-capture-${pseudoElement.slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
  const styleRules: string[] = [];

  for (let index = 0; index < computedStyle.length; index += 1) {
    const property = computedStyle.item(index);
    const value = computedStyle.getPropertyValue(property);

    if (UNSUPPORTED_COLOR_PATTERN.test(value)) {
      styleRules.push(
        `${property}: ${replaceUnsupportedColors(value)} !important;`,
      );
    }
  }

  if (!styleRules.length) return;

  element.classList.add(className);

  const styleElement = element.ownerDocument.createElement("style");
  styleElement.textContent = `.${className}${pseudoElement}{${styleRules.join("")}}`;
  element.ownerDocument.head.appendChild(styleElement);
}

function hideCaptureOnlyElements(documentClone: Document) {
  documentClone
    .querySelectorAll<HTMLElement>('[data-internal-report-button="true"]')
    .forEach((element) => element.remove());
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

    const beforeStyle = documentClone.defaultView?.getComputedStyle(
      element,
      "::before",
    );
    if (beforeStyle)
      normalizePseudoElementStyles(element, beforeStyle, "::before");

    const afterStyle = documentClone.defaultView?.getComputedStyle(
      element,
      "::after",
    );
    if (afterStyle)
      normalizePseudoElementStyles(element, afterStyle, "::after");
  }
}

function copyLiveFormValues(sourceElement: HTMLElement, clonedElement: HTMLElement) {
  const sourceFields = Array.from(
    sourceElement.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      "input, textarea, select",
    ),
  );
  const clonedFields = Array.from(
    clonedElement.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      "input, textarea, select",
    ),
  );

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
  clonedElement.style.backgroundColor =
    window.getComputedStyle(targetElement).backgroundColor === "rgba(0, 0, 0, 0)"
      ? captureBackground
      : window.getComputedStyle(targetElement).backgroundColor;

  clonedElement
    .querySelectorAll<HTMLElement>('[data-internal-report-button="true"]')
    .forEach((element) => element.remove());

  wrapperElement.appendChild(clonedElement);
  document.body.appendChild(wrapperElement);

  return { captureBackground, clonedElement, width, wrapperElement };
}

async function captureElementAsDataUrl(targetElement: HTMLElement) {
  await document.fonts?.ready;

  const { captureBackground, clonedElement, width, wrapperElement } =
    prepareDetachedCaptureElement(targetElement);

  await new Promise((resolve) => window.requestAnimationFrame(resolve));

  const height = Math.max(
    1,
    Math.ceil(clonedElement.scrollHeight || clonedElement.getBoundingClientRect().height),
  );
  const scale = Math.min(Math.max(window.devicePixelRatio || 1, 2.5), 3);

  wrapperElement.style.height = `${height}px`;

  try {
    const canvas = await html2canvas(wrapperElement, {
      backgroundColor: captureBackground,
      height,
      logging: false,
      scale,
      scrollX: 0,
      scrollY: 0,
      useCORS: true,
      width,
      windowHeight: height,
      windowWidth: width,
      onclone: normalizeCaptureTree,
    });

    return canvas.toDataURL("image/png");
  } finally {
    wrapperElement.remove();
  }
}

function getInternalCardTitle(element: HTMLElement, fallbackTitle: string) {
  const titleElement = element.querySelector("h1, h2, h3, [data-report-title]");
  const title = titleElement?.textContent?.trim();

  return title || fallbackTitle;
}

function isSafeAutoReportCard(element: HTMLElement, rootElement: HTMLElement) {
  if (element === rootElement) return false;
  if (element.closest("label, button, input, select, textarea")) return false;
  if (element.querySelector(':scope > [data-internal-report-button="true"]'))
    return false;
  if (element.dataset.reportButtonInjected === "true") return false;

  const tagName = element.tagName.toLowerCase();
  if (["input", "select", "textarea", "button", "label"].includes(tagName)) {
    return false;
  }

  const rectangle = element.getBoundingClientRect();
  return rectangle.width >= 180 && rectangle.height >= 70;
}

function CaptureLoadingOverlay() {
  return (
    <div className="fixed inset-0 z-[320] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-600/60 bg-[#07111f]/95 p-6 text-center shadow-2xl shadow-black/50">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-cyan-300/70 to-transparent" />
        <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/5 shadow-[0_0_45px_rgba(34,211,238,0.18)]">
          <div className="relative h-24 w-24 animate-[spin_1.4s_linear_infinite] rounded-full border border-cyan-300/30 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 shadow-inner">
            {Array.from({ length: 12 }).map((_, index) => (
              <span
                className="absolute left-1/2 top-1/2 h-2 w-10 origin-left rounded-full bg-gradient-to-r from-cyan-200/90 to-slate-500/20"
                key={index}
                style={{ transform: `rotate(${index * 30}deg) translateX(7px)` }}
              />
            ))}
            <div className="absolute inset-7 rounded-full border border-emerald-300/50 bg-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)]" />
          </div>
        </div>
        <div className="mt-5 text-lg font-black text-white">
          در حال آماده‌سازی اسکرین‌شات
        </div>
        <p className="mt-2 text-sm font-bold leading-7 text-slate-400">
          نمای کارت با کیفیت بالا و ابعاد دقیق خودش ثبت می‌شود.
        </p>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-l from-cyan-300 via-emerald-300 to-cyan-300" />
        </div>
      </div>
    </div>
  );
}

export function ReportableSection({
  area,
  children,
  className = "",
  dateRangeLabel,
  filtersSummary,
  projectNames,
  projectId,
  projectName,
  sectionId,
  sectionTitle,
  onOpenBugReport,
}: ReportableSectionProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const shouldShowReportButtons = area !== "admin";
  const isReportingArea = area === "reporting";
  const isDashboardArea = area === "dashboard";

  async function openBugReportForElement(
    targetElement: HTMLElement,
    targetSectionId: string,
    targetSectionTitle: string,
  ) {
    setIsCapturing(true);

    try {
      const screenshotDataUrl = await captureElementAsDataUrl(targetElement);

      onOpenBugReport({
        area,
        projectId,
        projectName,
        screenshotDataUrl,
        sectionId: targetSectionId,
        sectionTitle: targetSectionTitle,
        dateRangeLabel,
        filtersSummary,
        projectNames,
      });
    } finally {
      setIsCapturing(false);
    }
  }

  useEffect(() => {
    if (!shouldShowReportButtons) return;

    const rootElement = sectionRef.current;
    if (!rootElement) return;

    const cleanupCallbacks: Array<() => void> = [];
    const candidateCards = Array.from(
      rootElement.querySelectorAll<HTMLElement>(
        isReportingArea
          ? '.rounded-lg.border, [data-reportable-card="true"]'
          : '[data-reportable-card="true"]',
      ),
    );

    candidateCards.forEach((cardElement, index) => {
      if (!isSafeAutoReportCard(cardElement, rootElement)) return;

      cardElement.dataset.reportButtonInjected = "true";
      cardElement.classList.add("relative", "mt-4");

      const buttonElement = document.createElement("button");
      buttonElement.className = CARD_REPORT_BUTTON_CLASS;
      buttonElement.dataset.internalReportButton = "true";
      buttonElement.innerHTML = INTERNAL_REPORT_BUTTON_ICON;
      buttonElement.title = "گزارش باگ همین کارت";
      buttonElement.type = "button";

      const cardTitle = getInternalCardTitle(cardElement, sectionTitle);
      const handleClick = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        void openBugReportForElement(
          cardElement,
          `${sectionId}-card-${index + 1}`,
          cardTitle,
        );
      };

      buttonElement.addEventListener("click", handleClick);
      cardElement.prepend(buttonElement);

      cleanupCallbacks.push(() => {
        buttonElement.removeEventListener("click", handleClick);
        buttonElement.remove();
        cardElement.dataset.reportButtonInjected = "false";
      });
    });

    return () => {
      cleanupCallbacks.forEach((cleanup) => cleanup());
    };
  }, [sectionId, sectionTitle, shouldShowReportButtons, isReportingArea]);

  async function handleReportClick() {
    if (!sectionRef.current) return;

    await openBugReportForElement(sectionRef.current, sectionId, sectionTitle);
  }

  function renderSectionReportButton() {
    if (!shouldShowReportButtons) return null;

    const buttonClassName = isReportingArea
      ? REPORTING_SECTION_REPORT_BUTTON_CLASS
      : DASHBOARD_SECTION_REPORT_BUTTON_CLASS;

    return (
      <button
        className={buttonClassName}
        disabled={isCapturing}
        onClick={handleReportClick}
        title="گزارش باگ کل بخش"
        type="button"
      >
        <BugIcon className="h-4 w-4" />
        {isReportingArea ? <span>گزارش باگ این بخش</span> : null}
      </button>
    );
  }

  return (
    <div
      className={`relative min-w-0 ${isDashboardArea ? "h-full" : ""} ${className}`}
      ref={sectionRef}
    >
      <style>{`.dashboard-reportable-content > * { height: 100%; }`}</style>
      {isCapturing ? <CaptureLoadingOverlay /> : null}
      {renderSectionReportButton()}
      <div className={isDashboardArea ? "dashboard-reportable-content h-full" : ""}>
        {children}
      </div>
    </div>
  );
}
