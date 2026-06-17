import type { ReactNode } from "react";
import { InfoIcon, XIcon } from "../icons";

interface ConfirmModalProps {
  cancelLabel?: string;
  confirmLabel: string;
  description?: ReactNode;
  isDanger?: boolean;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm?: () => void;
  title: string;
}

export function ConfirmModal({
  cancelLabel = "انصراف",
  confirmLabel,
  description,
  isDanger = false,
  isOpen,
  onCancel,
  onConfirm,
  title,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[400] flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25 dark:border-slate-700 dark:bg-[#0b1626] dark:shadow-black/50">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger
                  ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                  : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
            >
              <InfoIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {title}
              </h3>
            </div>
          </div>
          <button
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={onCancel}
            type="button"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        {description ? (
          <div className="px-4 py-4 text-sm leading-7 text-slate-600 sm:px-5 dark:text-slate-300">
            {description}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-4 py-4 sm:flex-row sm:justify-end sm:px-5 dark:border-slate-800">
          <button
            className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            onClick={onCancel}
            type="button"
          >
            {cancelLabel}
          </button>
          {onConfirm ? (
            <button
              className={`h-11 rounded-xl px-4 text-sm font-black transition ${
                isDanger
                  ? "bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:text-rose-950 dark:hover:bg-rose-400"
                  : "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
              }`}
              onClick={onConfirm}
              type="button"
            >
              {confirmLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
