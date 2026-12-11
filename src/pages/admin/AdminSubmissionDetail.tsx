import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  ExternalLink,
  FileText,
  ListChecks,
  LoaderCircle,
  Mail,
  Phone,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { adminApi } from "@/lib/briefs/api";
import { briefToPlainText, formatAnswer, visibleFieldIds } from "@/lib/briefs/logic";
import type { SubmissionDetail, SubmissionStatus, SubmissionSync } from "@/lib/briefs/types";
import { Panel, STATUS_META, STATUS_ORDER, SYNC_META, formatDate, ghostButton, primaryButton, textareaClass } from "./ui";

const formatDuration = (seconds: number | null) => {
  if (!seconds) return "—";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

const AdminSubmissionDetail = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "submission", id],
    queryFn: () => adminApi.submission(id),
    // While the brief is on its way to Flow, keep the card current.
    refetchInterval: (query) => (query.state.data?.submission.sync.status === "pending" ? 10_000 : false),
  });
  const submission = data?.submission;
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (submission) setNotes(submission.internalNotes);
  }, [submission]);

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "submissions"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
  };

  const update = useMutation({
    mutationFn: (patch: { status?: SubmissionStatus; internalNotes?: string }) => adminApi.updateSubmission(id, patch),
    onSuccess: (result, patch) => {
      queryClient.setQueryData(["admin", "submission", id], result);
      refreshLists();
      toast.success(patch.status ? `Marked as ${STATUS_META[patch.status].label.toLowerCase()}` : "Notes saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: () => adminApi.deleteSubmission(id),
    onSuccess: () => {
      refreshLists();
      toast.success("Brief deleted");
      navigate("/admin/submissions");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resend = useMutation({
    mutationFn: () => adminApi.resendToFlowApp(id),
    onSuccess: ({ sync }) => {
      queryClient.setQueryData<{ submission: SubmissionDetail }>(["admin", "submission", id], (old) =>
        old ? { submission: { ...old.submission, sync } } : old,
      );
      refreshLists();
      toast.success(submission?.sync.status === "pending" ? "Retrying now" : "Queued for Flow");
      // The server sends it right away; pick up the result shortly after.
      window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: ["admin", "submission", id] }), 2500);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="h-5 w-5 animate-spin text-white/40" />
      </div>
    );
  }
  if (error || !submission) {
    return (
      <div className="py-20 text-center">
        <p className="text-white/60">{(error as Error)?.message ?? "Brief not found"}</p>
        <Link to="/admin/submissions" className={cn(ghostButton, "mt-6")}>
          Back to submissions
        </Link>
      </div>
    );
  }

  const { flow, answers, client } = submission;
  const visible = visibleFieldIds(flow, answers);
  const replySubject = encodeURIComponent(`Your ${flow.title} brief (${submission.reference})`);
  const notesDirty = notes !== submission.internalNotes;

  const copyBrief = async () => {
    const text = `${flow.title} brief · ${submission.reference}\n\n${briefToPlainText(flow, client, answers, submission.notes)}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div>
      <Link to="/admin/submissions" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Submissions
      </Link>

      <div className="mt-6 flex flex-col gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-white/45">
            {flow.title} · <span className="font-mono text-xs">{submission.reference}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight md:text-4xl">{client.name}</h1>
          <p className="mt-2 text-sm text-white/50">
            Received {formatDate(submission.createdAt)} · completed in {formatDuration(submission.durationSeconds)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`mailto:${client.email}?subject=${replySubject}`} className={primaryButton}>
            <Mail /> Reply
          </a>
          <button type="button" onClick={copyBrief} className={ghostButton}>
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy as text"}
          </button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button type="button" className={cn(ghostButton, "hover:border-red-400/50 hover:text-red-300")}>
                <Trash2 /> Delete
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent className="border-white/10 bg-[#0b0b0b]">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this brief?</AlertDialogTitle>
                <AlertDialogDescription>
                  {client.name}'s {flow.title} brief will be permanently removed. This can't be undone. To keep it out of the
                  way instead, set its status to Archived.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => remove.mutate()} className="bg-red-500 text-white hover:bg-red-500/90">
                  Delete permanently
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          {flow.steps.map((step) => {
            const rows = step.fields
              .filter((field) => field.type !== "info" && visible.has(field.id))
              .map((field) => ({ field, value: formatAnswer(field, answers) }))
              .filter((row) => row.value);
            if (!rows.length) return null;
            return (
              <Panel key={step.id} className="p-6">
                <h2 className="text-sm font-semibold text-[#fde3c6]">{step.title}</h2>
                <dl className="mt-3 divide-y divide-white/[0.06]">
                  {rows.map(({ field, value }) => (
                    <div key={field.id} className="py-3.5">
                      <dt className="text-[13px] leading-relaxed text-white/45">{field.label}</dt>
                      <dd className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-white">
                        <Linkified text={value} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            );
          })}
          {submission.notes && (
            <Panel className="p-6">
              <h2 className="text-sm font-semibold text-[#fde3c6]">Anything else</h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-white">
                <Linkified text={submission.notes} />
              </p>
            </Panel>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-8 lg:self-start">
          <Panel className="p-5">
            <h2 className="text-xs font-medium text-white/40">Status</h2>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {STATUS_ORDER.map((status) => (
                <button
                  key={status}
                  type="button"
                  disabled={update.isPending}
                  onClick={() => status !== submission.status && update.mutate({ status })}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition",
                    submission.status === status
                      ? "border-white/25 bg-white/[0.07] text-white"
                      : "border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white",
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_META[status].dot)} />
                  {STATUS_META[status].label}
                </button>
              ))}
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="text-xs font-medium text-white/40">Client</h2>
            <p className="mt-3 font-medium text-white">{client.name}</p>
            <ul className="mt-3 flex flex-col gap-2.5 text-sm">
              <li className="flex items-center gap-2.5 text-white/70">
                <Mail className="h-4 w-4 shrink-0 text-white/35" />
                <a href={`mailto:${client.email}`} className="truncate hover:text-white">
                  {client.email}
                </a>
              </li>
              {client.phone && (
                <li className="flex items-center gap-2.5 text-white/70">
                  <Phone className="h-4 w-4 shrink-0 text-white/35" />
                  <a href={`tel:${client.phone}`} className="hover:text-white">
                    {client.phone}
                  </a>
                </li>
              )}
              {client.company && (
                <li className="flex items-center gap-2.5 text-white/70">
                  <Building2 className="h-4 w-4 shrink-0 text-white/35" /> {client.company}
                </li>
              )}
            </ul>
          </Panel>

          <FlowSyncCard sync={submission.sync} sending={resend.isPending} onSend={() => resend.mutate()} />

          <Panel className="p-5">
            <label htmlFor="internal-notes" className="text-xs font-medium text-white/40">
              Internal notes
            </label>
            <textarea
              id="internal-notes"
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Only your team sees these."
              className={cn(textareaClass, "mt-3 resize-y")}
            />
            <button
              type="button"
              disabled={!notesDirty || update.isPending}
              onClick={() => update.mutate({ internalNotes: notes })}
              className={cn(primaryButton, "mt-3 h-9 w-full")}
            >
              Save notes
            </button>
          </Panel>

          <p className="px-1 text-xs leading-relaxed text-white/30">
            Last updated {formatDate(submission.updatedAt)}
            {submission.userAgent && (
              <>
                <br />
                <span className="break-words">{submission.userAgent}</span>
              </>
            )}
          </p>
        </aside>
      </div>
    </div>
  );
};

/** Delivery of this brief to the Flow app (the internal app): state, links and a resend button. */
const FlowSyncCard = ({ sync, sending, onSend }: { sync: SubmissionSync; sending: boolean; onSend: () => void }) => {
  const meta = SYNC_META[sync.status] ?? SYNC_META[""];
  const linkButton = cn(ghostButton, "h-9 w-full justify-start");
  return (
    <Panel className="p-5">
      <h2 className="text-xs font-medium text-white/40">Flow</h2>
      <p className={cn("mt-3 flex items-center gap-2 text-sm font-medium", meta.text)}>
        <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot, sync.status === "pending" && "animate-pulse")} />
        {meta.label}
      </p>

      {sync.status === "sent" && (
        <>
          {sync.syncedAt && <p className="mt-1 text-xs text-white/40">{formatDate(sync.syncedAt)}</p>}
          <div className="mt-3 flex flex-col gap-2">
            {sync.docUrl && (
              <a href={sync.docUrl} target="_blank" rel="noopener noreferrer" className={linkButton}>
                <FileText /> Open brief doc <ExternalLink className="ml-auto opacity-50" />
              </a>
            )}
            {sync.taskUrl && (
              <a href={sync.taskUrl} target="_blank" rel="noopener noreferrer" className={linkButton}>
                <ListChecks /> Open task <ExternalLink className="ml-auto opacity-50" />
              </a>
            )}
          </div>
        </>
      )}

      {sync.status === "pending" && (
        <p className="mt-1 text-xs leading-relaxed text-white/45">
          {sync.attempts > 0
            ? `Attempt ${sync.attempts}${sync.nextAt ? `, next try at ${formatDate(sync.nextAt)}` : ""}`
            : "Sending now"}
          {sync.error && <span className="mt-1 block break-words text-white/35">Last error: {sync.error}</span>}
        </p>
      )}

      {/* A push already failed and is waiting for its next automatic try: let the admin retry now. */}
      {sync.status === "pending" && sync.attempts > 0 && (
        <button type="button" disabled={sending} onClick={onSend} className={cn(ghostButton, "mt-3 h-9 w-full")}>
          <RefreshCw /> Retry now
        </button>
      )}

      {sync.status === "failed" && (
        <>
          {sync.error && <p className="mt-1 break-words text-xs leading-relaxed text-white/55">{sync.error}</p>}
          <button type="button" disabled={sending} onClick={onSend} className={cn(primaryButton, "mt-3 h-9 w-full")}>
            <RefreshCw /> Resend to Flow
          </button>
        </>
      )}

      {sync.status === "" && (
        <button type="button" disabled={sending} onClick={onSend} className={cn(ghostButton, "mt-3 h-9 w-full")}>
          <Send /> Send to Flow
        </button>
      )}
    </Panel>
  );
};

/** Renders URLs in client answers as clickable links (opened safely in a new tab). */
const Linkified = ({ text }: { text: string }) => {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all text-[#fde3c6] underline decoration-[#fde3c6]/30 underline-offset-2 hover:decoration-[#fde3c6]"
          >
            {part}
          </a>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
};

export default AdminSubmissionDetail;
