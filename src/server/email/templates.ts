/**
 * Transactional email templates (FR-10.1). Table layout + inline styles
 * for reliable rendering in Gmail, Outlook and Apple Mail.
 */
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

function layout(opts: { preheader: string; heading: string; paragraphs: string[]; rows?: [string, string][]; cta?: { label: string; url: string }; footer?: string }): EmailContent & { subject: "" } {
  const rows = opts.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;border-top:1px solid #e3dacb">${opts.rows
        .map(([k, v]) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e3dacb;color:#7a7066;font-size:14px;width:42%">${esc(k)}</td><td style="padding:10px 0;border-bottom:1px solid #e3dacb;color:#231d18;font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
        .join("")}</table>`
    : "";
  const cta = opts.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0"><tr><td style="background:#a87b45;border-radius:4px"><a href="${esc(opts.cta.url)}" style="display:inline-block;padding:14px 26px;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(opts.cta.label)}</a></td></tr></table>`
    : "";
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(opts.heading)}</title></head>
<body style="margin:0;background:#f7f3ea;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#4f463e">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f3ea"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e3dacb;border-radius:6px">
<tr><td style="background:#1b1511;padding:24px 32px;border-radius:6px 6px 0 0"><span style="font-family:Georgia,serif;font-size:24px;color:#f7f3ea">Casa Rerri</span><span style="display:block;font-size:10px;letter-spacing:4px;color:#d4b07a;margin-top:2px">STAYS</span></td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:500;font-size:28px;line-height:1.15;color:#231d18">${esc(opts.heading)}</h1>
${opts.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6">${esc(p)}</p>`).join("")}
${rows}${cta}
<p style="margin:24px 0 0;font-size:13px;color:#7a7066;line-height:1.5">${esc(opts.footer ?? "Questions? Reply to this email or contact Casa Rerri Stays support.")}</p>
</td></tr></table>
<p style="font-size:12px;color:#7a7066;margin:16px 0 0">Casa Rerri Stays · Payments processed securely by Paystack and Flutterwave</p>
</td></tr></table></body></html>`;
  const text = [opts.heading, "", ...opts.paragraphs, "", ...(opts.rows ?? []).map(([k, v]) => `${k}: ${v}`), opts.cta ? `\n${opts.cta.label}: ${opts.cta.url}` : "", "", opts.footer ?? ""].join("\n");
  return { subject: "", html, text };
}

export interface BookingMailData {
  reference: string;
  guestName: string;
  hotel: string;
  checkIn: string;
  checkOut: string;
  room: string;
  total: string;
  url: string;
}

const stay = (d: BookingMailData): [string, string][] => [
  ["Booking reference", d.reference],
  ["Hotel", d.hotel],
  ["Room", d.room],
  ["Check-in", d.checkIn],
  ["Check-out", d.checkOut],
  ["Total", d.total],
];

export const templates = {
  verifyEmail: (d: { name: string; url: string }) => ({
    ...layout({ preheader: "Confirm your email to finish setting up your account.", heading: "Confirm your email", paragraphs: [`Hello ${d.name},`, "Please confirm your email address to finish setting up your Casa Rerri Stays account. The link expires in 24 hours."], cta: { label: "Confirm email", url: d.url }, footer: "If you didn’t create an account, you can ignore this email." }),
    subject: "Confirm your email — Casa Rerri Stays",
  }),
  resetPassword: (d: { name: string; url: string }) => ({
    ...layout({ preheader: "Reset your password. The link expires in 30 minutes.", heading: "Reset your password", paragraphs: [`Hello ${d.name},`, "We received a request to reset your password. The link below expires in 30 minutes and can be used once."], cta: { label: "Choose a new password", url: d.url }, footer: "If you didn’t ask for this, ignore this email — your password won’t change." }),
    subject: "Reset your password — Casa Rerri Stays",
  }),
  paymentReceived: (d: BookingMailData) => ({
    ...layout({ preheader: `Payment received for ${d.reference}. We’re confirming with the hotel.`, heading: "Payment received", paragraphs: [`Hello ${d.guestName},`, "We’ve verified your payment. We’re now confirming your room with the hotel and will email your voucher as soon as it’s confirmed — usually within a few minutes."], rows: stay(d), cta: { label: "View booking", url: d.url } }),
    subject: `Payment received — ${d.reference}`,
  }),
  bookingConfirmed: (d: BookingMailData & { hotelConfirmation: string }) => ({
    ...layout({ preheader: `Your stay at ${d.hotel} is confirmed.`, heading: "Your booking is confirmed", paragraphs: [`Hello ${d.guestName},`, `Your stay at ${d.hotel} is confirmed. Your voucher and receipt are attached. Please bring photo ID matching the lead guest name at check-in.`], rows: [...stay(d), ["Hotel confirmation", d.hotelConfirmation]], cta: { label: "View booking", url: d.url } }),
    subject: `Booking confirmed — ${d.hotel} — ${d.reference}`,
  }),
  bookingFailed: (d: BookingMailData) => ({
    ...layout({ preheader: `We couldn’t confirm ${d.reference} with the hotel.`, heading: "We couldn’t confirm your room", paragraphs: [`Hello ${d.guestName},`, "Your payment was received, but the hotel could not confirm your room. Our team has been alerted and will contact you within 2 hours with an alternative. If we can’t offer one, your payment will be refunded in full to your original payment method."], rows: stay(d), cta: { label: "View booking", url: d.url } }),
    subject: `Action needed on your booking — ${d.reference}`,
  }),
  cancellationRequested: (d: BookingMailData & { refund: string }) => ({
    ...layout({ preheader: `We received your cancellation request for ${d.reference}.`, heading: "Cancellation request received", paragraphs: [`Hello ${d.guestName},`, `We’ve received your request to cancel. Based on the booking’s cancellation policy, the refund due is ${d.refund}. We’ll confirm once the hotel has processed the cancellation.`], rows: stay(d), cta: { label: "View booking", url: d.url } }),
    subject: `Cancellation requested — ${d.reference}`,
  }),
  cancellationConfirmed: (d: BookingMailData & { refund: string }) => ({
    ...layout({ preheader: `Your booking ${d.reference} is cancelled.`, heading: "Your booking is cancelled", paragraphs: [`Hello ${d.guestName},`, d.refund === "none" ? "Your booking has been cancelled. Under its cancellation policy, no refund is due." : `Your booking has been cancelled. A refund of ${d.refund} is being sent to your original payment method. We’ll email you when it has been processed.`], rows: stay(d) }),
    subject: `Booking cancelled — ${d.reference}`,
  }),
  refundProcessed: (d: BookingMailData & { refund: string }) => ({
    ...layout({ preheader: `Refund of ${d.refund} processed for ${d.reference}.`, heading: "Your refund has been processed", paragraphs: [`Hello ${d.guestName},`, `We’ve refunded ${d.refund} to your original payment method. Depending on your bank, it can take 5–10 working days to appear.`], rows: stay(d) }),
    subject: `Refund processed — ${d.reference}`,
  }),
  adminAlert: (d: { title: string; lines: string[]; url: string }) => ({
    ...layout({ preheader: d.title, heading: d.title, paragraphs: d.lines, cta: { label: "Open in admin", url: d.url }, footer: "Automated alert from Casa Rerri Stays." }),
    subject: `[Casa Rerri Stays] ${d.title}`,
  }),
};

export type TemplateName = keyof typeof templates;
