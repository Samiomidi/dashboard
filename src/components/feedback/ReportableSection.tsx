import { useRef, type ReactNode } from "react";
import html2canvas from "html2canvas";
import { BugIcon } from "../icons";

interface ReportableSectionProps {
  area: "dashboard" | "reporting" | "admin";
  children: ReactNode;
  className?: string;
  projectId?: string;
  projectName?: string;
  sectionId: string;
  sectionTitle: string;
  onOpenBugReport: (draft: {
    area: "dashboard" | "reporting" | "admin";
    projectId?: string;
    projectName?: string;
    screenshotDataUrl: string;
    sectionId: string;
    sectionTitle: string;
  }) => void;
}

const OKLAB_COLOR_PATTERN = /oklab\(([^)]+)\)/gi;
const OKLCH_COLOR_PATTERN = /oklch\(([^)]+)\)/gi;
const UNSUPPORTED_COLOR_PATTERN = /okl(?:ab|ch)\(/i;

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

  const rgbChannels = [red, green, blue].map((channel) => Math.round(channel * 255));

  if (alpha < 1) {
    return `rgba(${rgbChannels.join(", ")}, ${clamp(alpha)})`;
  }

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

  const a = chroma * Math.cos(hueRadians);
  const b = chroma * Math.sin(hueRadians);

  return oklabToRgb(lightness, a, b, alpha) ?? oklchValue;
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
  return value
    .replace(OKLCH_COLOR_PATTERN, (_, oklchValue: string) => oklchToRgb(oklchValue))
    .replace(OKLAB_COLOR_PATTERN, (_, oklabValue: string) => oklabColorToRgb(oklabValue));
}

function normalizeElementStyles(element: HTMLElement, computedStyle: CSSStyleDeclaration) {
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
      styleRules.push(`${property}: ${replaceUnsupportedColors(value)} !important;`);
    }
  }

  if (!styleRules.length) return;

  element.classList.add(className);

  const styleElement = element.ownerDocument.createElement("style");
  styleElement.textContent = `.${className}${pseudoElement}{${styleRules.join("")}}`;
  element.ownerDocument.head.appendChild(styleElement);
}

function normalizeUnsupportedColorsForHtml2Canvas(documentClone: Document) {
  const elements = Array.from(documentClone.querySelectorAll<HTMLElement>("*"));

  for (const element of elements) {
    const computedStyle = documentClone.defaultView?.getComputedStyle(element);
    if (!computedStyle) continue;

    normalizeElementStyles(element, computedStyle);

    const beforeStyle = documentClone.defaultView?.getComputedStyle(element, "::before");
    if (beforeStyle) normalizePseudoElementStyles(element, beforeStyle, "::before");

    const afterStyle = documentClone.defaultView?.getComputedStyle(element, "::after");
    if (afterStyle) normalizePseudoElementStyles(element, afterStyle, "::after");
  }
}

export function ReportableSection({
  area,
  children,
  className = "",
  onOpenBugReport,
  projectId,
  projectName,
  sectionId,
  sectionTitle,
}: ReportableSectionProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null);

  async function handleReportClick() {
    if (!sectionRef.current) return;

    const canvas = await html2canvas(sectionRef.current, {
      backgroundColor: null,
      scale: Math.min(window.devicePixelRatio || 1, 2),
      useCORS: true,
      onclone: normalizeUnsupportedColorsForHtml2Canvas,
    });

    onOpenBugReport({
      area,
      projectId,
      projectName,
      screenshotDataUrl: canvas.toDataURL("image/png"),
      sectionId,
      sectionTitle,
    });
  }

  return (
    <div className={`relative min-w-0 ${className}`} ref={sectionRef}>
      <button
        className="absolute left-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-lg shadow-slate-950/10 backdrop-blur transition hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-[#132136]/95 dark:text-slate-400 dark:shadow-black/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
        onClick={handleReportClick}
        title="گزارش باگ"
        type="button"
      >
        <BugIcon className="h-4 w-4" />
      </button>
      {children}
    </div>
  );
}
