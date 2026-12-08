import CustomCursor from "@/components/CustomCursor";
import NavPill from "@/components/NavPill";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { CalendarWidget } from "@/components/CalendarWidget";
import { FlagIcon } from "@/components/FlagIcon";
import { usePageSeo } from "@/lib/seo";

const discoveryPoints = [
  {
    title: "1. Project & Audience Alignment",
    body: "We review your current brand, website, or product architecture, identify conversion or technical bottlenecks, and align on measurable business goals.",
  },
  {
    title: "2. Scope & Architecture Options",
    body: "Rather than forcing one rigid template, we outline practical creative, engineering, and SEO routes tailored to your budget and launch timeline.",
  },
  {
    title: "3. Clear Delivery Roadmap",
    body: "You leave the 30-minute session with concrete milestones covering brand identity, web or mobile UI/UX, SaaS or CRM/ERP build, DevOps, and search readiness.",
  },
];

const LetsConnect = () => {
  usePageSeo({ route: "/lets-connect" });

  const offices = [
    { flag: "uk" as const, city: "Doncaster", country: "Suite 7, 12 Nether Hall Road, Doncaster, England, DN1 2PW" },
    { flag: "us" as const, city: "Sherman Oaks", country: "15301 Ventura Blvd, Sherman Oaks, CA 91403, USA" },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden flex flex-col items-center w-full" style={{ background: "var(--black-2)" }}>
      <CustomCursor />
      <NavPill />
      
      <main className="flex-1 w-full pt-44 pb-24 px-6 md:px-10 flex flex-col items-center">
        <motion.div 
          className="max-w-[1000px] w-full text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 className="text-white text-4xl md:text-5xl lg:text-[72px] leading-[1] font-display font-medium mb-12 tracking-tight">
            LET'S TALK ABOUT YOUR <br/> IDEA. <span className="text-[#fde3c6]">OR LET'S BUILD IT.</span>
          </h1>
          
          <p className="text-white/60 text-sm md:text-base font-display font-medium">
            Message me, or book a call: <a href="mailto:info@brandestiny.co" className="text-[#fde3c6] hover:brightness-110 transition-colors">info@brandestiny.co</a>.
          </p>
          <p className="mt-3 text-white/45 text-sm font-display">
            Already working with us?{" "}
            <Link to="/brief" className="text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white">
              Start your project brief
            </Link>
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {offices.map((office) => (
              <div
                key={office.city}
                className="flex min-w-[220px] items-center justify-center gap-3 border border-white/10 bg-white/[0.03] px-5 py-3 text-left"
              >
                <FlagIcon country={office.flag} className="h-6 w-10 shrink-0 rounded-sm" />
                <span className="flex flex-col">
                  <span className="text-sm font-display font-semibold text-white">{office.city}</span>
                  <span className="text-xs font-grotesk uppercase tracking-wider text-white/45">{office.country}</span>
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div 
          className="w-full max-w-[1060px] rounded-[20px] overflow-hidden border border-white/10 mx-auto shadow-2xl shadow-black/50"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          <CalendarWidget />
        </motion.div>

        <section className="w-full max-w-[1060px] mx-auto mt-16 border-t border-white/10 pt-12">
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.26em] text-white/40 mb-3">
              Discovery Call Overview
            </p>
            <h2 className="font-display text-2xl md:text-4xl font-bold text-white">
              What we cover in your 30-minute strategy session
            </h2>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {discoveryPoints.map((point) => (
              <article key={point.title} className="border-t border-white/10 pt-5">
                <h3 className="font-display text-lg font-semibold text-[#fde3c6]">
                  {point.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/60">
                  {point.body}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <div className="w-full">
        <Footer />
      </div>
    </div>
  );
};

export default LetsConnect;
