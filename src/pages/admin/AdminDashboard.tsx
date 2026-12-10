import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { adminApi } from "@/lib/briefs/api";
import { EmptyState, PageHeader, Panel, StatusBadge, timeAgo } from "./ui";

const AdminDashboard = () => {
  const { data, isLoading } = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });

  const tiles = [
    { label: "New briefs", value: data?.new, hint: "Waiting for review", to: "/admin/submissions?status=new" },
    { label: "In progress", value: data?.inProgress, hint: "In review or underway", to: "/admin/submissions" },
    { label: "Last 7 days", value: data?.lastWeek, hint: "Briefs received", to: "/admin/submissions" },
    {
      label: "Live forms",
      value: data ? `${data.liveForms}/${data.totalForms}` : undefined,
      hint: "Visible to clients",
      to: "/admin/forms",
    },
  ];

  const maxCount = Math.max(1, ...(data?.byFlow.map((row) => row.count) ?? [1]));

  return (
    <div>
      <PageHeader title="Dashboard" description="An overview of client briefs across every service." />

      {data && data.syncFailed > 0 && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-400/25 bg-red-400/[0.06] px-5 py-4 text-sm text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {data.syncFailed === 1 ? "1 brief was" : `${data.syncFailed} briefs were`} not delivered to Flow. Open the brief
            and use <span className="font-medium">Resend to Flow</span> once the problem is fixed.
          </p>
        </div>
      )}

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Link
            key={tile.label}
            to={tile.to}
            className="group rounded-2xl border border-white/10 bg-white/[0.02] p-5 transition hover:border-white/20 hover:bg-white/[0.04]"
          >
            <p className="text-sm text-white/50">{tile.label}</p>
            <p className="mt-3 font-display text-4xl font-medium tabular-nums tracking-tight text-white">
              {isLoading ? <span className="inline-block h-9 w-12 animate-pulse rounded bg-white/5" /> : tile.value ?? 0}
            </p>
            <p className="mt-1 text-xs text-white/35">{tile.hint}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel>
          <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
            <h2 className="text-sm font-semibold">Latest briefs</h2>
            <Link to="/admin/submissions" className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-white">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data && data.recent.length === 0 ? (
            <EmptyState
              title="No briefs yet"
              body="When a client completes a brief it appears here, and a summary is emailed to you."
            />
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {(data?.recent ?? []).map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/admin/submissions/${item.id}`}
                    className="flex items-center gap-4 px-6 py-4 transition hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">
                        {item.client.name}
                        {item.client.company && <span className="font-normal text-white/45"> · {item.client.company}</span>}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-white/45">{item.flowTitle}</p>
                    </div>
                    <StatusBadge status={item.status} />
                    <span className="hidden w-16 text-right text-xs text-white/40 sm:block">{timeAgo(item.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <div className="border-b border-white/[0.08] px-6 py-4">
            <h2 className="text-sm font-semibold">Briefs by service</h2>
          </div>
          {data && data.byFlow.length === 0 ? (
            <p className="px-6 py-10 text-sm text-white/40">Nothing to show yet.</p>
          ) : (
            <ul className="flex flex-col gap-4 px-6 py-5">
              {(data?.byFlow ?? []).map((row) => (
                <li key={row.flowId}>
                  <Link to={`/admin/submissions?flow=${row.flowId}`} className="group block">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-white/75 group-hover:text-white">{row.flowTitle}</span>
                      <span className="tabular-nums text-white/50">{row.count}</span>
                    </div>
                    <div className="mt-2 h-1 rounded-full bg-white/[0.06]">
                      <div className="h-1 rounded-full bg-[#fde3c6]/80" style={{ width: `${(row.count / maxCount) * 100}%` }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
};

export default AdminDashboard;
