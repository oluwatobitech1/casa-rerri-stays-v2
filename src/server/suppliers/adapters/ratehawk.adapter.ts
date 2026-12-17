import "server-only";
import type { PublicHotel, SearchCriteria } from "@/lib/types";
import { env } from "../../config/server-env";
import { httpJson, supplierCall } from "../log";
import { NotConfiguredError, SupplierError, type CheckRateResult, type SupplierBookingResult, type NetHotel, type NetRate, type SupplierAdapter } from "../types";
import { mapBoard, nonRefundablePolicy, parseMap, policyFromTiers } from "./shared";

/**
 * RateHawk / Emerging Travel Group B2B API v3 — built to the published API
 * reference. AWAITING CREDENTIALS: not exercised against the ETG sandbox.
 * Needs RATEHAWK_KEY_ID, RATEHAWK_API_KEY and RATEHAWK_REGIONS
 * (our destination id → ETG region id). Booking is the ETG three-step flow:
 * prebook → order/booking/form → order/booking/finish (+ status polling).
 */

interface EtgRate {
  match_hash?: string;
  book_hash?: string;
  room_name: string;
  meal?: string;
  daily_prices?: string[];
  payment_options: {
    payment_types: { amount: string; currency_code: string; cancellation_penalties?: { free_cancellation_before?: string | null; policies?: { start_at: string | null; amount_charge: string }[] } }[];
  };
}
interface EtgHotel {
  id: string;
  rates: EtgRate[];
}

const configured = () => !!(env().RATEHAWK_KEY_ID && env().RATEHAWK_API_KEY);
function auth() {
  const e = env();
  if (!e.RATEHAWK_KEY_ID || !e.RATEHAWK_API_KEY) throw new NotConfiguredError("RateHawk");
  return { Authorization: "Basic " + Buffer.from(`${e.RATEHAWK_KEY_ID}:${e.RATEHAWK_API_KEY}`).toString("base64"), "Content-Type": "application/json" };
}
const url = (p: string) => `${env().RATEHAWK_API_BASE}/api/b2b/v3${p}`;
const guests = (c: SearchCriteria) =>
  Array.from({ length: c.rooms }, (_, i) => ({
    adults: Math.floor(c.adults / c.rooms) + (i < c.adults % c.rooms ? 1 : 0),
    children: c.childAges.filter((_, k) => k % c.rooms === i),
  }));

function data<T>(body: unknown): T {
  const b = body as { status?: string; error?: string | null; data?: T };
  if (b.status !== "ok" || b.data === undefined) throw new SupplierError(`RateHawk error: ${b.error ?? "unknown"}`, false);
  return b.data;
}

export function normaliseEtg(h: EtgHotel, c: SearchCriteria): NetHotel {
  const hotel: PublicHotel = {
    id: h.id,
    slug: `ratehawk--${h.id}`,
    name: h.id.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()), // replaced by static content (hotel/info) when synced
    type: "Hotel",
    inventory: "supplier",
    source: "ratehawk",
    stars: 0,
    guestRating: null,
    destinationId: null,
    area: "",
    city: "",
    country: "",
    address: "",
    summary: "",
    description: [],
    facilities: [],
    checkInFrom: "",
    checkOutUntil: "",
    photos: [{ alt: h.id, tone: "linen" }],
    isDemo: false,
  };
  const byRoom = new Map<string, EtgRate[]>();
  for (const r of h.rates) byRoom.set(r.room_name, [...(byRoom.get(r.room_name) ?? []), r]);
  return {
    hotel,
    rooms: [...byRoom.entries()].map(([name, rates]) => ({
      id: name,
      name,
      bed: "",
      maxAdults: Math.ceil(c.adults / c.rooms),
      maxChildren: Math.ceil(c.children / c.rooms),
      highlights: [],
      photo: { alt: name, tone: "linen" as const },
      available: null,
      rates: rates.flatMap((r): NetRate[] => {
        const pt = r.payment_options.payment_types[0];
        if (!pt || (pt.currency_code !== "USD" && pt.currency_code !== "NGN")) return [];
        const total = Number(pt.amount);
        const free = pt.cancellation_penalties?.free_cancellation_before;
        const tiers = (pt.cancellation_penalties?.policies ?? []).filter((p) => p.start_at).map((p) => ({ from: p.start_at!, amount: Number(p.amount_charge) }));
        const prices = r.daily_prices?.length ? r.daily_prices.map(Number) : [];
        const nights = prices.length || 1;
        const nightlyNet = (prices.length ? prices : [total]).map((amount, i) => ({ date: addDays(c.checkIn, i), amount: Math.round((amount / c.rooms) * 100) / 100 }));
        return [
          {
            rateKey: r.book_hash ?? r.match_hash ?? "",
            source: "ratehawk",
            supplierHotelId: h.id,
            roomId: name,
            board: mapBoard(r.meal),
            refundable: !!free,
            cancellationPolicy: free ? policyFromTiers(tiers.length ? tiers : [{ from: free, amount: total }], total, pt.currency_code) : nonRefundablePolicy,
            nightlyNet: nights ? nightlyNet : [],
            netCurrency: pt.currency_code as "USD" | "NGN",
            requiresRecheck: true,
          },
        ];
      }),
    })),
  };
}
const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

export const ratehawkAdapter: SupplierAdapter = {
  id: "ratehawk",
  displayName: "RateHawk",
  isConfigured: configured,

  async search(c, signal) {
    const region = parseMap(process.env.RATEHAWK_REGIONS)[c.destination.trim().toLowerCase()];
    if (!region) return [];
    const body = { checkin: c.checkIn, checkout: c.checkOut, residency: "ng", language: "en", guests: guests(c), region_id: Number(region), currency: "USD" };
    return supplierCall({ source: "ratehawk", operation: "search", request: body, retries: 1 }, async () => {
      const res = await httpJson(url("/search/serp/region/"), { method: "POST", headers: auth(), body: JSON.stringify(body), signal });
      return { result: data<{ hotels: EtgHotel[] }>(res.body).hotels.map((h) => normaliseEtg(h, c)), raw: res.text };
    });
  },

  async getHotel(id, c) {
    const body = { id, checkin: c.checkIn, checkout: c.checkOut, residency: "ng", language: "en", guests: guests(c), currency: "USD" };
    return supplierCall({ source: "ratehawk", operation: "getHotel", request: body, retries: 1 }, async () => {
      const res = await httpJson(url("/search/hp/"), { method: "POST", headers: auth(), body: JSON.stringify(body) });
      const h = data<{ hotels: EtgHotel[] }>(res.body).hotels[0];
      return { result: h ? normaliseEtg(h, c) : null, raw: res.text };
    });
  },

  async checkRate(rateKey, c, ctx) {
    const body = { hash: rateKey, price_increase_percent: 0 };
    return supplierCall<CheckRateResult>({ source: "ratehawk", operation: "checkRate", request: body, retries: 1 }, async () => {
      const res = await httpJson(url("/hotel/prebook"), { method: "POST", headers: auth(), body: JSON.stringify(body) });
      const h = data<{ hotels: EtgHotel[] }>(res.body).hotels[0];
      const rate = h ? normaliseEtg(h, c).rooms.flatMap((r) => r.rates)[0] : undefined;
      return { result: rate ? { bookable: true, rate: { ...rate, roomId: ctx.roomId } } : { bookable: false, rate: null, reason: "Rate no longer available" }, raw: res.text };
    });
  },

  async book(rateKey, ctx) {
    const orderId = ctx.clientReference;
    return supplierCall<SupplierBookingResult>({ source: "ratehawk", operation: "book", bookingId: ctx.bookingId, request: { partner_order_id: orderId } }, async () => {
      const form = await httpJson(url("/hotel/order/booking/form/"), {
        method: "POST",
        headers: auth(),
        body: JSON.stringify({ partner_order_id: orderId, book_hash: rateKey, language: "en", user_ip: "127.0.0.1" }),
      });
      const pt = data<{ payment_types: { type: string; amount: string; currency_code: string }[] }>(form.body).payment_types.find((p) => p.type === "deposit");
      if (!pt) throw new SupplierError("RateHawk: deposit payment type not offered on this account", false);
      const finish = await httpJson(url("/hotel/order/booking/finish/"), {
        method: "POST",
        headers: auth(),
        timeoutMs: 60_000,
        body: JSON.stringify({
          partner: { partner_order_id: orderId },
          language: "en",
          user: { email: ctx.guests.email, phone: ctx.guests.phone, comment: ctx.guests.specialRequests ?? "" },
          rooms: [{ guests: [{ first_name: ctx.guests.firstName, last_name: ctx.guests.lastName }] }],
          payment_type: { type: "deposit", amount: pt.amount, currency_code: pt.currency_code },
        }),
      });
      data(finish.body);
      // ETG confirms asynchronously; status is polled by getBooking
      return { result: { status: "pending", supplierRef: orderId, hotelConfirmation: null }, raw: finish.text };
    });
  },

  async getBooking(supplierRef, ctx) {
    return supplierCall<SupplierBookingResult>({ source: "ratehawk", operation: "getBooking", bookingId: ctx.bookingId, retries: 2 }, async () => {
      const res = await httpJson(url("/hotel/order/booking/finish/status/"), { method: "POST", headers: auth(), body: JSON.stringify({ partner_order_id: supplierRef }) });
      const b = res.body as { status: string; data?: { percent?: number } };
      return { result: { status: b.status === "ok" ? "confirmed" : b.status === "processing" ? "pending" : "failed", supplierRef, hotelConfirmation: null }, raw: res.text };
    });
  },

  async cancel(supplierRef, ctx) {
    return supplierCall({ source: "ratehawk", operation: "cancel", bookingId: ctx.bookingId }, async () => {
      const res = await httpJson(url("/hotel/order/cancel/"), { method: "POST", headers: auth(), body: JSON.stringify({ partner_order_id: supplierRef }) });
      const d = data<{ amount_payable?: { amount: string; currency_code: string } }>(res.body);
      return { result: { cancelled: true, penalty: d.amount_payable ? { amount: Number(d.amount_payable.amount), currency: d.amount_payable.currency_code } : null }, raw: res.text };
    });
  },
};
