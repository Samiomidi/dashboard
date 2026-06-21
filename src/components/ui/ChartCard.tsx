import type { ReactNode } from "react";
import { Card } from "./Card";
import { FormulaTooltip } from "./FormulaTooltip";

interface ChartCardProps {
  title: string;
  children: ReactNode;
  titleAlign?: "center" | "left";
  className?: string;
  formula?: string;
  tooltipSource?: string;
  tooltipTitle?: string;
}

export function ChartCard({
  title,
  children,
  titleAlign = "center",
  className = "",
  formula,
  tooltipSource,
  tooltipTitle,
}: ChartCardProps) {
  const alignClass = titleAlign === "left" ? "justify-start text-left" : "justify-center text-center";

  return (
    <Card className={className}>
      <h2 className={`mb-4 flex items-center gap-2 ${alignClass} text-sm font-extrabold text-slate-800 dark:text-slate-100`}>
        <span>{title}</span>
        {formula ? <FormulaTooltip formula={formula} source={tooltipSource ?? ""} title={tooltipTitle ?? title} tone="emerald" /> : null}
      </h2>
      {children}
    </Card>
  );
}
