import { Card } from "./Card";

export function ChartCard({ title, children, titleAlign = "center", className = "" }) {
  const alignClass = titleAlign === "left" ? "text-left" : "text-center";

  return (
    <Card className={className}>
      <h2 className={`mb-4 ${alignClass} text-sm font-extrabold text-slate-800 dark:text-slate-100`}>{title}</h2>
      {children}
    </Card>
  );
}
