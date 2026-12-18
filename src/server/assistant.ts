import "server-only";
import { FAQ } from "@/content/faq";
import { DOCS } from "@/app/(site)/legal/[doc]/content";
import { env } from "./config/server-env";
import { featuredHotels, listDestinations } from "./catalog";
import { getSettings } from "./settings";

/**
 * Help assistant. Answers only from Casa Rerri's own information (help answers,
 * policies, destinations and listed stays). It never quotes live availability
 * or makes bookings — it sends people to search, checkout or a human.
 */

export type ChatTurn = { role: "user" | "assistant"; content: string };

export const aiEnabled = () => !!env().ANTHROPIC_API_KEY;

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-GB")}`;

async function knowledge(): Promise<string> {
  const [s, stays, dests] = await Promise.all([getSettings(), featuredHotels(60, { featuredOnly: false }), listDestinations(false)]);
  const faq = FAQ.flatMap((g) => g.items.map((i) => `Q: ${i.q}\nA: ${i.a}`)).join("\n\n");
  const policy = (key: string) =>
    DOCS[key]!.sections.map((sec) => `${sec.heading}: ${sec.body.join(" ")}`).join("\n");
  const offer = s.memberDiscount.enabled
    ? `Members save ${s.memberDiscount.percent}% on the room price${s.memberDiscount.firstBookingOnly ? " of their first paid booking" : ""}, when signed in before choosing a room.`
    : "There is no sign-up discount running at the moment.";
  const gateways = [s.gateways.paystack.enabled && "Paystack", s.gateways.flutterwave.enabled && "Flutterwave"].filter(Boolean).join(" and ") || "none enabled";
  const contact = [
    s.contact.supportEmail && `Email: ${s.contact.supportEmail}`,
    s.contact.supportPhone && `Phone: ${s.contact.supportPhone}`,
    s.contact.supportHours && `Hours: ${s.contact.supportHours}`,
    s.contact.whatsappNumber ? "WhatsApp: available from the chat window" : "WhatsApp: not set up yet",
  ]
    .filter(Boolean)
    .join("; ");
  const stayLines = stays
    .map(
      ({ hotel: h, fromNightly }) =>
        `- ${h.name} (${h.type}${h.stars ? `, ${h.stars}-star` : ""}) in ${h.area ? `${h.area}, ` : ""}${h.city}. Link: /hotel/${h.slug}. Indicative room rate from ${naira(fromNightly)} per night before taxes.${h.isDemo ? " DEMONSTRATION LISTING — sample property, test payments only." : ""}`,
    )
    .join("\n");
  return [
    `SIGN-UP OFFER: ${offer}`,
    `ROOM HOLD: ${s.booking.holdMinutes} minutes after choosing a room. Max ${s.booking.maxRooms} rooms and ${s.booking.maxNights} nights per booking.`,
    `PAYMENT: ${gateways}, on the provider's secure checkout; Casa Rerri never sees card details. Prices shown in NGN or USD. VAT ${s.pricing.vatPercent}% and a service charge are added and shown before payment.`,
    `CONTACT: ${contact}. Contact page: /contact. Find a booking: /booking. Help page: /help. List your property: /partners. Create an account: /register.`,
    `DESTINATIONS: ${dests.map((d) => `${d.name} (${d.country}) — search link /search?destination=${encodeURIComponent(d.name)}`).join("; ")}`,
    `LISTED STAYS:\n${stayLines || "- none listed yet"}`,
    `HELP ANSWERS:\n${faq}`,
    `CANCELLATION AND REFUND POLICY:\n${policy("cancellation")}`,
    `PRIVACY (summary):\n${policy("privacy").slice(0, 1800)}`,
  ].join("\n\n");
}

const SYSTEM = (facts: string, page: string) => `You are Rerri, the help assistant on Casa Rerri Stays, a Nigerian hotel and apartment booking website (hotel stays only — no flights, tours or car hire).
If asked who you are, say you are Rerri, Casa Rerri Stays' AI assistant, and that guests can switch to WhatsApp in this chat window to reach a person.

Answer the guest's question briefly and warmly in plain English (2–5 short sentences, or a short list). Use ONLY the facts below. If the facts don't answer it, say you're not sure and point them to the Contact page or WhatsApp.

Rules:
- Never state live availability or an exact price for specific dates. Prices and availability change; send them to search, e.g. [Search Lagos stays](/search?destination=Lagos). You may mention the indicative "from" rates below, clearly as indicative.
- You cannot make, change, cancel or look up bookings. For a specific booking, send them to [Find a booking](/booking) or our team.
- Never ask for or accept card numbers, passwords or one-time codes.
- If a listing is marked DEMONSTRATION, say it is a sample listing.
- Links: only use site paths that start with "/", written as markdown [text](/path). No other URLs.
- Don't invent policies, phone numbers, emails, discounts or promises.

The guest is currently on page: ${page}

FACTS:
${facts}`;

/** Simple keyword match over the help answers — used when AI is off or unavailable. */
export function faqAnswer(question: string): { q: string; a: string } | null {
  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "and", "for", "can", "how", "what", "you", "your", "with", "does", "are", "there", "this", "that", "have"].includes(w));
  if (!words.length) return null;
  let best: { q: string; a: string; score: number } | null = null;
  for (const g of FAQ)
    for (const it of g.items) {
      const hay = `${it.q} ${it.a} ${g.topic}`.toLowerCase();
      const score = words.reduce((n, w) => n + (hay.includes(w) ? (it.q.toLowerCase().includes(w) ? 2 : 1) : 0), 0);
      if (score > (best?.score ?? 0)) best = { ...it, score };
    }
  return best && best.score >= 2 ? { q: best.q, a: best.a } : null;
}

export async function askAssistant(turns: ChatTurn[], page: string): Promise<string> {
  const e = env();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": e.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: e.ANTHROPIC_MODEL, max_tokens: 500, system: SYSTEM(await knowledge(), page), messages: turns }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Assistant unavailable (${res.status})`);
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("\n")
    .trim();
  if (!text) throw new Error("Empty answer");
  return text.slice(0, 2000);
}
