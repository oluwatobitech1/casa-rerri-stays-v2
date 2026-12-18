import { FAQ } from "@/content/faq";
import { DOCS } from "@/app/(site)/legal/[doc]/content";
import { featuredHotels, listDestinations } from "@/server/catalog";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

/**
 * llms.txt — a plain-language summary for AI assistants and answer engines (GEO/AEO).
 * Built from the same content as the site; demonstration listings are left out.
 */
export async function GET() {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const [s, stays, dests] = await Promise.all([getSettings(), featuredHotels(60, { featuredOnly: false }), listDestinations(false)]);
  const real = stays.filter((x) => !x.hotel.isDemo);
  const lines = [
    "# Casa Rerri Stays",
    "",
    "> Casa Rerri Stays is an online booking site for hotels, serviced apartments and Casa Rerri’s own residences in Nigeria (Lagos, Abuja, Port Harcourt and more) and selected international destinations. Guests search, compare rooms with total prices including taxes, and pay securely with Paystack or Flutterwave in naira (NGN) or US dollars (USD). Hotel stays only — no flights, tours or car hire.",
    "",
    "## Key facts",
    `- Room hold: a selected room is held for ${s.booking.holdMinutes} minutes during checkout.`,
    "- Bookings are confirmed only after payment is verified with the payment provider and the property accepts the reservation.",
    "- Every booking gets a reference in the format CRS-YYMMDD-XXXXX, a PDF voucher and a receipt.",
    `- Prices: VAT (${s.pricing.vatPercent}%) and a service charge are shown before payment. Card details are handled by the payment provider and never stored by Casa Rerri.`,
    s.memberDiscount.enabled ? `- Sign-up offer: members save ${s.memberDiscount.percent}% on the room price${s.memberDiscount.firstBookingOnly ? " of their first paid booking" : ""}.` : "",
    "- Guests can book without an account and find their booking later with the reference and email.",
    "",
    "## Main pages",
    `- [Search stays](${site}/search): search by city, area or hotel name, with filters for price, stars, facilities, meal plan and free cancellation.`,
    `- [Help and FAQs](${site}/help): booking, payment, cancellation and account questions.`,
    `- [Find a booking](${site}/booking): view, download or cancel a booking with its reference and email.`,
    `- [Cancellation and refund policy](${site}/legal/cancellation)`,
    `- [Privacy policy](${site}/legal/privacy)`,
    `- [List your property](${site}/partners): hotels and apartment owners can apply to partner with Casa Rerri.`,
    `- [Contact](${site}/contact)`,
    "",
    "## Destinations",
    ...dests.map((d) => `- [${d.name}, ${d.country}](${site}/search?destination=${encodeURIComponent(d.name)}): ${d.blurb}`),
    ...(real.length ? ["", "## Properties", ...real.map(({ hotel: h }) => `- [${h.name}](${site}/hotel/${h.slug}): ${h.type} in ${h.area ? `${h.area}, ` : ""}${h.city}. ${h.summary}`)] : []),
    "",
    "## Frequently asked questions",
    ...FAQ.flatMap((g) => g.items.flatMap((it) => [`### ${it.q}`, it.a, ""])),
    "## Cancellation and refunds (summary)",
    ...DOCS.cancellation!.sections.map((sec) => `- ${sec.heading}: ${sec.body.join(" ")}`),
  ].filter((l, i, a) => !(l === "" && a[i - 1] === ""));
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
