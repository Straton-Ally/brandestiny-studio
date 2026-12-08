import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  GitBranch,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { adminApi } from "@/lib/briefs/api";
import { FLOW_ICONS } from "@/lib/briefs/icons";
import type { BriefField, BriefFlow, BriefStep, ConditionOp, FieldType } from "@/lib/briefs/types";
import { Panel, fieldClass, ghostButton, iconButton, primaryButton, selectClass, textareaClass } from "./ui";

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: "text", label: "Short answer" },
  { value: "textarea", label: "Long answer" },
  { value: "choice", label: "Single choice" },
  { value: "multi", label: "Multiple choice" },
  { value: "colors", label: "Colour picker" },
  { value: "list", label: "List / table rows" },
  { value: "url", label: "Link" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "info", label: "Note (no answer)" },
];
const OPTION_TYPES = new Set<FieldType>(["choice", "multi", "colors"]);
const CONDITION_LABELS: Record<ConditionOp, string> = {
  equals: "is",
  notEquals: "is not",
  includes: "includes",
  notEmpty: "is answered",
};
const DEFAULT_CATEGORIES = ["Design", "Development", "Content", "Marketing", "Other"];

const DEFAULT_COLORS = [
  { label: "Blue", color: "#2F6FED" },
  { label: "Red", color: "#E5383B" },
  { label: "Green", color: "#2BA84A" },
  { label: "Black", color: "#111111" },
  { label: "White", color: "#FFFFFF" },
];

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

const camelId = (label: string, taken: Set<string>) => {
  const words = label
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 4);
  let base = words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
  if (!/^[A-Za-z]/.test(base)) base = `q${base}`;
  base = base.slice(0, 40) || "question";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}${n}`;
  return id;
};

const newFlow = (): BriefFlow => ({
  id: "",
  title: "",
  tagline: "",
  description: "",
  category: "Design",
  icon: "sparkles",
  estimatedMinutes: 5,
  published: false,
  steps: [{ id: "step1", title: "Your project", fields: [{ id: "overview", type: "textarea", label: "Tell us about your project", required: true }] }],
});

const AdminFlowEditor = ({ isNew = false }: { isNew?: boolean }) => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "flow", id],
    queryFn: () => adminApi.flow(id),
    enabled: !isNew,
  });

  const [draft, setDraft] = useState<BriefFlow | null>(isNew ? newFlow() : null);
  const [saved, setSaved] = useState("");
  const [activeStep, setActiveStep] = useState(0);
  const [openField, setOpenField] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (query.data && !isNew) {
      setDraft(query.data.flow);
      setSaved(JSON.stringify(query.data.flow));
    }
  }, [query.data, isNew]);

  const dirty = draft ? JSON.stringify(draft) !== saved : false;
  const categories = query.data?.meta.categories ?? DEFAULT_CATEGORIES;
  const icons = query.data?.meta.icons ?? Object.keys(FLOW_ICONS);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const save = useMutation({
    mutationFn: (flow: BriefFlow) => (isNew ? adminApi.createFlow(flow) : adminApi.saveFlow(flow)),
    onSuccess: ({ flow }) => {
      setError("");
      setDraft(flow);
      setSaved(JSON.stringify(flow));
      queryClient.setQueryData(["admin", "flow", flow.id], (old: unknown) =>
        old ? { ...(old as object), flow } : old,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "flows"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      toast.success("Form saved");
      if (isNew) navigate(`/admin/forms/${flow.id}`, { replace: true });
    },
    onError: (e: Error) => {
      setError(e.message);
      toast.error(e.message);
    },
  });

  const allFieldIds = useMemo(
    () => new Set(draft?.steps.flatMap((s) => s.fields.map((f) => f.id)) ?? []),
    [draft],
  );

  if (!draft) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        {query.isError ? (
          <p className="text-white/60">{(query.error as Error).message}</p>
        ) : (
          <LoaderCircle className="h-5 w-5 animate-spin text-white/40" />
        )}
      </div>
    );
  }

  const step = draft.steps[Math.min(activeStep, draft.steps.length - 1)];
  const stepIndex = draft.steps.indexOf(step);

  // ---- Mutators ----------------------------------------------------------------------
  const patchFlow = (patch: Partial<BriefFlow>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setSteps = (fn: (steps: BriefStep[]) => BriefStep[]) =>
    setDraft((d) => (d ? { ...d, steps: fn(d.steps.map((s) => ({ ...s, fields: [...s.fields] }))) } : d));
  const patchStep = (patch: Partial<BriefStep>) =>
    setSteps((steps) => steps.map((s, i) => (i === stepIndex ? { ...s, ...patch } : s)));
  const patchField = (fieldId: string, patch: Partial<BriefField>) =>
    setSteps((steps) =>
      steps.map((s, i) =>
        i === stepIndex
          ? {
              ...s,
              fields: s.fields.map((f) => {
                if (f.id !== fieldId) return f;
                const next = { ...f, ...patch };
                for (const key of Object.keys(patch) as (keyof BriefField)[]) {
                  if (patch[key] === undefined) delete next[key];
                }
                return next;
              }),
            }
          : s,
      ),
    );

  const addStep = () => {
    const ids = new Set(draft.steps.map((s) => s.id));
    let n = draft.steps.length + 1;
    while (ids.has(`step${n}`)) n++;
    setSteps((steps) => [...steps, { id: `step${n}`, title: "New step", fields: [] }]);
    setActiveStep(draft.steps.length);
  };

  const moveStep = (delta: number) => {
    setSteps((steps) => {
      const [item] = steps.splice(stepIndex, 1);
      steps.splice(stepIndex + delta, 0, item);
      return steps;
    });
    setActiveStep(stepIndex + delta);
  };

  const removeStep = () => {
    if (draft.steps.length <= 1) return toast.error("A form needs at least one step");
    const removedIds = new Set(step.fields.map((f) => f.id));
    const dependents = draft.steps.flatMap((s) => s.fields).filter((f) => f.showIf && removedIds.has(f.showIf.field));
    if (!window.confirm(`Delete the step “${step.title}” and its ${step.fields.length} questions?`)) return;
    setSteps((steps) =>
      steps
        .filter((_, i) => i !== stepIndex)
        .map((s) => ({
          ...s,
          fields: s.fields.map((f) => (dependents.includes(f) ? { ...f, showIf: undefined } : f)),
        })),
    );
    setActiveStep(Math.max(0, stepIndex - 1));
  };

  const addField = (type: FieldType = "text") => {
    const id = camelId("New question", allFieldIds);
    const field: BriefField = { id, type, label: "New question" };
    if (OPTION_TYPES.has(type)) field.options = type === "colors" ? DEFAULT_COLORS : [{ label: "Option 1" }, { label: "Option 2" }];
    setSteps((steps) => steps.map((s, i) => (i === stepIndex ? { ...s, fields: [...s.fields, field] } : s)));
    setOpenField(id);
  };

  const moveField = (index: number, delta: number) =>
    setSteps((steps) =>
      steps.map((s, i) => {
        if (i !== stepIndex) return s;
        const fields = [...s.fields];
        const [item] = fields.splice(index, 1);
        fields.splice(index + delta, 0, item);
        return { ...s, fields };
      }),
    );

  const duplicateField = (field: BriefField) => {
    const copy = { ...field, id: camelId(field.label, allFieldIds), label: `${field.label} (copy)` };
    setSteps((steps) =>
      steps.map((s, i) => {
        if (i !== stepIndex) return s;
        const index = s.fields.findIndex((f) => f.id === field.id);
        const fields = [...s.fields];
        fields.splice(index + 1, 0, copy);
        return { ...s, fields };
      }),
    );
    setOpenField(copy.id);
  };

  const removeField = (field: BriefField) => {
    const dependents = draft.steps.flatMap((s) => s.fields).filter((f) => f.showIf?.field === field.id);
    if (
      dependents.length &&
      !window.confirm(`${dependents.length} question(s) only show based on this one. Their condition will be removed. Continue?`)
    )
      return;
    setSteps((steps) =>
      steps.map((s) => ({
        ...s,
        fields: s.fields
          .filter((f) => f.id !== field.id)
          .map((f) => (f.showIf?.field === field.id ? { ...f, showIf: undefined } : f)),
      })),
    );
  };

  // Questions that come before a given field (conditions may only reference earlier questions).
  const earlierFields = (fieldId: string) => {
    const result: BriefField[] = [];
    for (const s of draft.steps) {
      for (const f of s.fields) {
        if (f.id === fieldId) return result;
        if (f.type !== "info") result.push(f);
      }
    }
    return result;
  };

  const handleSave = () => {
    // Give newly added questions a readable ID based on their wording (used in CSV exports).
    const taken = new Set(allFieldIds);
    const renamed = new Map<string, string>();
    for (const s of draft.steps) {
      for (const f of s.fields) {
        if (/^newQuestion\d*$/.test(f.id) && f.label.trim() && f.label !== "New question") {
          taken.delete(f.id);
          const next = camelId(f.label, taken);
          taken.add(next);
          renamed.set(f.id, next);
        }
      }
    }
    const flow: BriefFlow = {
      ...draft,
      id: isNew ? slugify(draft.id || draft.title) : draft.id,
      steps: draft.steps.map((s) => ({
        ...s,
        fields: s.fields.map((f) => ({
          ...f,
          id: renamed.get(f.id) ?? f.id,
          ...(f.showIf ? { showIf: { ...f.showIf, field: renamed.get(f.showIf.field) ?? f.showIf.field } } : {}),
        })),
      })),
    };
    if (openField && renamed.has(openField)) setOpenField(renamed.get(openField)!);
    save.mutate(flow);
  };

  return (
    <div className="pb-24">
      <Link
        to="/admin/forms"
        onClick={(event) => {
          if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) event.preventDefault();
        }}
        className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Forms
      </Link>

      {/* Sticky save bar */}
      <div className="sticky top-0 z-20 -mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#050505]/90 px-5 py-4 backdrop-blur md:-mx-10 md:px-10">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-medium tracking-tight md:text-3xl">
            {draft.title || (isNew ? "New form" : "Untitled form")}
          </h1>
          <p className="mt-0.5 text-xs text-white/40">
            {dirty ? <span className="text-[#fde3c6]">Unsaved changes</span> : isNew ? "Not saved yet" : "All changes saved"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="mr-2 flex items-center gap-2.5 text-sm text-white/60">
            {draft.published ? "Live" : "Hidden"}
            <Switch
              checked={draft.published}
              onCheckedChange={(published) => patchFlow({ published })}
              className="data-[state=checked]:bg-[#fde3c6]"
            />
          </label>
          {!isNew && (
            <a href={`/brief/${draft.id}`} target="_blank" rel="noreferrer" className={ghostButton} title="Preview the saved version">
              <ExternalLink /> Preview
            </a>
          )}
          <button type="button" onClick={handleSave} disabled={(!dirty && !isNew) || save.isPending} className={primaryButton}>
            {save.isPending ? <LoaderCircle className="animate-spin" /> : null} Save
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      {/* Form settings */}
      <Panel className="mt-6 p-5 md:p-6">
        <h2 className="text-sm font-semibold">Form settings</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Title">
            <input
              className={fieldClass}
              value={draft.title}
              onChange={(e) => patchFlow({ title: e.target.value, ...(isNew ? { id: slugify(e.target.value) } : {}) })}
            />
          </Field>
          <Field label="Link" hint={isNew ? "Lowercase letters, numbers and dashes" : "Can't be changed after creation"}>
            <div className="flex items-center rounded-xl border border-white/12 bg-white/[0.03] pl-3.5 text-sm">
              <span className="whitespace-nowrap text-white/35">/brief/</span>
              <input
                className="h-10 w-full bg-transparent pr-3 text-white outline-none disabled:text-white/50"
                value={draft.id}
                disabled={!isNew}
                onChange={(e) => patchFlow({ id: slugify(e.target.value) })}
              />
            </div>
          </Field>
          <Field label="Tagline" hint="Shown on the briefs page" className="md:col-span-2">
            <input className={fieldClass} value={draft.tagline} onChange={(e) => patchFlow({ tagline: e.target.value })} />
          </Field>
          <Field label="Introduction" hint="Shown before the client starts" className="md:col-span-2">
            <textarea
              rows={3}
              className={textareaClass}
              value={draft.description}
              onChange={(e) => patchFlow({ description: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-3 gap-4 md:col-span-2">
            <Field label="Category">
              <select className={selectClass} value={draft.category} onChange={(e) => patchFlow({ category: e.target.value })}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Icon">
              <select className={selectClass} value={draft.icon} onChange={(e) => patchFlow({ icon: e.target.value })}>
                {icons.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon.replace(/-/g, " ")}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Minutes to complete">
              <input
                type="number"
                min={1}
                max={120}
                className={fieldClass}
                value={draft.estimatedMinutes}
                onChange={(e) => patchFlow({ estimatedMinutes: Number(e.target.value) })}
              />
            </Field>
          </div>
        </div>
      </Panel>

      {/* Steps + questions */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Panel className="self-start p-3 lg:sticky lg:top-28">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <h2 className="text-xs font-medium text-white/40">Steps</h2>
            <span className="text-xs text-white/30">+ “About you” &amp; review</span>
          </div>
          <ol className="flex flex-col gap-0.5">
            {draft.steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveStep(i);
                    setOpenField(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition",
                    i === stepIndex ? "bg-white/[0.07] text-white" : "text-white/55 hover:bg-white/[0.03] hover:text-white",
                  )}
                >
                  <span className="w-5 shrink-0 font-grotesk text-xs tabular-nums text-white/35">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1 truncate">{s.title || "Untitled step"}</span>
                  <span className="text-xs tabular-nums text-white/30">{s.fields.length}</span>
                </button>
              </li>
            ))}
          </ol>
          <button type="button" onClick={addStep} className={cn(ghostButton, "mt-3 h-9 w-full rounded-xl")}>
            <Plus /> Add step
          </button>
        </Panel>

        <div className="min-w-0">
          <Panel className="p-5 md:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="grid flex-1 gap-4">
                <Field label={`Step ${stepIndex + 1} title`}>
                  <input className={fieldClass} value={step.title} onChange={(e) => patchStep({ title: e.target.value })} />
                </Field>
                <Field label="Description (optional)">
                  <input
                    className={fieldClass}
                    value={step.description ?? ""}
                    onChange={(e) => patchStep({ description: e.target.value || undefined })}
                  />
                </Field>
              </div>
              <div className="flex flex-col gap-1 pt-6">
                <button type="button" className={iconButton} disabled={stepIndex === 0} onClick={() => moveStep(-1)} aria-label="Move step up">
                  <ChevronUp />
                </button>
                <button
                  type="button"
                  className={iconButton}
                  disabled={stepIndex === draft.steps.length - 1}
                  onClick={() => moveStep(1)}
                  aria-label="Move step down"
                >
                  <ChevronDown />
                </button>
                <button type="button" className={cn(iconButton, "hover:text-red-300")} onClick={removeStep} aria-label="Delete step">
                  <Trash2 />
                </button>
              </div>
            </div>
          </Panel>

          <div className="mt-4 flex flex-col gap-3">
            {step.fields.length === 0 && (
              <p className="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center text-sm text-white/40">
                No questions in this step yet.
              </p>
            )}
            {step.fields.map((field, index) => (
              <FieldEditor
                key={field.id}
                field={field}
                open={openField === field.id}
                onToggle={() => setOpenField(openField === field.id ? null : field.id)}
                onChange={(patch) => patchField(field.id, patch)}
                onMove={(delta) => moveField(index, delta)}
                canMoveUp={index > 0}
                canMoveDown={index < step.fields.length - 1}
                onDuplicate={() => duplicateField(field)}
                onRemove={() => removeField(field)}
                earlier={earlierFields(field.id)}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => addField("text")} className={ghostButton}>
              <Plus /> Add question
            </button>
            <button type="button" onClick={() => addField("choice")} className={ghostButton}>
              <Plus /> Add choice question
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Field editor ------------------------------------------------------------------------------

const FieldEditor = ({
  field,
  open,
  onToggle,
  onChange,
  onMove,
  canMoveUp,
  canMoveDown,
  onDuplicate,
  onRemove,
  earlier,
}: {
  field: BriefField;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<BriefField>) => void;
  onMove: (delta: number) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onDuplicate: () => void;
  onRemove: () => void;
  earlier: BriefField[];
}) => {
  const typeLabel = FIELD_TYPES.find((t) => t.value === field.type)?.label ?? field.type;
  const source = field.showIf ? earlier.find((f) => f.id === field.showIf?.field) : undefined;

  const changeType = (type: FieldType) => {
    const patch: Partial<BriefField> = { type };
    if (OPTION_TYPES.has(type) && !field.options?.length) {
      patch.options = type === "colors" ? DEFAULT_COLORS : [{ label: "Option 1" }, { label: "Option 2" }];
    }
    if (!OPTION_TYPES.has(type)) {
      patch.options = undefined;
      patch.allowOther = undefined;
    }
    if (type === "list" && !field.columns?.length) patch.columns = ["Item", "Notes"];
    if (type !== "list") patch.columns = undefined;
    if (type === "info") patch.required = undefined;
    onChange(patch);
  };

  return (
    <Panel className={cn("transition-colors", open && "border-white/20 bg-white/[0.035]")}>
      <div className="flex items-center gap-2 px-3 py-3 md:px-4">
        <div className="flex flex-col">
          <button type="button" className={cn(iconButton, "h-5 w-6")} disabled={!canMoveUp} onClick={() => onMove(-1)} aria-label="Move question up">
            <ChevronUp />
          </button>
          <button type="button" className={cn(iconButton, "h-5 w-6")} disabled={!canMoveDown} onClick={() => onMove(1)} aria-label="Move question down">
            <ChevronDown />
          </button>
        </div>
        <button type="button" onClick={onToggle} className="min-w-0 flex-1 text-left" aria-expanded={open}>
          <p className="truncate text-sm font-medium text-white">
            {field.label || "Untitled question"}
            {field.required && <span className="ml-1 text-[#fde3c6]">*</span>}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-white/40">
            {typeLabel}
            {field.showIf && (
              <>
                <span>·</span>
                <GitBranch className="h-3 w-3" /> only if “{source?.label ?? field.showIf.field}” {CONDITION_LABELS[field.showIf.op]}
                {field.showIf.value ? ` “${field.showIf.value}”` : ""}
              </>
            )}
          </p>
        </button>
        <button type="button" className={iconButton} onClick={onDuplicate} title="Duplicate question">
          <Copy />
        </button>
        <button type="button" className={cn(iconButton, "hover:text-red-300")} onClick={onRemove} title="Delete question">
          <Trash2 />
        </button>
      </div>

      {open && (
        <div className="grid gap-4 border-t border-white/[0.08] px-4 py-5 md:grid-cols-2 md:px-5">
          <Field label="Question" className="md:col-span-2">
            <input className={fieldClass} value={field.label} onChange={(e) => onChange({ label: e.target.value })} autoFocus />
          </Field>
          <Field label="Answer type">
            <select className={selectClass} value={field.type} onChange={(e) => changeType(e.target.value as FieldType)}>
              {FIELD_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Layout">
            <select
              className={selectClass}
              value={field.width ?? "full"}
              onChange={(e) => onChange({ width: e.target.value === "half" ? "half" : undefined })}
            >
              <option value="full">Full width</option>
              <option value="half">Half width (pairs side by side)</option>
            </select>
          </Field>
          {field.type !== "info" && (
            <>
              <Field label="Help text (optional)" className="md:col-span-2">
                <input className={fieldClass} value={field.help ?? ""} onChange={(e) => onChange({ help: e.target.value || undefined })} />
              </Field>
              {!OPTION_TYPES.has(field.type) && field.type !== "list" && field.type !== "date" && (
                <Field label="Placeholder (optional)">
                  <input
                    className={fieldClass}
                    value={field.placeholder ?? ""}
                    onChange={(e) => onChange({ placeholder: e.target.value || undefined })}
                  />
                </Field>
              )}
              <Field label="Question ID" hint="Set automatically from the question when saved">
                <p className="flex h-10 items-center rounded-xl border border-white/[0.06] px-3.5 font-mono text-xs text-white/45">{field.id}</p>
              </Field>
              <div className="flex items-center gap-6 md:col-span-2">
                <label className="flex items-center gap-2.5 text-sm text-white/70">
                  <Switch
                    checked={Boolean(field.required)}
                    onCheckedChange={(required) => onChange({ required: required || undefined })}
                    className="data-[state=checked]:bg-[#fde3c6]"
                  />
                  Required
                </label>
                {(field.type === "choice" || field.type === "multi") && (
                  <label className="flex items-center gap-2.5 text-sm text-white/70">
                    <Switch
                      checked={Boolean(field.allowOther)}
                      onCheckedChange={(allowOther) => onChange({ allowOther: allowOther || undefined })}
                      className="data-[state=checked]:bg-[#fde3c6]"
                    />
                    Add “Other” with a text box
                  </label>
                )}
              </div>
            </>
          )}

          {OPTION_TYPES.has(field.type) && (
            <OptionsEditor field={field} onChange={(options) => onChange({ options })} />
          )}

          {field.type === "list" && (
            <Field label="Columns" hint="Up to 3, e.g. “Website” and “What you like about it”" className="md:col-span-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                {[0, 1, 2].map((i) => (
                  <input
                    key={i}
                    className={fieldClass}
                    placeholder={i === 0 ? "Column 1" : `Column ${i + 1} (optional)`}
                    value={field.columns?.[i] ?? ""}
                    onChange={(e) => {
                      const columns = [...(field.columns ?? [])];
                      columns[i] = e.target.value;
                      onChange({ columns: columns.map((c) => c ?? "") });
                    }}
                  />
                ))}
              </div>
            </Field>
          )}

          <ConditionEditor field={field} earlier={earlier} onChange={(showIf) => onChange({ showIf })} />
        </div>
      )}
    </Panel>
  );
};

const OptionsEditor = ({ field, onChange }: { field: BriefField; onChange: (options: BriefField["options"]) => void }) => {
  const options = field.options ?? [];
  const isColor = field.type === "colors";
  const update = (index: number, patch: Partial<{ label: string; hint?: string; color?: string }>) =>
    onChange(options.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  const move = (index: number, delta: number) => {
    const next = [...options];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onChange(next);
  };
  return (
    <div className="md:col-span-2">
      <p className="text-xs font-medium text-white/50">Options</p>
      <div className="mt-2 flex flex-col gap-2">
        {options.map((option, index) => (
          <div key={index} className="flex items-center gap-2">
            {isColor && (
              <input
                type="color"
                value={option.color ?? "#888888"}
                onChange={(e) => update(index, { color: e.target.value.toUpperCase() })}
                className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-white/12 bg-transparent p-1"
                aria-label={`Colour for ${option.label}`}
              />
            )}
            <input
              className={cn(fieldClass, "flex-[2]")}
              value={option.label}
              placeholder={`Option ${index + 1}`}
              onChange={(e) => update(index, { label: e.target.value })}
            />
            <input
              className={cn(fieldClass, "flex-[3]")}
              value={option.hint ?? ""}
              placeholder="Short description (optional)"
              onChange={(e) => update(index, { hint: e.target.value || undefined })}
            />
            <button type="button" className={iconButton} disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move option up">
              <ChevronUp />
            </button>
            <button
              type="button"
              className={iconButton}
              disabled={options.length <= 1}
              onClick={() => onChange(options.filter((_, i) => i !== index))}
              aria-label="Remove option"
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() =>
          onChange([...options, isColor ? { label: `Colour ${options.length + 1}`, color: "#888888" } : { label: `Option ${options.length + 1}` }])
        }
        className="mt-2 inline-flex items-center gap-1.5 text-sm text-white/55 hover:text-white"
      >
        <Plus className="h-4 w-4" /> Add option
      </button>
    </div>
  );
};

const ConditionEditor = ({
  field,
  earlier,
  onChange,
}: {
  field: BriefField;
  earlier: BriefField[];
  onChange: (showIf: BriefField["showIf"]) => void;
}) => {
  const cond = field.showIf;
  const source = cond ? earlier.find((f) => f.id === cond.field) : undefined;
  const sourceHasOptions = source && OPTION_TYPES.has(source.type);
  const sourceOptions = source ? [...(source.options ?? []).map((o) => o.label), ...(source.allowOther ? ["Other"] : [])] : [];

  return (
    <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4 md:col-span-2">
      <label className="flex items-center gap-2.5 text-sm text-white/70">
        <Switch
          checked={Boolean(cond)}
          disabled={!earlier.length}
          onCheckedChange={(on) => {
            if (!on) return onChange(undefined);
            const withOptions = earlier.filter((f) => OPTION_TYPES.has(f.type));
            const first = withOptions[withOptions.length - 1] ?? earlier[earlier.length - 1];
            onChange({
              field: first.id,
              op: OPTION_TYPES.has(first.type) ? "equals" : "notEmpty",
              value: first.options?.[0]?.label,
            });
          }}
          className="data-[state=checked]:bg-[#fde3c6]"
        />
        Only show this question based on an earlier answer
      </label>
      {!earlier.length && <p className="mt-2 text-xs text-white/35">Add a question before this one to use conditions.</p>}
      {cond && (
        <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)]">
          <select
            className={selectClass}
            value={cond.field}
            onChange={(e) => {
              const next = earlier.find((f) => f.id === e.target.value)!;
              const hasOptions = OPTION_TYPES.has(next.type);
              onChange({ field: next.id, op: hasOptions ? "equals" : "notEmpty", value: next.options?.[0]?.label });
            }}
            aria-label="Earlier question"
          >
            {earlier.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={cond.op}
            onChange={(e) => {
              const op = e.target.value as ConditionOp;
              onChange({ field: cond.field, op, value: op === "notEmpty" ? undefined : cond.value ?? sourceOptions[0] ?? "" });
            }}
            aria-label="Condition"
          >
            {(sourceHasOptions ? (["equals", "notEquals", "notEmpty"] as ConditionOp[]) : (["notEmpty", "equals"] as ConditionOp[])).map((op) => (
              <option key={op} value={op}>
                {source?.type === "multi" || source?.type === "colors" ? (op === "equals" ? "includes" : op === "notEquals" ? "doesn't include" : CONDITION_LABELS[op]) : CONDITION_LABELS[op]}
              </option>
            ))}
          </select>
          {cond.op !== "notEmpty" &&
            (sourceHasOptions ? (
              <select
                className={selectClass}
                value={cond.value ?? ""}
                onChange={(e) => onChange({ ...cond, value: e.target.value })}
                aria-label="Answer"
              >
                {sourceOptions.map((label) => (
                  <option key={label}>{label}</option>
                ))}
              </select>
            ) : (
              <input
                className={fieldClass}
                value={cond.value ?? ""}
                placeholder="Exact answer"
                onChange={(e) => onChange({ ...cond, value: e.target.value })}
              />
            ))}
        </div>
      )}
    </div>
  );
};

const Field = ({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <label className={cn("flex flex-col gap-1.5", className)}>
    <span className="text-xs font-medium text-white/50">
      {label}
      {hint && <span className="ml-1.5 font-normal text-white/30">· {hint}</span>}
    </span>
    {children}
  </label>
);

export default AdminFlowEditor;
