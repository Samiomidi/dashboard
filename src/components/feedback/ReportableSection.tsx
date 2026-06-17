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
