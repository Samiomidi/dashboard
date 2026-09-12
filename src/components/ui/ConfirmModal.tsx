import { useEffect, type ReactNode } from "react";
import { InfoIcon, XIcon } from "../icons";
import { closeModalAnimated } from "../../utils/modalAnimation";

interface ConfirmModalProps {
  cancelLabel?: string;
  confirmLabel: string;
  description?: ReactNode;
  dangerTone?: "default" | "soft";
  isDanger?: boolean;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm?: () => void;
  onSecondary?: () => void;
  secondaryLabel?: string;
  title: string;
  textareaLabel?: string;
  textareaPlaceholder?: string;
  textareaValue?: string;
  onTextareaChange?: (value: string) => void;
}

export function ConfirmModal({
  cancelLabel = "انصراف",
  confirmLabel,
  description,
  dangerTone = "default",
  isDanger = false,
  isOpen,
  onCancel,
  onConfirm,
  onSecondary,
  secondaryLabel,
  title,
  textareaLabel,
  textareaPlaceholder,
  textareaValue = "",
  onTextareaChange,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCancel();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div aria-modal="true" className="app-alert-modal fixed inset-0 z-[400] flex items-end justify-center overflow-y-auto bg-slate-950/60 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-6" role="dialog">

      <div className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25 dark:border-slate-700 dark:bg-[#0b1626] dark:shadow-black/50">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger
                  ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                  : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
            >
              <InfoIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {title}
              </h3>
            </div>
          </div>
          <button
            aria-label="بستن"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={(event) => closeModalAnimated(event.currentTarget, onCancel)}
            type="button"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        {description ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm leading-7 text-slate-600 sm:px-5 dark:text-slate-300">
            {description}
          </div>
        ) : null}

        {textareaLabel ? (
          <label className="grid gap-2 px-4 pb-4 text-right sm:px-5">
            <span className="text-xs font-black text-slate-600 dark:text-slate-300">{textareaLabel}</span>
            <textarea
              className="min-h-28 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold leading-7 text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100"
              onChange={(event) => onTextareaChange?.(event.target.value)}
              placeholder={textareaPlaceholder}
              value={textareaValue}
            />
          </label>
        ) : null}

        <div className="shrink-0 border-t border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              onClick={(event) => closeModalAnimated(event.currentTarget, onCancel)}
              type="button"
            >
              {cancelLabel}
            </button>
            {onConfirm ? (
              <button
                className={`h-11 rounded-xl px-4 text-sm font-black transition ${
                  isDanger
                    ? "bg-rose-500 text-white hover:bg-rose-600 dark:bg-rose-500 dark:text-white dark:hover:bg-rose-400"
                    : "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
                }`}
                onClick={(event) => closeModalAnimated(event.currentTarget, onConfirm)}
                type="button"
              >
                {confirmLabel}
              </button>
            ) : null}
            {onSecondary && secondaryLabel ? (
              <button className="h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-black text-amber-800 transition hover:bg-amber-100 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-400 dark:hover:text-amber-950" onClick={(event) => closeModalAnimated(event.currentTarget, onSecondary)} type="button">
                {secondaryLabel}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
