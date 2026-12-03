import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import CustomCursor from "@/components/CustomCursor";
import NavPill from "@/components/NavPill";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";
import footerLogo from "@/assets/brandestiny-footer-logo.png";
import brandestinyLogo from "@/assets/brandestiny.png";
import { getRouteSeo, usePageSeo } from "@/lib/seo";

gsap.registerPlugin(ScrollTrigger);

const caseStudyAssets = import.meta.glob(
  "/src/case studies/**/*.{jpg,jpeg,png,mp4}",
  {
    eager: true,
    query: "?url",
    import: "default",
  },
) as Record<string, string>;

const metadata: Record<
  string,
  {
    title: string;
    cardTitle: string;
    category: string;
    summary: string;
    cardSummary: string;
    services: string[];
    nda?: boolean;
  }
> = {
  "CRM ERP": {
    title: "Custom CRM and ERP Software Development",
    cardTitle: "CRM ERP Systems",
    category: "CRM / ERP Development",
    summary:
      "Custom CRM and ERP software interfaces shaped around dashboards, lead pipelines, reporting, role-based workflows, and the operational tools teams rely on every day.",
    cardSummary:
      "Scalable CRM and ERP dashboard design for sales pipelines, analytics, admin workflows, and business process automation.",
    services: ["CRM Software", "ERP Systems", "Dashboard UX", "Workflow Automation"],
  },
  "Devops Portfolio": {
    title: "DevOps Automation and Cloud Infrastructure",
    cardTitle: "DevOps Automation",
    category: "DevOps / Cloud",
    summary:
      "DevOps portfolio work covering cloud infrastructure, CI/CD automation, deployment workflows, monitoring interfaces, and technical product storytelling for engineering-led brands.",
    cardSummary:
      "Cloud DevOps, CI/CD pipelines, deployment automation, monitoring systems, and infrastructure presentation design.",
    services: ["DevOps", "CI/CD", "Cloud Infrastructure", "Automation"],
  },
  "Logo Designs Portfolio": {
    title: "Logo Design and Brand Identity Systems",
    cardTitle: "Logo & Brand Identity",
    category: "Brand Identity",
    summary:
      "A brand identity and logo design portfolio focused on memorable marks, flexible visual systems, and industry-specific identity directions for digital-first businesses.",
    cardSummary:
      "Logo design, brand marks, identity systems, visual direction, and scalable brand assets for modern companies.",
    services: ["Logo Design", "Brand Identity", "Visual Systems", "Brand Strategy"],
  },
  "Mobile App Portfolio": {
    title: "Mobile App UI UX Design and Development",
    cardTitle: "Mobile App UI UX",
    category: "Mobile App Design",
    summary:
      "Mobile app design work built around clear product flows, user onboarding, app dashboards, native interaction patterns, and polished interface systems for iOS and Android experiences.",
    cardSummary:
      "Mobile app UI UX for onboarding, dashboards, booking flows, fintech, logistics, travel, and product-led apps.",
    services: ["Mobile App UI", "UX Design", "iOS / Android", "Product Flows"],
  },
  "Product Design Portfolio": {
    title: "Digital Product Design and Launch Visuals",
    cardTitle: "Product Design",
    category: "Product Design",
    summary:
      "Product design visuals and launch assets for digital products, consumer goods, 3D product storytelling, packaging-style compositions, and high-impact commercial presentation.",
    cardSummary:
      "Product design visuals, 3D product content, launch campaigns, packaging concepts, and conversion-focused imagery.",
    services: ["Product Design", "3D Visuals", "Launch Assets", "Commercial Design"],
  },
  "Social Media Management Portfolio": {
    title: "Social Media Management and Campaign Design",
    cardTitle: "Social Media Campaigns",
    category: "Social Media Marketing",
    summary:
      "Social media management portfolio work built for campaign consistency, content calendars, branded post systems, visual storytelling, and stronger brand recall across digital channels.",
    cardSummary:
      "Social media campaign design, branded content systems, post templates, engagement assets, and digital marketing visuals.",
    services: ["Social Media", "Campaign Design", "Content Strategy", "Brand Recall"],
  },
  "Web App Section": {
    title: "SaaS and Web App Development",
    cardTitle: "SaaS Web Apps",
    category: "Web App Development",
    summary:
      "Web app and SaaS interface work balancing dense product functionality with clean UX, dashboards, subscription flows, admin tools, and responsive application design.",
    cardSummary:
      "SaaS web app design and development for dashboards, product workflows, admin panels, and scalable interfaces.",
    services: ["SaaS Design", "Web Apps", "Dashboard UI", "Frontend Development"],
  },
  "Website Portfolio": {
    title: "Website Design and Development Portfolio",
    cardTitle: "Website Design",
    category: "Website Design",
    summary:
      "Website design and development portfolio work using responsive layouts, motion, brand storytelling, conversion-focused sections, and product-led visuals for stronger online presence.",
    cardSummary:
      "Responsive website design, landing pages, motion-driven web development, brand websites, and conversion-focused UI.",
    services: ["Website Design", "Web Development", "Landing Pages", "Responsive UI"],
  },
};

type CaseStudy = {
  id: string;
  title: string;
  cardTitle: string;
  category: string;
  summary: string;
  cardSummary: string;
  services: string[];
  nda?: boolean;
  videos: string[];
  images: string[];
};

type CaseStudiesProps = {
  pageType?: "case-studies" | "blog";
};

const titleFromFilename = (path: string) =>
  path
    .split("/")
    .pop()
    ?.replace(/\.[^.]+$/, "")
    .replace(/\s*\(\d+\)\s*/g, "")
    .replace(/[-_]+/g, " ")
    .trim() || "Project";

const buildCaseStudies = (): CaseStudy[] => {
  const grouped = Object.entries(caseStudyAssets).reduce<
    Record<string, { videos: string[]; images: string[] }>
  >((acc, [path, url]) => {
    const folder = path.split("/case studies/")[1]?.split("/")[0];
    if (!folder || folder === "Somewhere in About US Page") return acc;

    if (!acc[folder]) acc[folder] = { videos: [], images: [] };

    if (path.toLowerCase().endsWith(".mp4")) {
      acc[folder].videos.push(url);
    } else {
      acc[folder].images.push(url);
    }

    return acc;
  }, {});

  return Object.entries(grouped)
    .map(([folder, assets]) => {
      const copy = metadata[folder] || {
        title: folder,
        cardTitle: folder,
        category: "Case Study",
        summary:
          "A selected body of work arranged as an immersive case-study sequence.",
        cardSummary:
          "Digital case study covering strategy, interface design, visual direction, responsive execution, and launch-ready presentation.",
        services: ["Digital Strategy", "UI UX", "Development", "Creative Direction"],
      };

      return {
        id: folder.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        ...copy,
        videos: assets.videos,
        images: assets.images,
      };
    })
    .filter((study) => study.videos.length || study.images.length);
};

const getMediaTitle = (study: CaseStudy, index: number) => {
  const titles = [
    "Visual system",
    "Interaction detail",
    "Experience flow",
    "Launch-ready presentation",
    "Brand application",
  ];

  return titles[index % titles.length] || study.title;
};

const getStudyMedia = (study: CaseStudy) => {
  const media = [...study.images, ...study.videos.slice(1)];

  return media.length ? media.slice(0, 8) : study.videos.slice(0, 8);
};

const blogInsights = [
  {
    eyebrow: "Technical SEO",
    title: "Technical SEO Foundations for React & Modern Web Apps",
    summary:
      "How permanent HTTP-to-HTTPS canonicalization, clean XML sitemaps, strict security headers, unique page metadata, and crawlable H1 hierarchies unlock organic search visibility for modern JavaScript applications.",
  },
  {
    eyebrow: "Brand Systems",
    title: "Designing High-Trust Brand Identities That Scale Across Digital",
    summary:
      "Why cohesive typography, intentional contrast, and modular design systems convert more visitors across landing pages, product demos, and social campaigns.",
  },
  {
    eyebrow: "Enterprise UX",
    title: "Simplifying Complex CRM and ERP Workflows Without Losing Power",
    summary:
      "Practical patterns for turning dense sales pipelines, role-based permissions, and multi-table operational reporting into fast, scannable daily interfaces.",
  },
  {
    eyebrow: "Cloud & DevOps",
    title: "Shipping Resilient Web Products With Automated CI/CD & Hardening",
    summary:
      "Bridging design and production infrastructure through containerized deployments, automated security headers, and predictable release pipelines.",
  },
];

const CaseStudies = ({ pageType = "case-studies" }: CaseStudiesProps) => {
  const pageRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const [selectedStudy, setSelectedStudy] = useState<CaseStudy | null>(null);
  const navigate = useNavigate();

  const caseStudies = useMemo(() => buildCaseStudies(), []);
  const isBlog = pageType === "blog";
  const routeKey = isBlog ? "/blog" : "/case-studies";
  const routeSeo = getRouteSeo(routeKey);
  const pageTitleMarkup = isBlog ? (
    <>
      Blog &amp; <br /> Insights
    </>
  ) : (
    <>
      Case <br /> Studies
    </>
  );
  const introCopy = isBlog ? (
    <>
      Project stories and digital <br className="hidden md:block" />
      insights from brand, product, <br className="hidden md:block" />
      and growth work.
    </>
  ) : (
    <>
      Explorations of digital <br className="hidden md:block" />
      products and brand <br className="hidden md:block" />
      identities that push boundaries.
    </>
  );

  usePageSeo({
    route: routeKey,
    title: selectedStudy
      ? `${selectedStudy.title} | Brandestiny ${isBlog ? "Blog" : "Case Study"}`
      : routeSeo.title,
    description: selectedStudy?.summary || routeSeo.description,
    canonical: routeSeo.canonical,
  });

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;

    if (!selectedStudy || !detailRef.current) {
      window.dispatchEvent(
        new CustomEvent("brandestiny:nav-scroll-source", {
          detail: { source: null },
        }),
      );
      return undefined;
    }

    detailRef.current.scrollTop = 0;
    document.body.style.overflow = "hidden";
    window.dispatchEvent(
      new CustomEvent("brandestiny:nav-scroll-source", {
        detail: { source: detailRef.current },
      }),
    );

    return () => {
      document.body.style.overflow = originalOverflow;
      window.dispatchEvent(
        new CustomEvent("brandestiny:nav-scroll-source", {
          detail: { source: null },
        }),
      );
    };
  }, [selectedStudy]);

  useGSAP(
    () => {
      if (!sectionRef.current || !triggerRef.current) return;

      const mm = gsap.matchMedia();

      mm.add("(min-width: 768px)", () => {
        const totalWidth = sectionRef.current!.scrollWidth - window.innerWidth;

        gsap.to(sectionRef.current, {
          x: -totalWidth,
          ease: "none",
          scrollTrigger: {
            trigger: triggerRef.current,
            pin: true,
            scrub: 1,
            start: "top top",
            end: () => `+=${totalWidth}`,
            invalidateOnRefresh: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: triggerRef },
  );

  useGSAP(
    () => {
      if (!selectedStudy || !detailRef.current) return;
      const scroller = detailRef.current;
      const logoIntro = scroller.querySelector(".case-open-logo");
      const detailShell = scroller.querySelector(".case-detail-shell");

      const introTimeline = gsap.timeline();

      introTimeline
        .fromTo(scroller, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 })
        .fromTo(
          logoIntro,
          { autoAlpha: 1, rotate: 0, scale: 1.25 },
          {
            autoAlpha: 0,
            rotate: 720,
            scale: 0.18,
            duration: 1,
            ease: "power3.inOut",
          },
          0.05,
        )
        .fromTo(
          detailShell,
          {
            autoAlpha: 0,
            scale: 0.82,
            clipPath: "inset(45% 45% 45% 45% round 28px)",
          },
          {
            autoAlpha: 1,
            scale: 1,
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            duration: 0.95,
            ease: "power3.out",
          },
          0.22,
        );

      const panels = gsap.utils.toArray<HTMLElement>(".case-panel");

      panels.forEach((panel) => {
        const image = panel.querySelector(".case-panel-media");
        const content = panel.querySelector(".case-panel-copy");

        gsap.fromTo(
          content,
          { autoAlpha: 0, y: 40 },
          {
            autoAlpha: 1,
            y: 0,
            ease: "power3.out",
            scrollTrigger: {
              trigger: panel,
              scroller,
              start: "top 65%",
              end: "center center",
              scrub: 1,
            },
          },
        );

        gsap.fromTo(
          image,
          { yPercent: 12, scale: 1.08 },
          {
            yPercent: -8,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: panel,
              scroller,
              start: "top bottom",
              end: "bottom top",
              scrub: 1,
            },
          },
        );
      });
    },
    { dependencies: [selectedStudy], scope: pageRef },
  );

  const openStudy = (study: CaseStudy) => {
    setSelectedStudy(study);
  };

  const closeStudy = () => {
    if (!selectedStudy) return;

    setSelectedStudy(null);
    window.requestAnimationFrame(() => ScrollTrigger.refresh());
  };

  const handleLetsConnect = () => {
    setSelectedStudy(null);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    navigate("/lets-connect");
  };

  const selectedMedia = selectedStudy ? getStudyMedia(selectedStudy) : [];

  return (
    <SmoothScroll>
      <div ref={pageRef} className="bg-black text-white min-h-screen">
        <CustomCursor />
        <NavPill />

        <main aria-hidden={selectedStudy ? "true" : undefined}>
          <section
            ref={triggerRef}
            className="overflow-x-hidden pt-20 md:pt-32 pb-5 md:pb-5"
          >
            <div
              ref={sectionRef}
              className="flex flex-col md:flex-row md:items-center h-auto md:h-[80vh] w-full md:w-fit px-6 md:px-20 gap-8 md:gap-12"
            >
            <div className="w-fit md:min-w-[500px] flex flex-col justify-center flex-shrink-0 pt-10 md:pt-0 h-auto md:h-full">
              <div className="flex flex-col gap-6 md:gap-8">
                <h1
                  className="font-display font-bold tracking-tight leading-[0.9]"
                  style={{ fontSize: "clamp(3.5rem, 10vw, 7.5rem)" }}
                >
                  {pageTitleMarkup}
                </h1>
                <div className="max-w-[280px] md:max-w-xs text-gray-500 font-grotesk text-xs md:text-sm uppercase tracking-widest leading-relaxed">
                  {introCopy}
                </div>
                <div className="mt-8 md:mt-12 flex items-center gap-4 text-white/30 text-[10px] md:text-xs font-bold tracking-widest uppercase">
                  <span className="md:block hidden">Scroll to explore</span>
                  <span className="md:hidden block">Scroll down to explore</span>
                  <div className="w-8 md:w-12 h-[1px] bg-white/10" />
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-8 md:gap-10 items-center w-full md:h-full py-10 md:py-0">
              {caseStudies.map((study) => {
                const poster = study.images[0];
                const video = study.videos[0];

                return (
                  <motion.button
                    key={study.id}
                    type="button"
                    className="relative w-full text-left sm:w-[85vw] md:w-[380px] aspect-[4/5] md:aspect-[3/4] rounded-[1.5rem] md:rounded-[2.5rem] overflow-hidden group flex-shrink-0 max-h-[70vh] bg-white/5"
                    whileHover={{ scale: 0.98 }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => openStudy(study)}
                  >
                    {video ? (
                      <video
                        src={video}
                        poster={poster}
                        className="w-full h-full object-cover opacity-80 transition-all duration-[1.5s] ease-out group-hover:scale-110 group-hover:opacity-100"
                        autoPlay
                        muted
                        loop
                        playsInline
                      />
                    ) : (
                      <img
                        src={poster}
                        alt={study.title}
                        className="w-full h-full object-cover opacity-80 transition-all duration-[1.5s] ease-out group-hover:scale-110 group-hover:opacity-100"
                        loading="lazy"
                      />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent opacity-70 group-hover:opacity-90 transition-opacity duration-500" />
                    <div className="absolute inset-x-8 top-8 h-[1px] scale-x-0 bg-white/50 transition-transform duration-700 group-hover:scale-x-100" />

                    {study.nda && (
                      <div className="absolute top-6 left-6 md:top-10 md:left-10">
                        <div className="bg-white text-black px-3 py-1 md:px-5 md:py-2 rounded-full shadow-2xl">
                          <span className="text-[8px] md:text-[10px] font-bold tracking-widest uppercase">
                            NDA
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="absolute bottom-6 left-6 right-6 md:bottom-10 md:left-10 md:right-10">
                      <h3 className="text-2xl md:text-4xl lg:text-5xl font-bold tracking-tight mb-2 md:mb-3 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                        {study.cardTitle}
                      </h3>
                      <div className="h-[1px] w-0 group-hover:w-full bg-white/30 transition-all duration-700 mb-3 md:mb-4" />
                      <p className="text-gray-400 text-[10px] md:text-xs lg:text-sm uppercase tracking-[0.2em] font-medium">
                        {study.category}
                      </p>
                      <p
                        className="mt-3 text-white/55 text-xs md:text-sm leading-relaxed max-w-[92%]"
                        style={{
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {study.cardSummary}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {study.services.slice(0, 3).map((service) => (
                          <span
                            key={service}
                            className="rounded-full border border-white/15 px-3 py-1 text-[9px] md:text-[10px] uppercase tracking-[0.14em] text-white/60"
                          >
                            {service}
                          </span>
                        ))}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            <div className="w-2 md:w-4 flex-shrink-0 h-1" />
          </div>
          </section>

          <section className="border-t border-white/10 px-6 md:px-12 lg:px-20 py-16 md:py-24">
            <div className="mx-auto max-w-6xl">
              <p className="text-xs font-bold uppercase tracking-[0.26em] text-white/40 mb-4">
                {isBlog ? "Editorial Perspectives" : "Selected Practice Areas"}
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-bold leading-tight text-white mb-10">
                {isBlog
                  ? "Strategy, design, and engineering notes from client delivery."
                  : "Eight core disciplines built for measurable commercial outcomes."}
              </h2>
              <div className="grid gap-8 md:grid-cols-2">
                {(isBlog
                  ? blogInsights
                  : caseStudies.map((study) => ({
                      eyebrow: study.category,
                      title: study.title,
                      summary: study.summary,
                    }))
                ).map((entry) => (
                  <article
                    key={entry.title}
                    className="border-t border-white/10 pt-6"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#fde3c6]">
                      {entry.eyebrow}
                    </span>
                    <h3 className="mt-2 font-display text-xl md:text-2xl font-bold text-white">
                      {entry.title}
                    </h3>
                    <p className="mt-3 text-sm md:text-base leading-relaxed text-white/60">
                      {entry.summary}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </main>

        {selectedStudy && (
          <div
            ref={detailRef}
            role="dialog"
            aria-modal="true"
            aria-label={selectedStudy.title}
            className="fixed inset-0 z-[45] overflow-y-auto bg-black text-white no-scrollbar"
            data-lenis-prevent
          >
            <div className="case-open-logo pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-black">
              <img
                src={brandestinyLogo}
                alt=""
                className="w-28 md:w-40 select-none"
                style={{ filter: "invert(1) brightness(2.4) contrast(1.15)" }}
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              onClick={closeStudy}
              className="fixed right-5 top-24 md:right-8 md:top-28 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white/70 backdrop-blur-md transition-colors hover:border-white/50 hover:text-white"
              aria-label="Close case study"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="case-detail-shell">
              <section className="min-h-screen px-6 md:px-12 lg:px-20 flex flex-col justify-end pb-12 md:pb-20 relative overflow-hidden">
                {selectedStudy.videos[0] && (
                  <video
                    src={selectedStudy.videos[0]}
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                    autoPlay
                    muted
                    loop
                    playsInline
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/30" />
                <button
                  type="button"
                  onClick={closeStudy}
                  className="relative z-10 self-start mb-12 inline-flex items-center gap-3 text-white/60 hover:text-white transition-colors text-xs uppercase tracking-[0.2em] font-bold"
                >
                  <ArrowLeft className="w-4 h-4" />
                  All {isBlog ? "blog" : "case studies"}
                </button>
                <div className="relative z-10 max-w-5xl">
                  <p className="text-white/45 text-xs md:text-sm uppercase tracking-[0.3em] font-bold mb-5">
                    {selectedStudy.category}
                  </p>
                  <h2 className="font-display text-5xl md:text-7xl lg:text-8xl font-bold leading-[0.9] tracking-tight mb-8">
                    {selectedStudy.title}
                  </h2>
                  <p className="max-w-2xl text-white/70 text-lg md:text-2xl leading-relaxed">
                    {selectedStudy.summary}
                  </p>
                </div>
              </section>

            <section className="px-6 md:px-12 lg:px-20 py-16 md:py-28">
              <div className="flex flex-col gap-16 md:gap-28">
                {selectedMedia.map((media, index) => {
                  const reversed = index % 2 === 1;
                  const isVideo = media.toLowerCase().includes(".mp4");

                  return (
                    <article
                      key={media}
                      className={`case-panel grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12 items-center min-h-[70vh] ${
                        reversed ? "lg:[&_.case-panel-copy]:order-2" : ""
                      }`}
                    >
                      <div className="case-panel-copy flex flex-col gap-6">
                        <span className="text-white/30 text-xs uppercase tracking-[0.3em] font-bold">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <h2 className="font-display text-4xl md:text-6xl font-bold leading-none">
                          {getMediaTitle(selectedStudy, index)}
                        </h2>
                        <p className="max-w-md text-white/55 text-base md:text-lg leading-relaxed">
                          {selectedStudy.cardSummary} This section highlights
                          {` ${selectedStudy.services
                            .slice(0, 3)
                            .join(", ")
                            .toLowerCase()} `}
                          through layout, motion, visual hierarchy, and
                          responsive execution.
                        </p>
                      </div>

                      <div className="relative min-h-[360px] md:min-h-[560px] overflow-hidden rounded-[1.25rem] bg-white/5">
                        {isVideo ? (
                          <video
                            src={media}
                            className="case-panel-media absolute inset-0 w-full h-[120%] object-cover"
                            autoPlay
                            muted
                            loop
                            playsInline
                          />
                        ) : (
                          <img
                            src={media}
                            alt={`${selectedStudy.title} ${index + 1}`}
                            className="case-panel-media absolute inset-0 w-full h-[120%] object-cover"
                            loading="lazy"
                          />
                        )}
                        <div className="absolute inset-0 bg-black/10" />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

              <section className="overflow-hidden px-6 md:px-12 lg:px-20 pb-20 md:pb-32">
                <div className="border-t border-white/10 pt-10 md:pt-14">
                  <div className="marquee-track mb-14 md:mb-20">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className="flex items-center gap-8 mx-8 flex-shrink-0">
                        <span
                          className="font-display text-white/70 font-bold whitespace-nowrap tracking-tight"
                          style={{ fontSize: "clamp(4rem, 8vw, 8rem)" }}
                        >
                          BRANDESTINY
                        </span>
                        <img
                          src={footerLogo}
                          alt="Brandestiny mark"
                          className="w-16 h-16 md:w-20 md:h-20 object-contain flex-shrink-0 opacity-80"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="mx-auto flex min-h-[260px] max-w-5xl flex-col items-center justify-center gap-8 text-center">
                    <h2 className="font-display text-4xl md:text-6xl lg:text-7xl font-bold leading-none text-white">
                      Let's Go Beyond the Stars
                    </h2>
                    <button
                      type="button"
                      onClick={handleLetsConnect}
                      className="inline-flex items-center gap-3 rounded-full bg-[#fde3c6] px-7 py-4 text-[12px] font-bold uppercase tracking-[0.18em] text-black transition-transform duration-300 hover:scale-105"
                    >
                      Let's Connect
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        <Footer />
      </div>
    </SmoothScroll>
  );
};

export default CaseStudies;
