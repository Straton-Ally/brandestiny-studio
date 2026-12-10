import type {
  AdminFlowSummary,
  Answers,
  BriefContact,
  BriefFlow,
  BriefFlowSummary,
  FlowMeta,
  SubmissionDetail,
  SubmissionStatus,
  SubmissionSummary,
  SubmissionSync,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "We couldn't reach the server. Check your connection and try again.");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON (e.g. proxy error page)
  }
  if (!res.ok) {
    const message =
      (data as { error?: string } | null)?.error ||
      (res.status >= 500 ? "The server had a problem. Please try again shortly." : "Request failed");
    throw new ApiError(res.status, message);
  }
  return data as T;
};

// ---- Public ----------------------------------------------------------------

export const fetchFlows = () => request<{ flows: BriefFlowSummary[] }>("GET", "/api/flows");

export const fetchFlow = (id: string) =>
  request<{ flow: BriefFlow; preview: boolean }>("GET", `/api/flows/${encodeURIComponent(id)}`);

export interface SubmitPayload {
  flowId: string;
  contact: BriefContact;
  answers: Answers;
  notes: string;
  consent: boolean;
  startedAt: number;
  website: string; // honeypot
}

export const submitBrief = (payload: SubmitPayload) =>
  request<{ ok: true; id: string; reference: string }>("POST", "/api/submissions", payload);

// ---- Admin -----------------------------------------------------------------

export const adminApi = {
  me: () => request<{ authenticated: boolean; configured: boolean }>("GET", "/api/admin/me"),
  login: (password: string) => request<{ ok: true }>("POST", "/api/admin/login", { password }),
  logout: () => request<{ ok: true }>("POST", "/api/admin/logout"),

  stats: () =>
    request<{
      total: number;
      new: number;
      inProgress: number;
      lastWeek: number;
      liveForms: number;
      totalForms: number;
      syncFailed: number;
      byFlow: { flowId: string; flowTitle: string; count: number }[];
      recent: SubmissionSummary[];
    }>("GET", "/api/admin/stats"),

  submissions: (params: { flow?: string; status?: string; q?: string; page?: number }) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, String(value));
    return request<{
      items: SubmissionSummary[];
      total: number;
      page: number;
      pageSize: number;
      counts: Partial<Record<SubmissionStatus, number>>;
    }>("GET", `/api/admin/submissions?${query}`);
  },
  exportUrl: (params: { flow?: string; status?: string; q?: string }) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    return `/api/admin/submissions/export.csv?${query}`;
  },
  submission: (id: string) => request<{ submission: SubmissionDetail }>("GET", `/api/admin/submissions/${id}`),
  updateSubmission: (id: string, patch: { status?: SubmissionStatus; internalNotes?: string }) =>
    request<{ submission: SubmissionDetail }>("PATCH", `/api/admin/submissions/${id}`, patch),
  deleteSubmission: (id: string) => request<{ ok: true }>("DELETE", `/api/admin/submissions/${id}`),
  /** Queues the brief for (re)delivery to the Flow app. Works for old briefs that were never sent too. */
  resendToFlowApp: (id: string) => request<{ sync: SubmissionSync }>("POST", `/api/admin/submissions/${id}/sync`),

  flows: () => request<{ flows: AdminFlowSummary[]; meta: FlowMeta }>("GET", "/api/admin/flows"),
  flow: (id: string) =>
    request<{ flow: BriefFlow; isDefault: boolean; meta: FlowMeta }>("GET", `/api/admin/flows/${id}`),
  createFlow: (flow: BriefFlow) => request<{ flow: BriefFlow }>("POST", "/api/admin/flows", { flow }),
  saveFlow: (flow: BriefFlow) => request<{ flow: BriefFlow }>("PUT", `/api/admin/flows/${flow.id}`, { flow }),
  setPublished: (id: string, published: boolean) =>
    request<{ flow: BriefFlow }>("PATCH", `/api/admin/flows/${id}`, { published }),
  resetFlow: (id: string) => request<{ flow: BriefFlow }>("POST", `/api/admin/flows/${id}/reset`),
  deleteFlow: (id: string) => request<{ ok: true }>("DELETE", `/api/admin/flows/${id}`),
  reorderFlows: (ids: string[]) => request<{ ok: true }>("POST", "/api/admin/flows-order", { ids }),
};
