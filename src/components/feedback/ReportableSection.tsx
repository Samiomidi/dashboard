import { useEffect, useRef, type ReactNode } from "react";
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

function normalizeCaptureTarget(
  clonedElement: HTMLElement | undefined,
  rectangle: DOMRect,
) {
  if (!clonedElement) return;

  clonedElement.style.boxSizing = "border-box";
  clonedElement.style.margin = "0";
  clonedElement.style.maxWidth = "none";
  clonedElement.style.transform = "none";
  clonedElement.style.transition = "none";
  clonedElement.style.width = `${Math.ceil(rectangle.width)}px`;
  clonedElement.style.minWidth = `${Math.ceil(rectangle.width)}px`;
}

function normalizeUnsupportedColorsForHtml2Canvas(
  documentClone: Document,
  clonedElement?: HTMLElement,
  rectangle?: DOMRect,
) {
  hideCaptureOnlyElements(documentClone);

  if (rectangle) {
    normalizeCaptureTarget(clonedElement, rectangle);
  }

  const elements = Array.from(documentClone.querySelectorAll<HTMLElement>("*"));

  for (const element of elements) {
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

async function captureElementAsDataUrl(targetElement: HTMLElement) {
  await document.fonts?.ready;

  const rectangle = targetElement.getBoundingClientRect();
  const width = Math.ceil(rectangle.width);
  const height = Math.ceil(rectangle.height);
  const scale = Math.min(Math.max(window.devicePixelRatio || 1, 2.5), 3);

  const canvas = await html2canvas(targetElement, {
    backgroundColor: null,
    height,
    logging: false,
    scale,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    useCORS: true,
    width,
    windowHeight: document.documentElement.scrollHeight,
    windowWidth: document.documentElement.scrollWidth,
    onclone: (documentClone, clonedElement) =>
      normalizeUnsupportedColorsForHtml2Canvas(
        documentClone,
        clonedElement as HTMLElement | undefined,
        rectangle,
      ),
  });

  return canvas.toDataURL("image/png");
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
  const shouldShowReportButtons = area !== "admin";
  const isReportingArea = area === "reporting";

  async function openBugReportForElement(
    targetElement: HTMLElement,
    targetSectionId: string,
    targetSectionTitle: string,
  ) {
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

    const className = isReportingArea
      ? REPORTING_SECTION_REPORT_BUTTON_CLASS
      : DASHBOARD_SECTION_REPORT_BUTTON_CLASS;

    return (
      <button
        className={className}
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
    <div className={`relative min-w-0 ${className}`} ref={sectionRef}>
      {renderSectionReportButton()}
      {children}
    </div>
  );
}
