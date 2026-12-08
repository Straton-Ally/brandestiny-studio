import { lazy, Suspense, useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Inbox, LayoutDashboard, ListChecks, LoaderCircle, Lock, LogOut } from "lucide-react";
import brandestinyLogo from "@/assets/brandestiny-footer-logo.webp";
import { usePageSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { adminApi, ApiError } from "@/lib/briefs/api";
import { fieldClass, primaryButton } from "./ui";

const AdminDashboard = lazy(() => import("./AdminDashboard"));
const AdminSubmissions = lazy(() => import("./AdminSubmissions"));
const AdminSubmissionDetail = lazy(() => import("./AdminSubmissionDetail"));
const AdminForms = lazy(() => import("./AdminForms"));
const AdminFlowEditor = lazy(() => import("./AdminFlowEditor"));

const Spinner = () => (
  <div className="flex min-h-[40vh] items-center justify-center">
    <LoaderCircle className="h-5 w-5 animate-spin text-white/40" />
  </div>
);

/** Brings back the normal OS cursor (the public site hides it for its custom cursor). */
const useNativeCursor = () => {
  useEffect(() => {
    document.documentElement.classList.add("native-cursor");
    return () => document.documentElement.classList.remove("native-cursor");
  }, []);
};

const AdminApp = () => {
  usePageSeo({ title: "Briefs Admin | Brandestiny", robots: "noindex, nofollow" });
  useNativeCursor();
  const me = useQuery({ queryKey: ["admin", "me"], queryFn: adminApi.me, retry: false });

  if (me.isLoading) return <Frame><Spinner /></Frame>;
  if (me.isError) {
    return (
      <Frame>
        <div className="flex min-h-screen items-center justify-center px-6 text-center text-white/60">
          {(me.error as Error).message}
        </div>
      </Frame>
    );
  }
  if (!me.data?.authenticated) return <Login configured={me.data?.configured ?? false} />;

  return (
    <Frame>
      <AdminLayout>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route index element={<AdminDashboard />} />
            <Route path="submissions" element={<AdminSubmissions />} />
            <Route path="submissions/:id" element={<AdminSubmissionDetail />} />
            <Route path="forms" element={<AdminForms />} />
            <Route path="forms/new" element={<AdminFlowEditor isNew />} />
            <Route path="forms/:id" element={<AdminFlowEditor />} />
            <Route path="*" element={<AdminDashboard />} />
          </Routes>
        </Suspense>
      </AdminLayout>
    </Frame>
  );
};

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-[#050505] font-sans text-white antialiased">{children}</div>
);

const Login = ({ configured }: { configured: boolean }) => {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi.login(password);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame>
      <div className="flex min-h-screen items-center justify-center px-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <img src={brandestinyLogo} alt="Brandestiny" className="h-12 w-12 rounded-full" />
          <h1 className="mt-8 font-display text-3xl font-medium tracking-tight">Briefs admin</h1>
          <p className="mt-2 text-sm text-white/50">Sign in to review client briefs and manage forms.</p>
          {!configured ? (
            <p className="mt-8 rounded-xl border border-[#fde3c6]/25 bg-[#fde3c6]/[0.06] px-4 py-3 text-sm text-[#fde3c6]">
              Admin access isn't configured yet. Set the <code className="font-mono">ADMIN_PASSWORD</code> environment
              variable on the server and restart it.
            </p>
          ) : (
            <>
              <label htmlFor="admin-password" className="mt-8 block text-sm font-medium text-white/80">
                Password
              </label>
              <div className="relative mt-2">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn(fieldClass, "h-11 pl-10")}
                />
              </div>
              {error && (
                <p role="alert" className="mt-3 text-sm text-[#ff6b6b]">
                  {error}
                </p>
              )}
              <button type="submit" disabled={busy || !password} className={cn(primaryButton, "mt-6 h-11 w-full")}>
                {busy ? <LoaderCircle className="animate-spin" /> : "Sign in"}
              </button>
            </>
          )}
        </form>
      </div>
    </Frame>
  );
};

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/submissions", label: "Submissions", icon: Inbox, end: false },
  { to: "/admin/forms", label: "Forms", icon: ListChecks, end: false },
];

const AdminLayout = ({ children }: { children: React.ReactNode }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  const newCount = stats.data?.new ?? 0;

  // An expired session surfaces as a 401 on any admin query: re-check auth to show the login screen.
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        const error = event.query.state.error;
        if (event.type === "updated" && error instanceof ApiError && error.status === 401 && event.query.queryKey[1] !== "me") {
          void queryClient.invalidateQueries({ queryKey: ["admin", "me"] });
        }
      }),
    [queryClient],
  );

  const logout = async () => {
    await adminApi.logout().catch(() => undefined);
    queryClient.clear();
    navigate("/admin");
    await queryClient.invalidateQueries({ queryKey: ["admin", "me"] });
  };

  const navLinks = (compact: boolean) =>
    NAV.map(({ to, label, icon: Icon, end }) => (
      <NavLink
        key={to}
        to={to}
        end={end}
        className={({ isActive }) =>
          cn(
            "flex items-center gap-3 rounded-xl text-sm font-medium transition",
            compact ? "px-3 py-2" : "px-3 py-2.5",
            isActive ? "bg-white/[0.07] text-white" : "text-white/55 hover:bg-white/[0.04] hover:text-white",
          )
        }
      >
        <Icon className="h-4 w-4" />
        <span>{label}</span>
        {label === "Submissions" && newCount > 0 && (
          <span className="ml-auto rounded-full bg-[#fde3c6] px-2 py-0.5 text-[11px] font-semibold text-black">{newCount}</span>
        )}
      </NavLink>
    ));

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#030303] px-4 py-6 md:flex">
        <div className="flex items-center gap-3 px-2">
          <img src={brandestinyLogo} alt="" className="h-9 w-9 rounded-full" />
          <div>
            <p className="text-sm font-semibold leading-tight">Brandestiny</p>
            <p className="text-xs text-white/40">Client briefs</p>
          </div>
        </div>
        <nav className="mt-10 flex flex-col gap-1">{navLinks(false)}</nav>
        <div className="mt-auto flex flex-col gap-1">
          <a
            href="/brief"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/55 transition hover:bg-white/[0.04] hover:text-white"
          >
            <ExternalLink className="h-4 w-4" /> Open briefs page
          </a>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/55 transition hover:bg-white/[0.04] hover:text-white"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-2 overflow-x-auto border-b border-white/[0.08] bg-[#050505]/90 px-4 py-3 backdrop-blur md:hidden">
          <img src={brandestinyLogo} alt="" className="mr-2 h-8 w-8 shrink-0 rounded-full" />
          {navLinks(true)}
          <button type="button" onClick={logout} aria-label="Sign out" className="ml-auto shrink-0 p-2 text-white/50">
            <LogOut className="h-4 w-4" />
          </button>
        </header>
        <main className="mx-auto w-full max-w-6xl px-5 py-8 md:px-10 md:py-12">{children}</main>
      </div>
    </div>
  );
};

export default AdminApp;
