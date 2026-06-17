export function CardHeader({ title, icon, color = "text-slate-800", bg = "bg-slate-100" }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 pl-12">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${bg} ${color} dark:bg-slate-800/80`}>{icon}</div>
      <h2 className={`min-w-0 flex-1 text-right text-sm font-black leading-6 ${color} dark:text-slate-100`}>{title}</h2>
    </div>
  );
}
