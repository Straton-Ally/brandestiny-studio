import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { SubmissionStatus, SubmissionSync, SubmissionSyncStatus } from "@/lib/briefs/types";

export const STATUS_META: Record<SubmissionStatus, { label: string; dot: string }> = {
  new: { label: "New", dot: "bg-[#fde3c6]" },
  in_review: { label: "In review", dot: "bg-sky-400" },
  in_progress: { label: "In progress", dot: "bg-violet-400" },
  done: { label: "Done", dot: "bg-emerald-400" },
  archived: { label: "Archived", dot: "bg-white/30" },
};

export const STATUS_ORDER: SubmissionStatus[] = ["new", "in_review", "in_progress", "done", "archived"];

export const StatusBadge = ({ status, className }: { status: SubmissionStatus; className?: string }) => {
  const meta = STATUS_META[status] ?? STATUS_META.new;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-white/80",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
};

/** Delivery state of a brief to the Flow app (the internal app). */
export const SYNC_META: Record<SubmissionSyncStatus, { label: string; dot: string; text: string }> = {
  "": { label: "Not sent", dot: "bg-white/25", text: "text-white/55" },
  pending: { label: "Sending to Flow…", dot: "bg-amber-400", text: "text-amber-300" },
  sent: { label: "Synced to Flow", dot: "bg-emerald-400", text: "text-emerald-300" },
  failed: { label: "Not delivered", dot: "bg-red-400", text: "text-red-300" },
};

export const SyncDot = ({ sync }: { sync: SubmissionSync }) => {
  const meta = SYNC_META[sync.status] ?? SYNC_META[""];
  const detail = sync.status === "failed" && sync.error ? `${meta.label}: ${sync.error}` : meta.label;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex h-5 w-5 items-center justify-center" aria-label={detail}>
          <span className={cn("h-2 w-2 rounded-full", meta.dot, sync.status === "pending" && "animate-pulse")} />
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{detail}</TooltipContent>
    </Tooltip>
  );
};

export const PageHeader = ({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) => (
  <div className="flex flex-col gap-4 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
    <div>
      <h1 className="font-display text-3xl font-medium tracking-tight text-white md:text-4xl">{title}</h1>
      {description && <p className="mt-2 text-[15px] text-white/50">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Panel = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cn("rounded-2xl border border-white/10 bg-white/[0.02]", className)}>{children}</section>
);

export const primaryButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#fde3c6] px-5 text-sm font-semibold text-black transition hover:brightness-105 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";
export const ghostButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/15 px-4 text-sm font-medium text-white/80 transition hover:border-white/35 hover:text-white disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4";
export const iconButton =
  "inline-flex h-8 w-8 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4";
export const fieldClass =
  "h-10 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-[#fde3c6]/60 focus:bg-white/[0.05]";
export const textareaClass =
  "w-full rounded-xl border border-white/12 bg-white/[0.03] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-white/30 outline-none transition focus:border-[#fde3c6]/60 focus:bg-white/[0.05]";
export const selectClass = `${fieldClass} appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23ffffff80' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_0.9rem_center] bg-no-repeat pr-9 [&>option]:bg-[#111]`;

export const formatDate = (iso: string, withTime = true) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });

export const timeAgo = (iso: string) => {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso, false);
};

export const EmptyState = ({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) => (
  <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
    <p className="text-base font-medium text-white">{title}</p>
    {body && <p className="mt-2 max-w-sm text-sm text-white/45">{body}</p>}
    {action && <div className="mt-6">{action}</div>}
  </div>
);
