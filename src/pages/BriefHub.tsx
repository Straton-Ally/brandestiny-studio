import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, LoaderCircle } from "lucide-react";
import CustomCursor from "@/components/CustomCursor";
import NavPill from "@/components/NavPill";
import Footer from "@/components/Footer";
import { usePageSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { fetchFlows } from "@/lib/briefs/api";
import { flowIcon } from "@/lib/briefs/icons";
import type { BriefFlowSummary } from "@/lib/briefs/types";

const EASE = [0.16, 1, 0.3, 1] as const;

const BriefHub = () => {
  usePageSeo({
    title: "Start Your Project Brief | Brandestiny",
    description: "Tell us about your project in a few guided steps.",
    robots: "noindex, nofollow",
  });

  const [flows, setFlows] = useState<BriefFlowSummary[] | null>(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("All");

  useEffect(() => {
    fetchFlows()
      .then(({ flows: list }) => setFlows(list))
      .catch((e: Error) => setError(e.message));
  }, []);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set((flows ?? []).map((flow) => flow.category)))],
    [flows],
  );
  const shown = (flows ?? []).filter((flow) => category === "All" || flow.category === category);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden" style={{ background: "var(--black-2)" }}>
      <CustomCursor />
      <NavPill />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-6 pb-28 pt-44 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <h1 className="max-w-[16ch] font-display text-5xl font-medium leading-[0.95] tracking-tight text-white md:text-7xl lg:text-[88px]">
            Tell us about your project. <span className="text-[#fde3c6]">One step at a time.</span>
          </h1>
          <p className="mt-8 max-w-[54ch] text-lg leading-relaxed text-white/55">
            Pick the service you're working with us on. Each brief takes a few minutes, saves as you go, and gives our team
            everything needed to start strong.
          </p>
        </motion.div>

        {flows && flows.length > 0 && categories.length > 2 && (
          <div className="mt-16 flex flex-wrap gap-2" role="tablist" aria-label="Filter by category">
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={category === name}
                onClick={() => setCategory(name)}
                className={cn(
                  "rounded-full border px-4 py-2 text-sm font-medium transition-all duration-300",
                  category === name
                    ? "border-[#fde3c6] bg-[#fde3c6] text-black"
                    : "border-white/15 text-white/60 hover:border-white/40 hover:text-white",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-8">
          {!flows && !error && (
            <div className="flex justify-center py-24">
              <LoaderCircle className="h-6 w-6 animate-spin text-white/40" />
            </div>
          )}
          {error && (
            <p className="py-16 text-white/55">
              We couldn't load the briefs right now. Please refresh, or email{" "}
              <a href="mailto:info@brandestiny.co" className="text-[#fde3c6]">
                info@brandestiny.co
              </a>
              .
            </p>
          )}
          {flows && (
            <div className="grid border-l border-t border-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((flow, index) => {
                const Icon = flowIcon(flow.icon);
                return (
                  <motion.div
                    key={flow.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.05 * index, ease: EASE }}
                    className="border-b border-r border-white/10"
                  >
                    <Link
                      to={`/brief/${flow.id}`}
                      className="group relative flex h-full min-h-[280px] flex-col p-7 transition-colors duration-500 hover:bg-white/[0.03] md:p-8"
                    >
                      <div className="flex items-start justify-between">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 text-white/80 transition-colors duration-500 group-hover:border-[#fde3c6]/60 group-hover:text-[#fde3c6]">
                          <Icon className="h-5 w-5" strokeWidth={1.6} />
                        </span>
                        <ArrowUpRight className="h-5 w-5 text-white/30 transition-all duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#fde3c6]" />
                      </div>
                      <h2 className="mt-auto pt-12 font-display text-2xl font-medium leading-tight tracking-tight text-white md:text-[28px]">
                        {flow.title}
                      </h2>
                      <p className="mt-3 text-[15px] leading-relaxed text-white/50">{flow.tagline}</p>
                      <p className="mt-6 text-sm text-white/35">
                        {flow.category} · about {flow.estimatedMinutes} min
                      </p>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <p className="mt-16 text-sm text-white/40">
          Not sure which one fits? Email{" "}
          <a href="mailto:info@brandestiny.co" className="text-white/70 underline decoration-white/20 underline-offset-4 hover:text-white">
            info@brandestiny.co
          </a>{" "}
          or{" "}
          <Link to="/lets-connect" className="text-white/70 underline decoration-white/20 underline-offset-4 hover:text-white">
            book a call
          </Link>
          .
        </p>
      </main>

      <Footer />
    </div>
  );
};

export default BriefHub;
