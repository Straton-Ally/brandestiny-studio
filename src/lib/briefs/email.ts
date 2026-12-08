import emailjs from "@emailjs/browser";
import { briefToPlainText } from "./logic";
import type { Answers, BriefContact, BriefFlow } from "./types";

// Uses the EmailJS account the site already has. A dedicated template is optional:
// VITE_EMAILJS_BRIEF_TEMPLATE_ID falls back to the booking "owner" template, which
// renders {{notes}} / {{message}}. VITE_EMAILJS_BRIEF_CUSTOMER_TEMPLATE_ID (optional)
// sends the client a confirmation.
const config = {
  publicKey: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
  serviceId: import.meta.env.VITE_EMAILJS_SERVICE_ID,
  ownerTemplateId:
    import.meta.env.VITE_EMAILJS_BRIEF_TEMPLATE_ID || import.meta.env.VITE_EMAILJS_BOOKING_OWNER_TEMPLATE_ID,
  customerTemplateId: import.meta.env.VITE_EMAILJS_BRIEF_CUSTOMER_TEMPLATE_ID,
  ownerEmail: import.meta.env.VITE_BOOKING_OWNER_EMAIL || "info@brandestiny.co",
};

export const isBriefEmailConfigured = () => Boolean(config.publicKey && config.serviceId && config.ownerTemplateId);

export const sendBriefEmails = async ({
  flow,
  contact,
  answers,
  notes,
  reference,
  submissionId,
}: {
  flow: BriefFlow;
  contact: BriefContact;
  answers: Answers;
  notes: string;
  reference: string;
  submissionId: string;
}) => {
  if (!isBriefEmailConfigured()) {
    console.warn("[briefs] EmailJS is not configured; the brief is saved in the admin panel only.");
    return;
  }

  const submittedAt = new Date();
  const adminLink = `${window.location.origin}/admin/submissions/${submissionId}`;
  const body = briefToPlainText(flow, contact, answers, notes);
  const summary = `${body}\n\nReference: ${reference}\nOpen in dashboard: ${adminLink}`;

  const params = {
    subject: `New ${flow.title} brief: ${contact.name}${contact.company ? ` (${contact.company})` : ""} · ${reference}`,
    brief_title: flow.title,
    brief_reference: reference,
    brief_link: adminLink,
    brief_body: body,
    message: summary,
    notes: summary,
    from_name: contact.name,
    from_email: contact.email,
    customer_name: contact.name,
    customer_email: contact.email,
    company: contact.company || "—",
    phone: contact.phone || "—",
    owner_email: config.ownerEmail,
    reply_to: contact.email,
    // Booking-template compatibility, in case the owner template is reused.
    booking_date: submittedAt.toLocaleDateString("en-GB", { dateStyle: "medium" }),
    booking_time: submittedAt.toLocaleTimeString("en-GB", { timeStyle: "short" }),
    booking_location: `${flow.title} brief`,
    booking_duration: reference,
    meeting_link: adminLink,
  };

  const sends = [emailjs.send(config.serviceId, config.ownerTemplateId, params, { publicKey: config.publicKey })];
  if (config.customerTemplateId) {
    sends.push(
      emailjs.send(
        config.serviceId,
        config.customerTemplateId,
        { ...params, to_name: contact.name, to_email: contact.email },
        { publicKey: config.publicKey },
      ),
    );
  }
  await Promise.all(sends);
};
