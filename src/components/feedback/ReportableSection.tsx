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

const OKLCH_COLOR_PATTERN = /oklch\(([^)]+)\)/gi;
const COLOR_STYLE_PROPERTIES = [
  "backgroundColor",
  "borderBottomColor",
  "borderColor",
  "borderLeftColor",
  "borderRightColor",
  "borderTopColor",
  "caretColor",
  "color",
  "columnRuleColor",
  "fill",
  "outlineColor",
  "stopColor",
  "stroke",
  "textDecorationColor",
] as const;

function clamp(value: number, min = 0, max = 1) {
  return Math.min(Math.max(value, min), max);
}

function parseOklchChannel(value: string, maxPercentValue = 1) {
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

function oklchToRgb(oklchValue: string) {
  const [colorPart, alphaPart] = oklchValue.split("/").map((part) => part.trim());
  const channels = colorPart.split(/\s+/).filter(Boolean);

  if (channels.length < 3) return oklchValue;

  const lightness = parseOklchChannel(channels[0]);
  const chroma = parseOklchChannel(channels[1]);
  const hueRadians = (parseHue(channels[2]) * Math.PI) / 180;
  const alpha = alphaPart ? parseOklchChannel(alphaPart) : 1;

  if ([lightness, chroma, hueRadians, alpha].some((channel) => Number.isNaN(channel))) {
    return oklchValue;
  }

  const a = chroma * Math.cos(hueRadians);
  const b = chroma * Math.sin(hueRadians);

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

function replaceOklchColors(value: string) {
  return value.replace(OKLCH_COLOR_PATTERN, (_, oklchValue: string) => oklchToRgb(oklchValue));
}

function normalizeUnsupportedColorsForHtml2Canvas(documentClone: Document) {
  const elements = Array.from(documentClone.querySelectorAll<HTMLElement>("*"));

  for (const element of elements) {
    const computedStyle = documentClone.defaultView?.getComputedStyle(element);
    if (!computedStyle) continue;

    for (const property of COLOR_STYLE_PROPERTIES) {
      const value = computedStyle[property];

      if (value.includes("oklch(")) {
        element.style[property] = replaceOklchColors(value);
      }
    }

    if (computedStyle.boxShadow.includes("oklch(")) {
      element.style.boxShadow = replaceOklchColors(computedStyle.boxShadow);
    }

    if (computedStyle.textShadow.includes("oklch(")) {
      element.style.textShadow = replaceOklchColors(computedStyle.textShadow);
    }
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
