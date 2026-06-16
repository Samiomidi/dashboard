export function Card({ children, className = "" }) {
  return (
    <div className={`rounded-lg border border-slate-100 bg-white p-3 shadow-sm transition-colors sm:p-4 dark:border-slate-800 dark:bg-[#101c2d] dark:shadow-black/20 ${className}`}>
      {children}
    </div>
  );
}
