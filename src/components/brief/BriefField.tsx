import { useEffect, useId, useRef } from "react";
import { Check, Lock, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AnswerValue, Answers, BriefField as Field, FieldOption } from "@/lib/briefs/types";
import { OTHER_OPTION, otherKey } from "@/lib/briefs/types";

const ACCENT = "#fde3c6";

type Props = {
  field: Field;
  answers: Answers;
  error?: string;
  onChange: (id: string, value: AnswerValue) => void;
};

export const inputClass =
  "w-full border-0 border-b border-white/20 bg-transparent px-0 pb-3 pt-1 text-lg text-white placeholder:text-white/25 outline-none transition-colors duration-300 focus:border-[#fde3c6] md:text-xl";

const AutoTextarea = ({
  value,
  onChange,
  placeholder,
  id,
  invalid,
  describedBy,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id: string;
  invalid?: boolean;
  describedBy?: string;
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 112)}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      id={id}
      rows={3}
      value={value}
      placeholder={placeholder ?? "Type your answer…"}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={(event) => onChange(event.target.value)}
      className="w-full resize-none rounded-2xl border border-white/12 bg-white/[0.025] px-5 py-4 text-base leading-relaxed text-white placeholder:text-white/25 outline-none transition-colors duration-300 focus:border-[#fde3c6]/70 focus:bg-white/[0.04] md:text-[17px]"
    />
  );
};

const OptionMark = ({ selected, multi }: { selected: boolean; multi: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "flex h-5 w-5 shrink-0 items-center justify-center border transition-all duration-300",
      multi ? "rounded-md" : "rounded-full",
      selected ? "border-[#fde3c6] bg-[#fde3c6]" : "border-white/30",
    )}
  >
    {selected &&
      (multi ? (
        <Check className="h-3.5 w-3.5 text-black" strokeWidth={3} />
      ) : (
        <span className="h-2 w-2 rounded-full bg-black" />
      ))}
  </span>
);

const ChoiceField = ({ field, answers, onChange, labelId }: Props & { labelId: string }) => {
  const multi = field.type === "multi";
  const value = answers[field.id];
  const selected = new Set(multi ? ((value as string[]) ?? []) : value ? [value as string] : []);
  const options: FieldOption[] = [...(field.options ?? [])];
  if (field.allowOther) options.push({ label: OTHER_OPTION });
  const compact = options.every((option) => !option.hint && option.label.length <= 16) && options.length <= 8;
  const otherSelected = selected.has(OTHER_OPTION);

  const toggle = (label: string) => {
    if (multi) {
      const next = new Set(selected);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      onChange(field.id, (field.options ?? []).map((o) => o.label).concat(OTHER_OPTION).filter((l) => next.has(l)));
    } else {
      onChange(field.id, selected.has(label) && !field.required ? "" : label);
    }
  };

  return (
    <div>
      <div
        role={multi ? "group" : "radiogroup"}
        aria-labelledby={labelId}
        className={cn(compact ? "flex flex-wrap gap-2.5" : "grid gap-2.5 sm:grid-cols-2")}
      >
        {options.map((option) => {
          const isSelected = selected.has(option.label);
          return (
            <button
              key={option.label}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={isSelected}
              onClick={() => toggle(option.label)}
              className={cn(
                "group flex items-start gap-3.5 border text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde3c6]/60",
                compact ? "rounded-full px-5 py-3" : "rounded-2xl px-5 py-4",
                isSelected
                  ? "border-[#fde3c6]/80 bg-[#fde3c6]/[0.08] text-white"
                  : "border-white/12 bg-white/[0.02] text-white/75 hover:border-white/30 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <span className={cn(compact ? "mt-0" : "mt-0.5")}>
                <OptionMark selected={isSelected} multi={multi} />
              </span>
              <span className="flex flex-col">
                <span className="text-[15px] font-medium leading-snug md:text-base">{option.label}</span>
                {option.hint && <span className="mt-1 text-sm leading-snug text-white/45">{option.hint}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {field.allowOther && otherSelected && (
        <input
          autoFocus
          aria-label={`${field.label}: other`}
          value={(answers[otherKey(field.id)] as string) ?? ""}
          onChange={(event) => onChange(otherKey(field.id), event.target.value)}
          placeholder="Tell us more…"
          className={cn(inputClass, "mt-5")}
        />
      )}
    </div>
  );
};

const ColorField = ({ field, answers, onChange, labelId }: Props & { labelId: string }) => {
  const selected = new Set((answers[field.id] as string[]) ?? []);
  const toggle = (label: string) => {
    const next = new Set(selected);
    if (next.has(label)) next.delete(label);
    else next.add(label);
    onChange(
      field.id,
      (field.options ?? []).map((o) => o.label).filter((l) => next.has(l)),
    );
  };
  return (
    <div role="group" aria-labelledby={labelId} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {(field.options ?? []).map((option) => {
        const isSelected = selected.has(option.label);
        return (
          <button
            key={option.label}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            onClick={() => toggle(option.label)}
            className={cn(
              "flex items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde3c6]/60",
              isSelected
                ? "border-[#fde3c6]/80 bg-[#fde3c6]/[0.08]"
                : "border-white/12 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.04]",
            )}
          >
            <span
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15"
              style={{ background: option.color }}
            >
              {isSelected && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/70">
                  <Check className="h-3 w-3" style={{ color: ACCENT }} strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[15px] font-medium text-white">{option.label}</span>
              {option.hint && <span className="mt-0.5 text-[13px] leading-snug text-white/45">{option.hint}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
};

const ListField = ({ field, answers, onChange, labelId }: Props & { labelId: string }) => {
  const columns = field.columns?.length ? field.columns : ["Item"];
  const stored = (answers[field.id] as string[][]) ?? [];
  const rows = stored.length ? stored : [columns.map(() => ""), columns.map(() => "")];

  const update = (rowIndex: number, colIndex: number, value: string) => {
    const next = rows.map((row) => [...row]);
    next[rowIndex][colIndex] = value;
    onChange(field.id, next);
  };
  const addRow = () => onChange(field.id, [...rows, columns.map(() => "")]);
  const removeRow = (rowIndex: number) => onChange(field.id, rows.filter((_, i) => i !== rowIndex));

  return (
    <div role="group" aria-labelledby={labelId}>
      <div className="hidden gap-6 pb-1 md:flex md:pl-11 md:pr-14">
        {columns.map((column) => (
          <span key={column} className="flex-1 text-xs font-medium text-white/40">
            {column}
          </span>
        ))}
      </div>
      <div className="flex flex-col">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="group flex items-start gap-3 border-b border-white/10 py-1.5 md:gap-6">
            <span className="mt-3.5 w-5 shrink-0 text-xs tabular-nums text-white/25">{String(rowIndex + 1).padStart(2, "0")}</span>
            <div className="flex flex-1 flex-col gap-0 md:flex-row md:gap-6">
              {columns.map((column, colIndex) => (
                <input
                  key={column}
                  aria-label={`${column} ${rowIndex + 1}`}
                  value={row[colIndex] ?? ""}
                  placeholder={column}
                  onChange={(event) => update(rowIndex, colIndex, event.target.value)}
                  className={cn(
                    "w-full flex-1 bg-transparent py-3 text-base text-white placeholder:text-white/25 outline-none md:placeholder:text-transparent md:focus:placeholder:text-white/20",
                    colIndex === 0 ? "font-medium" : "text-white/80",
                  )}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label={`Remove row ${rowIndex + 1}`}
              onClick={() => removeRow(rowIndex)}
              className={cn(
                "mt-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/30 transition-all hover:bg-white/10 hover:text-white md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100",
                rows.length <= 1 && "invisible",
              )}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {rows.length < 50 && (
        <button
          type="button"
          onClick={addRow}
          className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-white/70 transition-colors hover:border-white/40 hover:text-white"
        >
          <Plus className="h-4 w-4" /> Add another
        </button>
      )}
    </div>
  );
};

export const BriefField = ({ field, answers, error, onChange }: Props) => {
  const uid = useId();
  const inputId = `${uid}-input`;
  const labelId = `${uid}-label`;
  const helpId = field.help ? `${uid}-help` : undefined;
  const errorId = error ? `${uid}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;
  const value = answers[field.id];

  if (field.type === "info") {
    return (
      <div className="flex gap-4 rounded-2xl border border-[#fde3c6]/20 bg-[#fde3c6]/[0.05] px-5 py-4">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: ACCENT }} />
        <p className="text-[15px] leading-relaxed text-white/75">{field.label}</p>
      </div>
    );
  }

  const isGroup = field.type === "choice" || field.type === "multi" || field.type === "colors" || field.type === "list";
  const stringValue = typeof value === "string" ? value : "";

  let control: React.ReactNode;
  switch (field.type) {
    case "textarea":
      control = (
        <AutoTextarea
          id={inputId}
          value={stringValue}
          placeholder={field.placeholder}
          invalid={Boolean(error)}
          describedBy={describedBy}
          onChange={(v) => onChange(field.id, v)}
        />
      );
      break;
    case "choice":
    case "multi":
      control = <ChoiceField field={field} answers={answers} onChange={onChange} labelId={labelId} />;
      break;
    case "colors":
      control = <ColorField field={field} answers={answers} onChange={onChange} labelId={labelId} />;
      break;
    case "list":
      control = <ListField field={field} answers={answers} onChange={onChange} labelId={labelId} />;
      break;
    default: {
      const typeMap: Record<string, string> = {
        email: "email",
        phone: "tel",
        url: "url",
        number: "number",
        date: "date",
      };
      control = (
        <input
          id={inputId}
          type={typeMap[field.type] ?? "text"}
          inputMode={field.type === "number" ? "numeric" : undefined}
          autoComplete={field.type === "email" ? "email" : field.type === "phone" ? "tel" : "off"}
          value={stringValue}
          placeholder={field.placeholder ?? (field.type === "date" ? undefined : "Type your answer…")}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(field.id, event.target.value)}
          className={cn(inputClass, field.type === "date" && "[color-scheme:dark]")}
        />
      );
    }
  }

  return (
    <div className={cn("flex flex-col", field.width === "half" ? "md:col-span-1" : "md:col-span-2")}>
      {isGroup ? (
        <p id={labelId} className="text-base font-medium leading-snug text-white md:text-lg">
          {field.label}
          {field.required && <span className="ml-1.5 text-[#fde3c6]">*</span>}
        </p>
      ) : (
        <label id={labelId} htmlFor={inputId} className="text-base font-medium leading-snug text-white md:text-lg">
          {field.label}
          {field.required && <span className="ml-1.5 text-[#fde3c6]">*</span>}
        </label>
      )}
      {field.help && (
        <p id={helpId} className="mt-1.5 text-sm leading-relaxed text-white/45">
          {field.help}
        </p>
      )}
      <div className={cn(isGroup ? "mt-5" : "mt-3")}>{control}</div>
      {error && (
        <p id={errorId} role="alert" className="mt-2.5 text-sm text-[#ff6b6b]">
          {error}
        </p>
      )}
    </div>
  );
};
