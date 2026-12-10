import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { adminApi } from "@/lib/briefs/api";
import type { SubmissionStatus } from "@/lib/briefs/types";
import {
  EmptyState,
  PageHeader,
  Panel,
  STATUS_META,
  STATUS_ORDER,
  StatusBadge,
  SyncDot,
  fieldClass,
  formatDate,
  ghostButton,
  iconButton,
  selectClass,
} from "./ui";

const AdminSubmissions = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const flow = params.get("flow") ?? "";
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page")) || 1;
  const [search, setSearch] = useState(q);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!("page" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== q) update({ q: search });
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const flows = useQuery({ queryKey: ["admin", "flows"], queryFn: adminApi.flows });
  const list = useQuery({
    queryKey: ["admin", "submissions", { flow, status, q, page }],
    queryFn: () => adminApi.submissions({ flow, status, q, page }),
    placeholderData: keepPreviousData,
  });

  const counts = list.data?.counts ?? {};
  const activeTotal = STATUS_ORDER.filter((s) => s !== "archived").reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const tabs: { value: string; label: string; count?: number }[] = [
    { value: "", label: "All active", count: activeTotal },
    ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_META[s].label, count: counts[s] ?? 0 })),
  ];
  const totalPages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  return (
    <div>
      <PageHeader
        title="Submissions"
        description="Every brief your clients have sent, newest first."
        actions={
          <a href={adminApi.exportUrl({ flow, status, q })} className={ghostButton} download>
            <Download /> Export CSV
          </a>
        }
      />

      <div className="mt-8 flex gap-1 overflow-x-auto pb-1" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.value || "all"}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            onClick={() => update({ status: tab.value })}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm transition",
              status === tab.value ? "bg-white/[0.08] text-white" : "text-white/50 hover:text-white",
            )}
          >
            {tab.label}
            <span className="tabular-nums text-xs text-white/40">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, company or reference"
            className={cn(fieldClass, "pl-10")}
            aria-label="Search submissions"
          />
        </div>
        <select
          value={flow}
          onChange={(e) => update({ flow: e.target.value })}
          className={cn(selectClass, "sm:w-64")}
          aria-label="Filter by form"
        >
          <option value="">All forms</option>
          {flows.data?.flows.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
      </div>

      <Panel className={cn("mt-6 overflow-hidden transition-opacity", list.isFetching && "opacity-70")}>
        {list.data && list.data.items.length === 0 ? (
          <EmptyState
            title={q || flow || status ? "No briefs match these filters" : "No briefs yet"}
            body={q || flow || status ? "Try clearing the search or picking another status." : "Share a brief link with a client to get started."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-white/40">
                  <th className="px-6 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Form</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Received</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Flow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {(list.data?.items ?? []).map((item) => (
                  <tr
                    key={item.id}
                    tabIndex={0}
                    onClick={() => navigate(`/admin/submissions/${item.id}`)}
                    onKeyDown={(e) => e.key === "Enter" && navigate(`/admin/submissions/${item.id}`)}
                    className="cursor-pointer transition hover:bg-white/[0.03] focus:bg-white/[0.04] focus:outline-none"
                  >
                    <td className="px-6 py-4">
                      <p className={cn("font-medium", item.status === "new" ? "text-white" : "text-white/85")}>
                        {item.client.name}
                        {item.client.company && <span className="font-normal text-white/40"> · {item.client.company}</span>}
                      </p>
                      <p className="mt-0.5 text-xs text-white/40">{item.client.email}</p>
                    </td>
                    <td className="px-4 py-4 text-white/70">{item.flowTitle}</td>
                    <td className="px-4 py-4 font-mono text-xs text-white/50">{item.reference}</td>
                    <td className="px-4 py-4 text-white/55">{formatDate(item.createdAt)}</td>
                    <td className="px-4 py-4">
                      <StatusBadge status={item.status as SubmissionStatus} />
                    </td>
                    <td className="px-6 py-4">
                      <SyncDot sync={item.sync} />
                    </td>
                  </tr>
                ))}
                {list.isLoading &&
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-6 py-5">
                        <div className="h-4 w-1/2 animate-pulse rounded bg-white/5" />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && list.data.total > list.data.pageSize && (
          <div className="flex items-center justify-between border-t border-white/[0.08] px-6 py-3 text-sm text-white/50">
            <span>
              Page {page} of {totalPages} · {list.data.total} briefs
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                className={iconButton}
                disabled={page <= 1}
                onClick={() => update({ page: String(page - 1) })}
                aria-label="Previous page"
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                className={iconButton}
                disabled={page >= totalPages}
                onClick={() => update({ page: String(page + 1) })}
                aria-label="Next page"
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default AdminSubmissions;
