// Shared shapes for client brief flows. Mirrors server/schema.mjs.

export type FieldType =
  | "text"
  | "textarea"
  | "email"
  | "phone"
  | "url"
  | "number"
  | "date"
  | "choice"
  | "multi"
  | "colors"
  | "list"
  | "info";

export type ConditionOp = "equals" | "notEquals" | "includes" | "notEmpty";

export interface FieldOption {
  label: string;
  hint?: string;
  color?: string;
}

export interface FieldCondition {
  field: string;
  op: ConditionOp;
  value?: string;
}

export interface BriefField {
  id: string;
  type: FieldType;
  label: string;
  help?: string;
  placeholder?: string;
  required?: boolean;
  width?: "half";
  options?: FieldOption[];
  allowOther?: boolean;
  columns?: string[];
  showIf?: FieldCondition;
}

export interface BriefStep {
  id: string;
  title: string;
  description?: string;
  fields: BriefField[];
}

export interface BriefFlow {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  icon: string;
  estimatedMinutes: number;
  published: boolean;
  steps: BriefStep[];
  sortOrder?: number;
  updatedAt?: string;
}

export interface BriefFlowSummary {
  id: string;
  title: string;
  tagline: string;
  category: string;
  icon: string;
  estimatedMinutes: number;
  stepCount: number;
  questionCount: number;
}

export type AnswerValue = string | boolean | string[] | string[][];
export type Answers = Record<string, AnswerValue>;

export interface BriefContact {
  name: string;
  email: string;
  company: string;
  phone: string;
}

export type SubmissionStatus = "new" | "in_review" | "in_progress" | "done" | "archived";

/** Delivery to the Flow app (the internal app). "" = never queued. */
export type SubmissionSyncStatus = "" | "pending" | "sent" | "failed";

export interface SubmissionSync {
  status: SubmissionSyncStatus;
  attempts: number;
  error: string;
  docUrl: string;
  taskUrl: string;
  syncedAt: string | null;
  nextAt: string | null;
}

export interface SubmissionSummary {
  id: string;
  reference: string;
  flowId: string;
  flowTitle: string;
  status: SubmissionStatus;
  client: BriefContact;
  createdAt: string;
  updatedAt: string;
  sync: SubmissionSync;
}

export interface SubmissionDetail extends SubmissionSummary {
  flow: BriefFlow;
  answers: Answers;
  notes: string;
  internalNotes: string;
  durationSeconds: number | null;
  userAgent: string;
}

export interface AdminFlowSummary extends BriefFlowSummary {
  published: boolean;
  updatedAt: string;
  submissions: number;
  isDefault: boolean;
}

export interface FlowMeta {
  categories: string[];
  icons: string[];
}

export const OTHER_OPTION = "Other";
export const otherKey = (fieldId: string) => `${fieldId}__other`;
