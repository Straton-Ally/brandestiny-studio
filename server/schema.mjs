// Flow definition + submission validation. Mirrors src/lib/briefs/types.ts and logic.ts.

export const FIELD_TYPES = new Set([
  "text",
  "textarea",
  "email",
  "phone",
  "url",
  "number",
  "date",
  "choice",
  "multi",
  "colors",
  "list",
  "info",
]);
const OPTION_TYPES = new Set(["choice", "multi", "colors"]);
const CONDITION_OPS = new Set(["equals", "notEquals", "includes", "notEmpty"]);
export const CATEGORIES = ["Design", "Development", "Content", "Marketing", "Other"];
export const ICONS = [
  "globe",
  "smartphone",
  "pen-tool",
  "newspaper",
  "book-open",
  "file-text",
  "briefcase",
  "search",
  "megaphone",
  "messages-square",
  "palette",
  "layout",
  "sparkles",
  "shopping-bag",
  "video",
  "code",
];

const SLUG = /^[a-z0-9][a-z0-9-]{1,47}$/;
const FIELD_ID = /^[A-Za-z][A-Za-z0-9_]{0,47}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

const fail = (message) => {
  throw new ValidationError(message);
};

const str = (value, label, { max = 500, required = false } = {}) => {
  if (value === undefined || value === null || value === "") {
    if (required) fail(`${label} is required`);
    return undefined;
  }
  if (typeof value !== "string") fail(`${label} must be text`);
  const trimmed = value.trim();
  if (required && !trimmed) fail(`${label} is required`);
  if (trimmed.length > max) fail(`${label} is too long (max ${max} characters)`);
  return trimmed || undefined;
};

/** Validates and normalises a flow definition coming from the admin panel. */
export const normalizeFlow = (input) => {
  if (!input || typeof input !== "object") fail("Flow definition is missing");

  const id = str(input.id, "Form ID", { max: 48, required: true });
  if (!SLUG.test(id)) fail("Form ID may only contain lowercase letters, numbers and dashes");

  const flow = {
    id,
    title: str(input.title, "Title", { max: 120, required: true }),
    tagline: str(input.tagline, "Tagline", { max: 200 }) ?? "",
    description: str(input.description, "Description", { max: 1200 }) ?? "",
    category: CATEGORIES.includes(input.category) ? input.category : "Other",
    icon: ICONS.includes(input.icon) ? input.icon : "sparkles",
    estimatedMinutes: Math.min(Math.max(Math.round(Number(input.estimatedMinutes) || 5), 1), 120),
    published: Boolean(input.published),
    steps: [],
  };

  if (!Array.isArray(input.steps) || input.steps.length === 0) fail("A form needs at least one step");
  if (input.steps.length > 30) fail("A form can have at most 30 steps");

  const stepIds = new Set();
  const fieldIds = new Set();

  input.steps.forEach((rawStep, stepIndex) => {
    const where = `Step ${stepIndex + 1}`;
    if (!rawStep || typeof rawStep !== "object") fail(`${where} is invalid`);
    const stepId = str(rawStep.id, `${where} ID`, { max: 48, required: true });
    if (!FIELD_ID.test(stepId) && !SLUG.test(stepId)) fail(`${where} has an invalid ID`);
    if (stepIds.has(stepId)) fail(`Duplicate step ID "${stepId}"`);
    stepIds.add(stepId);

    const step = {
      id: stepId,
      title: str(rawStep.title, `${where} title`, { max: 120, required: true }),
      description: str(rawStep.description, `${where} description`, { max: 600 }),
      fields: [],
    };

    const rawFields = Array.isArray(rawStep.fields) ? rawStep.fields : [];
    if (rawFields.length > 40) fail(`${where} has too many questions (max 40)`);

    rawFields.forEach((rawField, fieldIndex) => {
      const fwhere = `${where}, question ${fieldIndex + 1}`;
      if (!rawField || typeof rawField !== "object") fail(`${fwhere} is invalid`);
      const fieldId = str(rawField.id, `${fwhere} ID`, { max: 48, required: true });
      if (!FIELD_ID.test(fieldId)) fail(`${fwhere}: ID must start with a letter and use only letters, numbers and _`);
      if (fieldIds.has(fieldId)) fail(`Duplicate question ID "${fieldId}"`);
      if (!FIELD_TYPES.has(rawField.type)) fail(`${fwhere} has an unknown type`);

      const field = {
        id: fieldId,
        type: rawField.type,
        label: str(rawField.label, `${fwhere} label`, { max: 300, required: true }),
        help: str(rawField.help, `${fwhere} help text`, { max: 600 }),
        placeholder: str(rawField.placeholder, `${fwhere} placeholder`, { max: 200 }),
        required: rawField.type === "info" ? false : Boolean(rawField.required),
        width: rawField.width === "half" ? "half" : undefined,
      };

      if (OPTION_TYPES.has(field.type)) {
        if (!Array.isArray(rawField.options) || rawField.options.length === 0) fail(`${fwhere} needs at least one option`);
        if (rawField.options.length > 60) fail(`${fwhere} has too many options`);
        const seen = new Set();
        field.options = rawField.options.map((rawOption, optionIndex) => {
          const label = str(rawOption?.label, `${fwhere}, option ${optionIndex + 1}`, { max: 200, required: true });
          if (seen.has(label)) fail(`${fwhere} has a duplicate option "${label}"`);
          seen.add(label);
          const option = { label };
          const hint = str(rawOption?.hint, `${fwhere}, option hint`, { max: 300 });
          if (hint) option.hint = hint;
          if (field.type === "colors") {
            option.color = HEX.test(rawOption?.color ?? "") ? rawOption.color : "#888888";
          }
          return option;
        });
        field.allowOther = field.type !== "colors" && Boolean(rawField.allowOther);
      }

      if (field.type === "list") {
        const columns = Array.isArray(rawField.columns) ? rawField.columns : [];
        const cleaned = columns
          .slice(0, 3)
          .map((column, i) => str(column, `${fwhere}, column ${i + 1}`, { max: 80 }))
          .filter(Boolean);
        field.columns = cleaned.length ? cleaned : ["Item"];
      }

      if (rawField.showIf) {
        const cond = rawField.showIf;
        if (!fieldIds.has(cond.field)) fail(`${fwhere}: condition must refer to an earlier question`);
        if (!CONDITION_OPS.has(cond.op)) fail(`${fwhere}: unknown condition`);
        field.showIf = { field: cond.field, op: cond.op };
        if (cond.op !== "notEmpty") field.showIf.value = str(cond.value, `${fwhere} condition value`, { max: 200, required: true });
      }

      for (const key of Object.keys(field)) if (field[key] === undefined) delete field[key];
      fieldIds.add(fieldId);
      step.fields.push(field);
    });

    if (step.description === undefined) delete step.description;
    flow.steps.push(step);
  });

  return flow;
};

// ---------------------------------------------------------------------------
// Visibility (keep in sync with src/lib/briefs/logic.ts)
// ---------------------------------------------------------------------------

const hasValue = (value) => {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.some((item) => (Array.isArray(item) ? item.some((cell) => String(cell).trim()) : String(item).trim()));
  }
  return true;
};

const matches = (value, expected) =>
  Array.isArray(value) ? value.includes(expected) : value === expected;

export const visibleFieldIds = (flow, answers) => {
  const visible = new Set();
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

// ---------------------------------------------------------------------------
// Display formatting (used by the CSV export and the Flow app sync)
// ---------------------------------------------------------------------------

/**
 * Turns one answer into a display string. Handles `__other`, lists and booleans.
 * With `colorHex`, colour picks whose option has a colour read as `Label (#hex)`.
 */
export const formatValue = (field, answers, { colorHex = false } = {}) => {
  const value = answers[field.id];
  const other = answers[`${field.id}__other`];
  const withOther = (item) => (item === "Other" && other ? `Other: ${other}` : item);
  const withColor = (item) => {
    const color = colorHex && field.type === "colors" ? field.options?.find((o) => o.label === item)?.color : undefined;
    return color ? `${item} (${color})` : withOther(item);
  };
  if (value === undefined || value === null || value === "") return "";
  if (field.type === "list" && Array.isArray(value)) {
    return value
      .map((row) => (Array.isArray(row) ? row.filter((cell) => cell).join(" — ") : String(row)))
      .filter(Boolean)
      .join("; ");
  }
  if (Array.isArray(value)) return value.map(withColor).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return withColor(String(value));
};

// ---------------------------------------------------------------------------
// Submissions
// ---------------------------------------------------------------------------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const cleanValue = (value, label) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return str(value, label, { max: 10000 }) ?? "";
  if (Array.isArray(value)) {
    if (value.length > 60) fail(`${label} has too many entries`);
    return value
      .map((item) => {
        if (Array.isArray(item)) {
          if (item.length > 3) fail(`${label} has too many columns`);
          return item.map((cell) => (typeof cell === "string" ? cell.trim().slice(0, 2000) : ""));
        }
        if (typeof item !== "string") fail(`${label} is invalid`);
        return item.trim().slice(0, 500);
      })
      .filter((item) => (Array.isArray(item) ? item.some(Boolean) : Boolean(item)));
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  fail(`${label} is invalid`);
};

export const normalizeSubmission = (flow, body) => {
  const contact = body?.contact ?? {};
  const cleanContact = {
    name: str(contact.name, "Your name", { max: 120, required: true }),
    email: str(contact.email, "Email", { max: 200, required: true }),
    company: str(contact.company, "Company", { max: 200 }) ?? "",
    phone: str(contact.phone, "Phone", { max: 60 }) ?? "",
  };
  if (!EMAIL.test(cleanContact.email)) fail("Please enter a valid email address");

  const rawAnswers = body?.answers && typeof body.answers === "object" ? body.answers : {};
  const fields = new Map(flow.steps.flatMap((step) => step.fields.map((field) => [field.id, field])));
  const answers = {};

  for (const [key, value] of Object.entries(rawAnswers)) {
    const baseKey = key.endsWith("__other") ? key.slice(0, -7) : key;
    const field = fields.get(baseKey);
    if (!field || field.type === "info") continue;
    if (key !== baseKey && !field.allowOther) continue;
    answers[key] = cleanValue(value, field.label);
  }

  const visible = visibleFieldIds(flow, answers);
  for (const key of Object.keys(answers)) {
    const baseKey = key.endsWith("__other") ? key.slice(0, -7) : key;
    if (!visible.has(baseKey)) delete answers[key];
  }
  for (const field of fields.values()) {
    if (field.required && visible.has(field.id) && !hasValue(answers[field.id])) {
      fail(`Please answer: ${field.label}`);
    }
  }

  const notes = str(body?.notes, "Additional notes", { max: 10000 }) ?? "";
  if (body?.consent !== true) fail("Please confirm we may contact you about this project");

  return { contact: cleanContact, answers, notes };
};

export { ValidationError };
