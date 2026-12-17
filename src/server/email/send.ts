import "server-only";
import { eq } from "drizzle-orm";
import { env } from "../config/server-env";
import { db, schema } from "../db/client";
import type { EmailContent } from "./templates";

export interface Attachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

/**
 * Every email is written to the outbox first (visible in admin), then
 * delivered through Resend or Postmark. With no provider configured the
 * message is kept with status `not_configured` — never reported as sent.
 */
export async function sendEmail(to: string, template: string, content: EmailContent, opts: { bookingId?: string; attachments?: Attachment[] } = {}) {
  const [row] = await db
    .insert(schema.emailOutbox)
    .values({ to, subject: content.subject, template, html: content.html, text: content.text, bookingId: opts.bookingId ?? null, attachments: (opts.attachments ?? []).map((a) => a.filename) })
    .returning({ id: schema.emailOutbox.id });
  const e = env();
  if (e.EMAIL_PROVIDER === "none" || !e.EMAIL_API_KEY) {
    await db.update(schema.emailOutbox).set({ status: "not_configured", provider: "none" }).where(eq(schema.emailOutbox.id, row!.id));
    return { status: "not_configured" as const, id: row!.id };
  }
  try {
    const providerId = e.EMAIL_PROVIDER === "resend" ? await viaResend(to, content, opts.attachments) : await viaPostmark(to, content, opts.attachments);
    await db.update(schema.emailOutbox).set({ status: "sent", provider: e.EMAIL_PROVIDER, providerId, sentAt: new Date() }).where(eq(schema.emailOutbox.id, row!.id));
    return { status: "sent" as const, id: row!.id };
  } catch (err) {
    await db.update(schema.emailOutbox).set({ status: "failed", provider: e.EMAIL_PROVIDER, error: String((err as Error).message).slice(0, 1000) }).where(eq(schema.emailOutbox.id, row!.id));
    return { status: "failed" as const, id: row!.id };
  }
}

async function viaResend(to: string, c: EmailContent, atts: Attachment[] = []) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env().EMAIL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env().EMAIL_FROM, to: [to], subject: c.subject, html: c.html, text: c.text, attachments: atts.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })) }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) throw new Error(`Resend ${res.status}: ${body.message ?? ""}`);
  return body.id ?? null;
}

async function viaPostmark(to: string, c: EmailContent, atts: Attachment[] = []) {
  const res = await fetch("https://api.postmarkapp.com/email", {
    method: "POST",
    headers: { "X-Postmark-Server-Token": env().EMAIL_API_KEY!, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      From: env().EMAIL_FROM, To: to, Subject: c.subject, HtmlBody: c.html, TextBody: c.text, MessageStream: "outbound",
      Attachments: atts.map((a) => ({ Name: a.filename, Content: a.content.toString("base64"), ContentType: a.contentType })),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { MessageID?: string; Message?: string };
  if (!res.ok) throw new Error(`Postmark ${res.status}: ${body.Message ?? ""}`);
  return body.MessageID ?? null;
}
