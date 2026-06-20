import { useEffect, type ComponentProps } from "react";
import { BugReportModal as BaseBugReportModal } from "./BugReportModalRouteAwareV3";

type Props = ComponentProps<typeof BaseBugReportModal>;

const BUG_REPORT_PLACEHOLDER = "مثلاً بنویس: دقیقاً کدام عدد، نمودار، فیلتر یا بخش صفحه مشکل دارد؟ اگر چند اسکرین‌شات گرفتی، توضیح بده در اسکرین‌شات ۱ و ۲ چه تفاوتی باید بررسی شود.";

export function BugReportModal(props: Props) {
  useEffect(() => {
    if (!props.isOpen) return;
    const timer = window.setTimeout(() => {
      document.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((textarea) => {
        if (!textarea.placeholder) textarea.placeholder = BUG_REPORT_PLACEHOLDER;
        textarea.classList.add("bug-report-readable-textarea");
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [props.isOpen]);

  return <BaseBugReportModal {...props} />;
}
