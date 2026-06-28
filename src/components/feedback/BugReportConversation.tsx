import type { BugReportItem } from "../../types/dashboard";

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  } catch {
    return value;
  }
}

export function BugReportConversation({ currentUserId, onReply, reply, report, setReply }: {
  currentUserId: string;
  onReply: (message: string) => void;
  reply: string;
  report: BugReportItem;
  setReply: (value: string) => void;
}) {
  const messages = report.messages?.length ? report.messages : [{
    createdAt: report.createdAt,
    id: `${report.id}-initial`,
    message: report.message,
    senderUserId: report.senderUserId ?? "",
    senderUserName: report.senderUserName ?? "کاربر",
  }];
  return <div className="grid gap-3"><div className="grid gap-2">{messages.map((item) => <div className={`max-w-[85%] rounded-xl p-3 text-sm font-bold ${item.senderUserId === currentUserId ? "mr-auto bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100" : "ml-auto bg-slate-100 text-slate-800 dark:bg-[#0b1626] dark:text-slate-200"}`} key={item.id}><div className="mb-1 text-[11px] opacity-70">{item.senderUserName} · {formatDate(item.createdAt)}</div><div className="whitespace-pre-wrap">{item.message}</div></div>)}</div>{report.status !== "resolved" ? <div className="grid gap-2"><textarea className="min-h-24 rounded-lg border border-slate-200 bg-white p-3 text-sm font-bold dark:border-slate-700 dark:bg-[#0b1626] dark:text-white" onChange={(event) => setReply(event.target.value)} placeholder="پاسخ خود را بنویسید" value={reply} /><button className="h-10 w-fit rounded-lg bg-emerald-600 px-4 text-xs font-black text-white disabled:opacity-50" disabled={!reply.trim()} onClick={() => onReply(reply.trim())} type="button">ارسال پاسخ</button></div> : null}</div>;
}
