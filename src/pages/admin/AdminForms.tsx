import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Copy, ExternalLink, MoreHorizontal, Plus, RotateCcw, Trash2, Files } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { adminApi } from "@/lib/briefs/api";
import { flowIcon } from "@/lib/briefs/icons";
import type { AdminFlowSummary } from "@/lib/briefs/types";
import { EmptyState, PageHeader, Panel, iconButton, primaryButton, timeAgo } from "./ui";

const briefUrl = (id: string) => `${window.location.origin}/brief/${id}`;

const AdminForms = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "flows"], queryFn: adminApi.flows });
  const [confirm, setConfirm] = useState<{ kind: "delete" | "reset"; flow: AdminFlowSummary } | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "flows"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
  };

  const publish = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) => adminApi.setPublished(id, published),
    onMutate: async ({ id, published }) => {
      queryClient.setQueryData<typeof data>(["admin", "flows"], (old) =>
        old ? { ...old, flows: old.flows.map((f) => (f.id === id ? { ...f, published } : f)) } : old,
      );
    },
    onSuccess: (_, { published }) => toast.success(published ? "Form is live" : "Form hidden from clients"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: refresh,
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.reorderFlows(ids),
    onError: (e: Error) => toast.error(e.message),
    onSettled: refresh,
  });

  const duplicate = useMutation({
    mutationFn: async (id: string) => {
      const { flow } = await adminApi.flow(id);
      const existing = new Set(data?.flows.map((f) => f.id));
      let newId = `${id}-copy`;
      for (let n = 2; existing.has(newId); n++) newId = `${id}-copy-${n}`;
      return adminApi.createFlow({ ...flow, id: newId, title: `${flow.title} (copy)`, published: false });
    },
    onSuccess: ({ flow }) => {
      refresh();
      toast.success("Form duplicated. It's hidden until you publish it.");
      navigate(`/admin/forms/${flow.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const destructive = useMutation({
    mutationFn: async ({ kind, id }: { kind: "delete" | "reset"; id: string }): Promise<unknown> =>
      kind === "delete" ? adminApi.deleteFlow(id) : adminApi.resetFlow(id),
    onSuccess: (_, { kind }) => {
      refresh();
      void queryClient.invalidateQueries({ queryKey: ["admin", "flow"] });
      toast.success(kind === "delete" ? "Form deleted" : "Form restored to its default questions");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const move = (index: number, delta: number) => {
    if (!data) return;
    const ids = data.flows.map((f) => f.id);
    const [item] = ids.splice(index, 1);
    ids.splice(index + delta, 0, item);
    queryClient.setQueryData<typeof data>(["admin", "flows"], {
      ...data,
      flows: ids.map((id) => data.flows.find((f) => f.id === id)!),
    });
    reorder.mutate(ids);
  };

  const copyLink = async (id: string) => {
    await navigator.clipboard.writeText(briefUrl(id));
    toast.success("Link copied. Send it to your client.");
  };

  return (
    <div>
      <PageHeader
        title="Forms"
        description="The briefs clients can fill in. Edit questions, reorder, or hide a form without deleting it."
        actions={
          <Link to="/admin/forms/new" className={primaryButton}>
            <Plus /> New form
          </Link>
        }
      />

      <Panel className="mt-8 overflow-hidden">
        {isLoading && <div className="h-40 animate-pulse bg-white/[0.02]" />}
        {data && data.flows.length === 0 && (
          <EmptyState title="No forms yet" body="Create your first brief to share with clients." />
        )}
        <ul className="divide-y divide-white/[0.06]">
          {data?.flows.map((flow, index) => {
            const Icon = flowIcon(flow.icon);
            return (
              <li key={flow.id} className="flex items-center gap-3 px-4 py-4 md:gap-4 md:px-5">
                <div className="flex flex-col">
                  <button
                    type="button"
                    className={cn(iconButton, "h-6 w-6")}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${flow.title} up`}
                  >
                    <ChevronUp />
                  </button>
                  <button
                    type="button"
                    className={cn(iconButton, "h-6 w-6")}
                    disabled={index === data.flows.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${flow.title} down`}
                  >
                    <ChevronDown />
                  </button>
                </div>
                <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 text-white/70 sm:flex">
                  <Icon className="h-4 w-4" />
                </span>
                <Link to={`/admin/forms/${flow.id}`} className="group min-w-0 flex-1">
                  <p className="truncate font-medium text-white group-hover:text-[#fde3c6]">{flow.title}</p>
                  <p className="mt-0.5 truncate text-xs text-white/40">
                    {flow.category} · {flow.stepCount} steps · {flow.questionCount} questions · {flow.submissions}{" "}
                    {flow.submissions === 1 ? "brief" : "briefs"} · edited {timeAgo(flow.updatedAt)}
                  </p>
                </Link>
                <label className="flex shrink-0 items-center gap-2.5 text-xs text-white/50">
                  <span className="hidden md:inline">{flow.published ? "Live" : "Hidden"}</span>
                  <Switch
                    checked={flow.published}
                    onCheckedChange={(published) => publish.mutate({ id: flow.id, published })}
                    aria-label={`${flow.title} is ${flow.published ? "live" : "hidden"}`}
                    className="data-[state=checked]:bg-[#fde3c6]"
                  />
                </label>
                <button type="button" className={cn(iconButton, "hidden sm:inline-flex")} onClick={() => copyLink(flow.id)} title="Copy client link">
                  <Copy />
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger className={iconButton} aria-label={`More actions for ${flow.title}`}>
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52 border-white/10 bg-[#0d0d0d]">
                    <DropdownMenuItem onSelect={() => navigate(`/admin/forms/${flow.id}`)}>Edit questions</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => copyLink(flow.id)}>
                      <Copy className="mr-2 h-4 w-4" /> Copy client link
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => window.open(`/brief/${flow.id}`, "_blank", "noopener")}>
                      <ExternalLink className="mr-2 h-4 w-4" /> Preview
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => duplicate.mutate(flow.id)}>
                      <Files className="mr-2 h-4 w-4" /> Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {flow.isDefault && (
                      <DropdownMenuItem onSelect={() => setConfirm({ kind: "reset", flow })}>
                        <RotateCcw className="mr-2 h-4 w-4" /> Restore default questions
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onSelect={() => setConfirm({ kind: "delete", flow })}
                      className="text-red-300 focus:text-red-200"
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Delete form
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </Panel>

      <p className="mt-4 text-xs text-white/35">
        Past submissions keep a copy of the questions they were answered with, so editing or deleting a form never changes
        existing briefs.
      </p>

      <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent className="border-white/10 bg-[#0b0b0b]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "delete" ? `Delete “${confirm.flow.title}”?` : `Restore “${confirm?.flow.title}”?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "delete"
                ? "Clients will no longer be able to open this form. Existing submissions are kept. This can't be undone. Hiding the form is the reversible option."
                : "All edits to this form's steps and questions will be replaced with the original version. Whether it's live stays the same."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirm && destructive.mutate({ kind: confirm.kind, id: confirm.flow.id })}
              className={confirm?.kind === "delete" ? "bg-red-500 text-white hover:bg-red-500/90" : undefined}
            >
              {confirm?.kind === "delete" ? "Delete form" : "Restore defaults"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminForms;
