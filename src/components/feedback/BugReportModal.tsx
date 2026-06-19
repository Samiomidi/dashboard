import { useEffect, useMemo, useState } from "react";
import { BugIcon, PaperclipIcon, XIcon } from "../icons";
import type { BugReportAttachment } from "../../types/dashboard";
import type { PendingBugReportDraft } from "../../services/bugReportService";
import { filesToAttachments } from "../../services/bugReportService";

interface BugReportModalProps {
  draft: PendingBugReportDraft | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    attachments: BugReportAttachment[];
    message: string;
  }) => Promise<void> | void;
}

export function BugReportModal({
  draft,
  isOpen,
  onClose,
  onSubmit,
}: BugReportModalProps) {
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<BugReportAttachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const title = useMemo(() => {
    if (!draft) return "";
    return `گزارش باگ - ${draft.sectionTitle}`;
  }, [draft]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  async function handleFileChange(fileList: FileList | null) {
    if (!fileList?.length) return;
    try {
      const nextAttachments = await filesToAttachments(Array.from(fileList));
      setAttachments((current) => [...current, ...nextAttachments]);
      setError("");
    } catch {
      setError("فایل ضمیمه خوانده نشد. لطفاً دوباره تلاش کنید.");
    }
  }

  async function handleSubmit() {
    if (!message.trim()) {
      setError("لطفاً توضیح باگ یا پیشنهاد را وارد کنید.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await onSubmit({
        attachments,
        message: message.trim(),
      });
      setMessage("");
      setAttachments([]);
      onClose();
    } catch {
      setError("ثبت گزارش انجام نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isOpen || !draft) return null;

  return (
    <div className="fixed inset-0 z-[260] flex items-end justify-center overflow-y-auto bg-slate-950/45 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-4">
      <button
        aria-label="بستن گزارش باگ"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
        type="button"
      />

      <section className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/30 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/50">
        <button
          aria-label="بستن"
          className="absolute left-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-700 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          onClick={onClose}
          type="button"
        >
          <XIcon className="h-4 w-4" />
        </button>

        <div className="shrink-0 border-b border-slate-100 px-4 py-4 pl-14 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              <BugIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                {title}
              </h2>
              <p className="mt-1 text-sm leading-7 text-slate-500 dark:text-slate-400">
                اسکرین‌شات همین بخش ثبت شده است. لطفاً موضوع را به‌صورت شفاف
                توضیح دهید تا در پنل ادمین بررسی شود.
              </p>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-[#0b1626]">
              <img
                alt={draft.sectionTitle}
                className="max-h-[42vh] w-full rounded-lg object-contain sm:max-h-[55vh]"
                src={draft.screenshotDataUrl}
              />
            </div>

            <div className="grid gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#0b1626]">
                <div className="text-xs font-black text-slate-500 dark:text-slate-400">
                  بخش
                </div>

                <div className="mt-1 text-sm font-black text-slate-900 dark:text-white">
                  {draft.sectionTitle}
                </div>

                {draft.projectName ? (
                  <div className="mt-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    پروژه انتخاب‌شده: {draft.projectName}
                  </div>
                ) : null}

                {draft.dateRangeLabel || draft.projectNames?.length ? (
                  <div className="mt-3 grid gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-[#132136]/70">
                    <div className="text-[11px] font-black text-slate-500 dark:text-slate-400">
                      فیلترهای اعمال شده در زمان ثبت باگ
                    </div>

                    {draft.dateRangeLabel ? (
                      <div className="rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200">
                        بازه تاریخی: {draft.dateRangeLabel}
                      </div>
                    ) : null}

                    {draft.projectNames?.length ? (
                      <div className="rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200">
                        <div className="mb-1 font-black">
                          پروژه‌های مبنای محاسبه داشبورد
                        </div>
                        <div>{draft.projectNames.join("، ")}</div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <label className="grid gap-1 text-right">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  توضیح
                </span>
                <textarea
                  className="min-h-32 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-100 dark:placeholder:text-slate-500"
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="لطفاً توضیح دهید دقیقاً چه موردی نادرست نمایش داده می‌شود، رفتار مورد انتظار چیست و در صورت نیاز، مراحل تکرار مشکل را وارد کنید."
                  value={message}
                />
              </label>

              <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-black text-slate-600 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-[#0b1626] dark:text-slate-300 dark:hover:bg-slate-800">
                <PaperclipIcon className="h-4 w-4" />
                <span>افزودن ضمیمه</span>
                <input
                  className="hidden"
                  multiple
                  onChange={(event) => handleFileChange(event.target.files)}
                  type="file"
                />
              </label>

              {attachments.length ? (
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#132136]">
                  <div className="mb-2 text-xs font-black text-slate-500 dark:text-slate-400">
                    فایل‌های ضمیمه
                  </div>
                  <div className="grid max-h-32 gap-2 overflow-y-auto">
                    {attachments.map((attachment) => (
                      <div
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-800 dark:text-slate-200"
                        key={attachment.id}
                      >
                        <span className="truncate">{attachment.name}</span>
                        <button
                          className="shrink-0 text-rose-500 transition hover:text-rose-600"
                          onClick={() =>
                            setAttachments((current) =>
                              current.filter(
                                (item) => item.id !== attachment.id,
                              ),
                            )
                          }
                          type="button"
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {error ? (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  {error}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 dark:border-slate-800 dark:bg-[#101c2d]/95">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={onClose}
              type="button"
            >
              انصراف
            </button>
            <button
              className="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950"
              disabled={isSubmitting}
              onClick={handleSubmit}
              type="button"
            >
              {isSubmitting ? "در حال ثبت..." : "ثبت گزارش"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
