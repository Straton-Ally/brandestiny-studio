import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Clock, Copy, CornerDownLeft, Eye, LoaderCircle, Pencil } from "lucide-react";
import CustomCursor from "@/components/CustomCursor";
import { BriefField, inputClass } from "@/components/brief/BriefField";
import brandestinyLogo from "@/assets/brandestiny-footer-logo.webp";
import { usePageSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { fetchFlow, submitBrief, ApiError } from "@/lib/briefs/api";
import { sendBriefEmails } from "@/lib/briefs/email";
import { contactErrors, formatAnswer, pruneAnswers, stepErrors, visibleFieldIds } from "@/lib/briefs/logic";
import type { AnswerValue, Answers, BriefContact, BriefFlow as Flow, BriefStep } from "@/lib/briefs/types";

const EASE = [0.16, 1, 0.3, 1] as const;
const EMPTY_CONTACT: BriefContact = { name: "", email: "", company: "", phone: "" };

type Draft = {
  contact: BriefContact;
  answers: Answers;
  notes: string;
  stepIndex: number;
  furthest: number;
  startedAt: number;
  savedAt: number;
};

const draftKey = (flowId: string) => `bd-brief:${flowId}`;
const loadDraft = (flowId: string): Draft | null => {
  try {
    const raw = localStorage.getItem(draftKey(flowId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
};

type Phase = "loading" | "error" | "intro" | "form" | "done";

const pad = (n: number) => String(n).padStart(2, "0");

const BriefFlow = () => {
  const { flowId = "" } = useParams();
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState("");
  const [flow, setFlow] = useState<Flow | null>(null);
  const [preview, setPreview] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const [contact, setContact] = useState<BriefContact>(EMPTY_CONTACT);
  const [answers, setAnswers] = useState<Answers>({});
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [stepIndex, setStepIndex] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [direction, setDirection] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<{ reference: string } | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  usePageSeo({
    title: flow ? `${flow.title} Brief | Brandestiny` : "Project Brief | Brandestiny",
    description: flow?.tagline ?? "Tell us about your project.",
    robots: "noindex, nofollow",
  });

  useEffect(() => {
    let cancelled = false;
    setPhase("loading");
    fetchFlow(flowId)
      .then(({ flow: loaded, preview: isPreview }) => {
        if (cancelled) return;
        setFlow(loaded);
        setPreview(isPreview);
        setDraft(loadDraft(loaded.id));
        setPhase("intro");
      })
      .catch((error: ApiError) => {
        if (cancelled) return;
        setLoadError(error.message);
        setPhase("error");
      });
    return () => {
      cancelled = true;
    };
  }, [flowId]);

  // ---- Steps -----------------------------------------------------------------
  const visible = useMemo(() => (flow ? visibleFieldIds(flow, answers) : new Set<string>()), [flow, answers]);

  const steps = useMemo(() => {
    if (!flow) return [] as { kind: "contact" | "flow" | "review"; step?: BriefStep; title: string }[];
    return [
      { kind: "contact" as const, title: "About you" },
      ...flow.steps
        .filter((step) => step.fields.some((field) => visible.has(field.id)))
        .map((step) => ({ kind: "flow" as const, step, title: step.title })),
      { kind: "review" as const, title: "Review & send" },
    ];
  }, [flow, visible]);

  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const current = steps[safeIndex];
  const progress = steps.length > 1 ? safeIndex / (steps.length - 1) : 0;

  // ---- Autosave ----------------------------------------------------------------
  useEffect(() => {
    if (!flow || phase !== "form" || preview) return;
    const timer = window.setTimeout(() => {
      const data: Draft = { contact, answers, notes, stepIndex: safeIndex, furthest, startedAt, savedAt: Date.now() };
      try {
        localStorage.setItem(draftKey(flow.id), JSON.stringify(data));
        setSavedAt(data.savedAt);
      } catch {
        // Storage full or disabled: the brief still works, it just won't resume.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [flow, phase, preview, contact, answers, notes, safeIndex, furthest, startedAt]);

  const start = (resume: boolean) => {
    if (resume && draft) {
      setContact({ ...EMPTY_CONTACT, ...draft.contact });
      setAnswers(draft.answers ?? {});
      setNotes(draft.notes ?? "");
      setStepIndex(draft.stepIndex ?? 0);
      setFurthest(draft.furthest ?? draft.stepIndex ?? 0);
      setStartedAt(draft.startedAt ?? Date.now());
    } else {
      if (flow) localStorage.removeItem(draftKey(flow.id));
      setContact(EMPTY_CONTACT);
      setAnswers({});
      setNotes("");
      setStepIndex(0);
      setFurthest(0);
      setStartedAt(Date.now());
    }
    setErrors({});
    setPhase("form");
  };

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goTo = useCallback(
    (index: number) => {
      setDirection(index >= safeIndex ? 1 : -1);
      setErrors({});
      setStepIndex(index);
      setFurthest((f) => Math.max(f, index));
      scrollTop();
    },
    [safeIndex],
  );

  const validateCurrent = () => {
    if (!current) return true;
    let next: Record<string, string> = {};
    if (current.kind === "contact") next = contactErrors(contact) as Record<string, string>;
    if (current.kind === "flow" && current.step) next = stepErrors(current.step, answers, visible);
    if (current.kind === "review" && !consent) next = { consent: "Please confirm so we can get in touch" };
    setErrors(next);
    if (Object.keys(next).length) {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>("[role='alert']")?.parentElement?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      });
      return false;
    }
    return true;
  };

  const next = () => {
    if (!validateCurrent()) return;
    if (safeIndex < steps.length - 1) goTo(safeIndex + 1);
    else void submit();
  };

  const back = () => {
    if (safeIndex > 0) goTo(safeIndex - 1);
    else setPhase("intro");
  };

  const submit = async () => {
    if (!flow || submitting) return;
    if (preview) {
      setSubmitError("Preview mode: submissions are disabled for hidden forms.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    const cleanAnswers = pruneAnswers(flow, answers);
    try {
      const response = await submitBrief({
        flowId: flow.id,
        contact,
        answers: cleanAnswers,
        notes,
        consent,
        startedAt,
        website: honeypot,
      });
      localStorage.removeItem(draftKey(flow.id));
      setResult({ reference: response.reference });
      setPhase("done");
      scrollTop();
      // The brief is already stored; email is best-effort.
      sendBriefEmails({
        flow,
        contact,
        answers: cleanAnswers,
        notes,
        reference: response.reference,
        submissionId: response.id,
      }).catch((error) => console.error("[briefs] Email notification failed", error));
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const setAnswer = (id: string, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setErrors((prev) => {
      if (!prev[id] && !prev[id.replace(/__other$/, "")]) return prev;
      const copy = { ...prev };
      delete copy[id];
      delete copy[id.replace(/__other$/, "")];
      return copy;
    });
  };

  const setContactField = (key: keyof BriefContact, value: string) => {
    setContact((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  // Enter advances (except in textareas, buttons and list inputs with Shift).
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    const target = event.target as HTMLElement;
    if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON" || target.tagName === "A") return;
    event.preventDefault();
    next();
  };

  // ---- Render --------------------------------------------------------------------

  if (phase === "loading") {
    return (
      <Shell>
        <div className="flex min-h-[70vh] items-center justify-center">
          <LoaderCircle className="h-6 w-6 animate-spin text-white/40" />
        </div>
      </Shell>
    );
  }

  if (phase === "error" || !flow) {
    return (
      <Shell>
        <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
          <h1 className="font-display text-4xl font-medium text-white md:text-5xl">This brief isn't available</h1>
          <p className="mt-4 text-white/55">{loadError || "The link may be out of date."}</p>
          <Link
            to="/brief"
            className="mt-10 inline-flex items-center gap-2 rounded-full bg-[#fde3c6] px-6 py-3 text-sm font-semibold text-black transition hover:brightness-105"
          >
            See all briefs <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </Shell>
    );
  }

  if (phase === "intro") {
    const realSteps = flow.steps.length + 2;
    return (
      <Shell preview={preview}>
        <motion.main
          className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-[1100px] flex-col justify-center px-6 pb-20 pt-10 md:px-10"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <p className="font-grotesk text-sm text-white/45">Project brief</p>
          <h1 className="mt-5 max-w-[14ch] font-display text-5xl font-medium leading-[0.95] tracking-tight text-white md:text-7xl lg:text-[96px]">
            {flow.title}
          </h1>
          {flow.description && (
            <p className="mt-8 max-w-[58ch] text-lg leading-relaxed text-white/60 md:text-xl">{flow.description}</p>
          )}

          <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/10 pt-6 text-sm">
            <div>
              <dt className="text-white/40">Time</dt>
              <dd className="mt-1 flex items-center gap-2 font-medium text-white">
                <Clock className="h-4 w-4 text-[#fde3c6]" /> About {flow.estimatedMinutes} minutes
              </dd>
            </div>
            <div>
              <dt className="text-white/40">Steps</dt>
              <dd className="mt-1 font-medium text-white">{realSteps} short steps</dd>
            </div>
            <div>
              <dt className="text-white/40">Progress</dt>
              <dd className="mt-1 font-medium text-white">Saves automatically on this device</dd>
            </div>
          </dl>

          <div className="mt-12 flex flex-wrap items-center gap-4">
            {draft ? (
              <>
                <PrimaryButton onClick={() => start(true)}>
                  Continue where you left off <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
                <button
                  type="button"
                  onClick={() => start(false)}
                  className="rounded-full px-5 py-3.5 text-sm font-medium text-white/60 transition hover:text-white"
                >
                  Start over
                </button>
              </>
            ) : (
              <PrimaryButton onClick={() => start(false)}>
                Start your brief <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
            )}
          </div>
          {draft && (
            <p className="mt-4 text-sm text-white/40">
              Last saved {new Date(draft.savedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          )}
        </motion.main>
      </Shell>
    );
  }

  if (phase === "done" && result) {
    const firstName = contact.name.trim().split(/\s+/)[0];
    return (
      <Shell>
        <motion.main
          className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-[900px] flex-col justify-center px-6 pb-20 pt-10 md:px-10"
          initial={{ opacity: 0, y: 24, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <motion.span
            className="flex h-16 w-16 items-center justify-center rounded-full bg-[#fde3c6]"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
          >
            <Check className="h-8 w-8 text-black" strokeWidth={2.5} />
          </motion.span>
          <h1 className="mt-10 font-display text-5xl font-medium leading-[0.95] tracking-tight text-white md:text-7xl">
            Thank you{firstName ? `, ${firstName}` : ""}.
            <br />
            <span className="text-[#fde3c6]">Your brief is with us.</span>
          </h1>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <span className="text-sm text-white/45">Your reference</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(result.reference).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                });
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-grotesk text-sm font-medium tracking-wide text-white transition hover:border-white/40"
            >
              {result.reference}
              {copied ? <Check className="h-3.5 w-3.5 text-[#fde3c6]" /> : <Copy className="h-3.5 w-3.5 text-white/50" />}
            </button>
          </div>

          <ol className="mt-16 grid gap-8 border-t border-white/10 pt-8 md:grid-cols-3">
            {[
              ["Review", "Our team reads your brief in detail, usually within one business day."],
              ["Follow-up", "We'll get back to you with any questions and a recommended approach."],
              ["Kick-off", "Once everything's agreed, we schedule your kick-off and get to work."],
            ].map(([title, body], i) => (
              <li key={title}>
                <span className="font-grotesk text-sm text-white/35">{pad(i + 1)}</span>
                <h2 className="mt-2 text-lg font-semibold text-white">{title}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-white/55">{body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-14 flex flex-wrap gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full bg-[#fde3c6] px-6 py-3.5 text-sm font-semibold text-black transition hover:brightness-105"
            >
              Back to Brandestiny <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/lets-connect"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white/40"
            >
              Book a call
            </Link>
          </div>
        </motion.main>
      </Shell>
    );
  }

  // ---- Form ---------------------------------------------------------------------
  const isReview = current.kind === "review";
  const stepNumber = safeIndex + 1;

  return (
    <Shell
      preview={preview}
      progress={progress}
      status={
        <span className="flex items-center gap-3 text-xs text-white/45 md:text-sm">
          {savedAt && !preview && (
            <span className="hidden items-center gap-1.5 sm:flex">
              <Check className="h-3.5 w-3.5 text-[#fde3c6]" /> Saved
            </span>
          )}
          <span className="font-grotesk tabular-nums text-white/70">
            {pad(stepNumber)} / {pad(steps.length)}
          </span>
        </span>
      }
    >
      <div ref={topRef} className="mx-auto grid max-w-[1280px] gap-12 px-6 pb-40 pt-10 md:px-10 lg:grid-cols-[260px_1fr] lg:gap-20 lg:pt-16">
        {/* Step rail */}
        <aside className="hidden lg:block">
          <div className="sticky top-28">
            <p className="text-sm font-medium text-white">{flow.title}</p>
            <p className="mt-1 text-sm text-white/40">About {flow.estimatedMinutes} min</p>
            <ol className="mt-8 flex flex-col">
              {steps.map((step, index) => {
                const done = index <= furthest && index !== safeIndex;
                const active = index === safeIndex;
                const reachable = index <= furthest;
                return (
                  <li key={`${step.kind}-${step.title}-${index}`}>
                    <button
                      type="button"
                      disabled={!reachable || active}
                      onClick={() => goTo(index)}
                      className={cn(
                        "group flex w-full items-center gap-3 py-2 text-left text-sm transition-colors",
                        active ? "text-white" : reachable ? "text-white/55 hover:text-white" : "text-white/25",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-grotesk text-[11px] tabular-nums transition-colors",
                          active
                            ? "border-[#fde3c6] bg-[#fde3c6] text-black"
                            : done
                              ? "border-white/25 text-white/70"
                              : "border-white/10",
                        )}
                      >
                        {done && !active ? <Check className="h-3 w-3" /> : index + 1}
                      </span>
                      <span className="truncate">{step.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* Step content */}
        <main className="min-w-0 max-w-[760px]" onKeyDown={onKeyDown}>
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.section
              key={`${current.kind}-${safeIndex}`}
              custom={direction}
              initial={{ opacity: 0, y: direction * 28, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: direction * -18, filter: "blur(6px)" }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <p className="font-grotesk text-sm text-white/40 lg:hidden">{flow.title}</p>
              <h1 className="mt-2 font-display text-4xl font-medium leading-[1] tracking-tight text-white md:text-6xl lg:mt-0">
                {current.kind === "contact" ? "First, a little about you." : isReview ? "Review your brief." : current.title}
              </h1>
              {current.kind === "contact" && (
                <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-white/55">
                  So we know who to get back to. We never share your details.
                </p>
              )}
              {current.kind === "flow" && current.step?.description && (
                <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-white/55">{current.step.description}</p>
              )}
              {isReview && (
                <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-white/55">
                  Check everything looks right. You can jump back to any section to make changes.
                </p>
              )}

              <div className="mt-12">
                {current.kind === "contact" && (
                  <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
                    <ContactInput
                      label="Your name"
                      required
                      autoComplete="name"
                      value={contact.name}
                      error={errors.name}
                      onChange={(v) => setContactField("name", v)}
                      autoFocus
                    />
                    <ContactInput
                      label="Email address"
                      required
                      type="email"
                      autoComplete="email"
                      value={contact.email}
                      error={errors.email}
                      onChange={(v) => setContactField("email", v)}
                    />
                    <ContactInput
                      label="Company or brand"
                      autoComplete="organization"
                      value={contact.company}
                      onChange={(v) => setContactField("company", v)}
                    />
                    <ContactInput
                      label="Phone (optional)"
                      type="tel"
                      autoComplete="tel"
                      value={contact.phone}
                      onChange={(v) => setContactField("phone", v)}
                    />
                  </div>
                )}

                {current.kind === "flow" && current.step && (
                  <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
                    {current.step.fields
                      .filter((field) => visible.has(field.id))
                      .map((field) => (
                        <motion.div
                          key={field.id}
                          className={field.width === "half" ? "md:col-span-1" : "md:col-span-2"}
                          initial={field.showIf ? { opacity: 0, y: 10 } : false}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.35, ease: EASE }}
                        >
                          <BriefField field={field} answers={answers} error={errors[field.id]} onChange={setAnswer} />
                        </motion.div>
                      ))}
                  </div>
                )}

                {isReview && (
                  <ReviewSection
                    flow={flow}
                    steps={steps}
                    contact={contact}
                    answers={answers}
                    visible={visible}
                    onEdit={goTo}
                  />
                )}

                {isReview && (
                  <div className="mt-16 flex flex-col gap-10 border-t border-white/10 pt-12">
                    <div>
                      <label htmlFor="brief-notes" className="text-base font-medium text-white md:text-lg">
                        Anything else we should know?
                      </label>
                      <p className="mt-1.5 text-sm text-white/45">Budget, priorities, links, questions for us… (optional)</p>
                      <textarea
                        id="brief-notes"
                        rows={4}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Type here…"
                        className="mt-4 w-full resize-y rounded-2xl border border-white/12 bg-white/[0.025] px-5 py-4 text-base leading-relaxed text-white placeholder:text-white/25 outline-none transition-colors focus:border-[#fde3c6]/70"
                      />
                    </div>

                    {/* Honeypot: hidden from people, tempting to bots */}
                    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                      <label>
                        Website
                        <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                      </label>
                    </div>

                    <div>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={consent}
                        onClick={() => {
                          setConsent((c) => !c);
                          setErrors((prev) => ({ ...prev, consent: "" }));
                        }}
                        className="flex items-start gap-4 text-left"
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                            consent ? "border-[#fde3c6] bg-[#fde3c6]" : "border-white/35",
                          )}
                        >
                          {consent && <Check className="h-3.5 w-3.5 text-black" strokeWidth={3} />}
                        </span>
                        <span className="text-[15px] leading-relaxed text-white/70">
                          I agree that Brandestiny may store this brief and contact me about my project, in line with the{" "}
                          <Link to="/privacy-policy" target="_blank" className="text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
                            privacy policy
                          </Link>
                          .
                        </span>
                      </button>
                      {errors.consent && (
                        <p role="alert" className="mt-2.5 pl-9 text-sm text-[#ff6b6b]">
                          {errors.consent}
                        </p>
                      )}
                    </div>

                    {submitError && (
                      <p role="alert" className="rounded-2xl border border-[#ff6b6b]/30 bg-[#ff6b6b]/[0.07] px-5 py-4 text-sm text-[#ffb3b3]">
                        {submitError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </motion.section>
          </AnimatePresence>
        </main>
      </div>

      {/* Action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#020202]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-4 md:px-10 lg:grid lg:grid-cols-[260px_1fr] lg:gap-20">
          <div className="hidden lg:block" />
          <div className="flex w-full max-w-[760px] items-center justify-between gap-4">
            <button
              type="button"
              onClick={back}
              className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-medium text-white/60 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <div className="flex items-center gap-5">
              {!isReview && (
                <span className="hidden items-center gap-1.5 text-xs text-white/35 md:flex">
                  press Enter <CornerDownLeft className="h-3 w-3" />
                </span>
              )}
              <PrimaryButton onClick={next} disabled={submitting || (isReview && preview)}>
                {submitting ? (
                  <>
                    Sending <LoaderCircle className="h-4 w-4 animate-spin" />
                  </>
                ) : isReview ? (
                  <>
                    Submit brief <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Continue <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </PrimaryButton>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
};

// ---- Pieces ------------------------------------------------------------------------

const Shell = ({
  children,
  progress,
  status,
  preview,
}: {
  children: React.ReactNode;
  progress?: number;
  status?: React.ReactNode;
  preview?: boolean;
}) => (
  <div className="min-h-screen w-full overflow-x-hidden text-white" style={{ background: "var(--black-2)" }}>
    <CustomCursor />
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#020202]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-[1280px] items-center justify-between px-6 md:px-10">
        <Link to="/" className="flex items-center gap-3" aria-label="Brandestiny home">
          <img src={brandestinyLogo} alt="" className="h-9 w-9 rounded-full object-cover" />
          <span className="hidden font-display text-[15px] font-semibold tracking-tight text-white sm:inline">Brandestiny</span>
        </Link>
        {status ?? (
          <Link to="/brief" className="text-sm text-white/50 transition hover:text-white">
            All briefs
          </Link>
        )}
      </div>
      {progress !== undefined && (
        <div className="h-px w-full bg-white/10">
          <motion.div
            className="h-px origin-left bg-[#fde3c6]"
            initial={false}
            animate={{ scaleX: Math.max(progress, 0.02) }}
            transition={{ duration: 0.6, ease: EASE }}
          />
        </div>
      )}
    </header>
    {preview && (
      <div className="border-b border-[#fde3c6]/20 bg-[#fde3c6]/[0.06]">
        <p className="mx-auto flex max-w-[1280px] items-center gap-2 px-6 py-2.5 text-sm text-[#fde3c6] md:px-10">
          <Eye className="h-4 w-4" /> Preview: this form is hidden from clients and can't be submitted.
        </p>
      </div>
    )}
    {children}
  </div>
);

const PrimaryButton = ({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center gap-2 rounded-full bg-[#fde3c6] px-6 py-3.5 text-sm font-semibold text-black transition-all duration-300 hover:brightness-105 hover:gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde3c6]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:opacity-50 disabled:hover:gap-2"
  >
    {children}
  </button>
);

const ContactInput = ({
  label,
  value,
  onChange,
  error,
  required,
  type = "text",
  autoComplete,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  type?: string;
  autoComplete?: string;
  autoFocus?: boolean;
}) => {
  const id = `contact-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="text-base font-medium text-white md:text-lg">
        {label}
        {required && <span className="ml-1.5 text-[#fde3c6]">*</span>}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        value={value}
        aria-invalid={Boolean(error) || undefined}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type here…"
        className={cn(inputClass, "mt-3")}
      />
      {error && (
        <p role="alert" className="mt-2.5 text-sm text-[#ff6b6b]">
          {error}
        </p>
      )}
    </div>
  );
};

const ReviewSection = ({
  flow,
  steps,
  contact,
  answers,
  visible,
  onEdit,
}: {
  flow: Flow;
  steps: { kind: string; step?: BriefStep; title: string }[];
  contact: BriefContact;
  answers: Answers;
  visible: Set<string>;
  onEdit: (index: number) => void;
}) => (
  <div className="flex flex-col gap-4">
    <ReviewCard title="About you" onEdit={() => onEdit(0)}>
      <ReviewRow label="Name" value={contact.name} />
      <ReviewRow label="Email" value={contact.email} />
      {contact.company && <ReviewRow label="Company" value={contact.company} />}
      {contact.phone && <ReviewRow label="Phone" value={contact.phone} />}
    </ReviewCard>
    {steps.map((entry, index) => {
      if (entry.kind !== "flow" || !entry.step) return null;
      const rows = entry.step.fields
        .filter((field) => field.type !== "info" && visible.has(field.id))
        .map((field) => ({ field, value: formatAnswer(field, answers) }));
      const answered = rows.filter((row) => row.value);
      return (
        <ReviewCard key={entry.step.id} title={entry.step.title} onEdit={() => onEdit(index)}>
          {answered.length ? (
            answered.map(({ field, value }) => <ReviewRow key={field.id} label={field.label} value={value} />)
          ) : (
            <p className="text-sm text-white/35">Skipped</p>
          )}
        </ReviewCard>
      );
    })}
    <p className="sr-only">{flow.title}</p>
  </div>
);

const ReviewCard = ({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) => (
  <section className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 md:p-7">
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/50 transition hover:bg-white/5 hover:text-white"
      >
        <Pencil className="h-3.5 w-3.5" /> Edit
      </button>
    </div>
    <dl className="mt-4 flex flex-col divide-y divide-white/[0.06]">{children}</dl>
  </section>
);

const ReviewRow = ({ label, value }: { label: string; value: string }) => (
  <div className="grid gap-1 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-6">
    <dt className="text-sm leading-relaxed text-white/45">{label}</dt>
    <dd className="whitespace-pre-line text-[15px] leading-relaxed text-white">{value}</dd>
  </div>
);

export default BriefFlow;
