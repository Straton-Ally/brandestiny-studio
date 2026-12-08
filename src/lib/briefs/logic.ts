import type { AnswerValue, Answers, BriefContact, BriefField, BriefFlow, BriefStep } from "./types";
import { OTHER_OPTION, otherKey } from "./types";

// Keep in sync with server/schema.mjs
export const hasValue = (value: AnswerValue | undefined): boolean => {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.some((item) =>
      Array.isArray(item) ? item.some((cell) => String(cell).trim()) : String(item).trim(),
    );
  }
  return true;
};

const matches = (value: AnswerValue | undefined, expected?: string) =>
  Array.isArray(value) ? (value as string[]).includes(expected ?? "") : value === expected;

export const visibleFieldIds = (flow: Pick<BriefFlow, "steps">, answers: Answers) => {
  const visible = new Set<string>();
  for (const step of flow.steps) {
    for (const field of step.fields) {
      const cond = field.showIf;
      if (!cond) {
        visible.add(field.id);
        continue;
      }
      if (!visible.has(cond.field)) continue;
      const source = answers[cond.field];
      const ok =
        cond.op === "notEmpty"
          ? hasValue(source)
          : cond.op === "notEquals"
            ? hasValue(source) && !matches(source, cond.value)
            : matches(source, cond.value);
      if (ok) visible.add(field.id);
    }
  }
  return visible;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isEmail = (value: string) => EMAIL.test(value.trim());

export const fieldError = (field: BriefField, answers: Answers): string | null => {
  const value = answers[field.id];
  if (field.type === "info") return null;
  if (field.required && !hasValue(value)) {
    return field.type === "choice" || field.type === "multi" || field.type === "colors"
      ? "Please choose an option"
      : "This one's required";
  }
  if (typeof value === "string" && value.trim()) {
    if (field.type === "email" && !isEmail(value)) return "Please enter a valid email address";
    if (field.type === "url" && !/^(https?:\/\/)?[^\s.]+\.[^\s]{2,}/i.test(value.trim())) {
      return "Please enter a valid link";
    }
  }
  const includesOther = Array.isArray(value) ? (value as string[]).includes(OTHER_OPTION) : value === OTHER_OPTION;
  if (field.allowOther && includesOther && !hasValue(answers[otherKey(field.id)])) {
    return "Please tell us what “Other” means for you";
  }
  return null;
};

export const stepErrors = (step: BriefStep, answers: Answers, visible: Set<string>) => {
  const errors: Record<string, string> = {};
  for (const field of step.fields) {
    if (!visible.has(field.id)) continue;
    const error = fieldError(field, answers);
    if (error) errors[field.id] = error;
  }
  return errors;
};

export const contactErrors = (contact: BriefContact) => {
  const errors: Partial<Record<keyof BriefContact, string>> = {};
  if (!contact.name.trim()) errors.name = "Please tell us your name";
  if (!contact.email.trim()) errors.email = "We need your email to follow up";
  else if (!isEmail(contact.email)) errors.email = "Please enter a valid email address";
  return errors;
};

/** Human-readable value for review screens, emails and the admin panel. */
export const formatAnswer = (field: BriefField, answers: Answers): string => {
  const value = answers[field.id];
  const other = answers[otherKey(field.id)];
  const withOther = (item: string) =>
    item === OTHER_OPTION && typeof other === "string" && other.trim() ? `Other: ${other.trim()}` : item;
  if (!hasValue(value)) return "";
  if (field.type === "list" && Array.isArray(value)) {
    return (value as string[][])
      .map((row) => (Array.isArray(row) ? row.filter((cell) => cell?.trim()).join(" — ") : String(row)))
      .filter(Boolean)
      .join("\n");
  }
  if (Array.isArray(value)) return (value as string[]).map(withOther).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (field.type === "date") {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? String(value)
      : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }
  return withOther(String(value));
};

/** Drops answers for questions hidden by conditions, so stale branches are never submitted. */
export const pruneAnswers = (flow: BriefFlow, answers: Answers) => {
  const visible = visibleFieldIds(flow, answers);
  const result: Answers = {};
  for (const [key, value] of Object.entries(answers)) {
    const base = key.endsWith("__other") ? key.slice(0, -7) : key;
    if (visible.has(base) && hasValue(value)) result[key] = value;
  }
  return result;
};

export const briefToPlainText = (
  flow: BriefFlow,
  contact: BriefContact,
  answers: Answers,
  notes: string,
) => {
  const visible = visibleFieldIds(flow, answers);
  const lines: string[] = [
    `CLIENT`,
    `Name: ${contact.name}`,
    `Email: ${contact.email}`,
    contact.company ? `Company: ${contact.company}` : "",
    contact.phone ? `Phone: ${contact.phone}` : "",
  ].filter(Boolean);

  for (const step of flow.steps) {
    const rows = step.fields
      .filter((field) => field.type !== "info" && visible.has(field.id))
      .map((field) => [field.label, formatAnswer(field, answers)] as const)
      .filter(([, answer]) => answer);
    if (!rows.length) continue;
    lines.push("", step.title.toUpperCase());
    for (const [label, answer] of rows) lines.push(`${label}`, `→ ${answer.replace(/\n/g, "\n  ")}`);
  }

  if (notes.trim()) lines.push("", "ANYTHING ELSE", notes.trim());
  return lines.join("\n");
};
