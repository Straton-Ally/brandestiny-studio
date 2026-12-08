import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense, useEffect } from "react";
import Index from "./pages/Index.tsx";

// Non-home routes are split into their own chunks so the home page ships less JS.
const Services = lazy(() => import("./pages/Services.tsx"));
const CaseStudies = lazy(() => import("./pages/CaseStudies.tsx"));
const Blog = lazy(() => import("./pages/Blog.tsx"));
const LetsConnect = lazy(() => import("./pages/LetsConnect.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy.tsx"));
const RefundPolicy = lazy(() => import("./pages/RefundPolicy.tsx"));
const BriefHub = lazy(() => import("./pages/BriefHub.tsx"));
const BriefFlow = lazy(() => import("./pages/BriefFlow.tsx"));
const AdminApp = lazy(() => import("./pages/admin/AdminApp.tsx"));
import Preloader from "./components/Preloader.tsx";
import RouteTransition from "./components/RouteTransition.tsx";
import FloatingChatbot from "./components/FloatingChatbot.tsx";

const queryClient = new QueryClient();

// Tools (admin, guided brief forms) skip the intro animation and the chat bubble,
// which would otherwise sit on top of the form's Continue button.
const isToolPath = (pathname: string) => pathname.startsWith("/admin") || /^\/brief\/[^/]+/.test(pathname);

type TawkWindow = Window & { Tawk_API?: { hideWidget?: () => void; showWidget?: () => void } };

const ChatbotGate = () => {
  const { pathname } = useLocation();
  const hidden = isToolPath(pathname);
  useEffect(() => {
    const tawk = (window as TawkWindow).Tawk_API;
    if (hidden) tawk?.hideWidget?.();
    else tawk?.showWidget?.();
  }, [hidden]);
  return hidden ? null : <FloatingChatbot />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      {!isToolPath(window.location.pathname) && <Preloader />}
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <RouteTransition />
        <Suspense fallback={<div className="min-h-screen bg-black" />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/services" element={<Services />} />
            <Route path="/case-studies" element={<CaseStudies />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/lets-connect" element={<LetsConnect />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/refund-policy" element={<RefundPolicy />} />
            <Route path="/brief" element={<BriefHub />} />
            <Route path="/brief/:flowId" element={<BriefFlow />} />
            <Route path="/admin/*" element={<AdminApp />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <ChatbotGate />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
