import "server-only";
import type { PublicHotel, SearchCriteria } from "@/lib/types";
import { env } from "../../config/server-env";
import { getSetting } from "../../settings";
import { withContent } from "./hotelbeds-content";
import { resolveDestination } from "./hotelbeds-destinations";
import { sha256 } from "../../security/crypto";
import { httpJson, supplierCall } from "../log";
import { NotConfiguredError, SupplierError, type CheckRateResult, type SupplierBookingResult, type NetHotel, type NetRate, type NetRoom, type SupplierAdapter } from "../types";
import { evenNightly, mapBoard, nonRefundablePolicy, parseMap, policyFromTiers } from "./shared";

/**
 * Hotelbeds APItude (Booking API 1.0). Search and hotel pages are working against the
 * Hotelbeds test environment; booking (checkRate/book/cancel) is built to the API reference
 * and still to be exercised. Needs HOTELBEDS_API_KEY and HOTELBEDS_SECRET. Cities are matched
 * to Hotelbeds destinations automatically (hotelbeds-destinations.ts); HOTELBEDS_DESTINATIONS
 * (city:CODE pairs) can override. Prices in NGN or USD, or EUR at the admin-set rate.
 */

interface HbRate {
  rateKey: string;
  rateType: "BOOKABLE" | "RECHECK";
  net: string;
  allotment?: number;
  boardCode?: string;
  boardName?: string;
  rooms: number;
  adults: number;
  children: number;
  cancellationPolicies?: { amount: string; from: string }[];
}
interface HbHotel {
  code: number;
  name: string;
  categoryName?: string;
  categoryCode?: string;
  destinationName?: string;
  zoneName?: string;
  currency: string;
  rooms: { code: string; name: string; rates: HbRate[] }[];
}

const configured = () => !!(env().HOTELBEDS_API_KEY && env().HOTELBEDS_SECRET);

export function headers() {
  const e = env();
  if (!e.HOTELBEDS_API_KEY || !e.HOTELBEDS_SECRET) throw new NotConfiguredError("Hotelbeds");
  const ts = Math.floor(Date.now() / 1000);
  return {
    "Api-key": e.HOTELBEDS_API_KEY,
    "X-Signature": sha256(e.HOTELBEDS_API_KEY + e.HOTELBEDS_SECRET + ts),
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}

function occupancies(c: SearchCriteria) {
  // split guests across rooms as evenly as possible
  return Array.from({ length: c.rooms }, (_, i) => {
    const adults = Math.floor(c.adults / c.rooms) + (i < c.adults % c.rooms ? 1 : 0);
    const ages = c.childAges.filter((_, k) => k % c.rooms === i);
    return { rooms: 1, adults, children: ages.length, paxes: ages.map((age) => ({ type: "CH", age })) };
  });
}

const stars = (cat?: string) => Number((cat ?? "").match(/(\d)/)?.[1] ?? 0);

/**
 * Pricing works in NGN and USD. Euro prices (Hotelbeds test accounts price in EUR) are converted
 * to USD at the admin-set rate (Admin → Revenue); without that rate, or for other currencies, null.
 */
export function supportedCurrency(currency: string, usdPerEur: number): { currency: "NGN" | "USD"; factor: number } | null {
  if (currency === "NGN" || currency === "USD") return { currency, factor: 1 };
  if (currency === "EUR" && usdPerEur > 0) return { currency: "USD", factor: usdPerEur };
  return null;
}

const usdPerEurNow = async () => (await getSetting("fx")).usdPerEur ?? 0;

export function normaliseHotel(h: HbHotel, c: SearchCriteria, usdPerEur = 0): NetHotel | null {
  const cur = supportedCurrency(h.currency, usdPerEur);
  if (!cur) return null;
  const hotel: PublicHotel = {
    id: String(h.code),
    slug: `hotelbeds--${h.code}`,
    name: h.name,
    type: "Hotel",
    inventory: "supplier",
    source: "hotelbeds",
    stars: stars(h.categoryName ?? h.categoryCode),
    guestRating: null,
    destinationId: null,
    area: h.zoneName ?? "",
    city: h.destinationName ?? "",
    country: "",
    address: [h.zoneName, h.destinationName].filter(Boolean).join(", "),
    summary: "",
    description: [],
    facilities: [],
    checkInFrom: "",
    checkOutUntil: "",
    photos: [{ alt: h.name, tone: "linen" }],
    isDemo: false,
  };
  const rooms: NetRoom[] = h.rooms.map((r) => ({
    id: r.code,
    name: r.name,
    bed: "",
    sizeSqm: null,
    maxAdults: Math.max(...r.rates.map((x) => x.adults / Math.max(1, x.rooms))),
    maxChildren: Math.max(...r.rates.map((x) => x.children / Math.max(1, x.rooms))),
    highlights: [],
    photo: { alt: r.name, tone: "linen" },
    available: Math.min(...r.rates.map((x) => x.allotment ?? 99)),
    rates: r.rates.map((x) => normaliseRate(x, String(h.code), r.code, cur.currency, c, cur.factor)),
  }));
  return { hotel, rooms };
}

export function normaliseRate(x: HbRate, hotelId: string, roomId: string, currency: "NGN" | "USD", c: SearchCriteria, factor = 1): NetRate {
  const conv = (n: number) => Math.round(n * factor * 100) / 100;
  const total = conv(Number(x.net));
  const tiers = (x.cancellationPolicies ?? []).map((p) => ({ from: p.from, amount: conv(Number(p.amount)) }));
  // a penalty from booking time means non-refundable
  const refundable = tiers.length === 0 || new Date(tiers[0]!.from) > new Date(Date.now() + 3600_000);
  return {
    rateKey: x.rateKey,
    source: "hotelbeds",
    supplierHotelId: hotelId,
    roomId,
    board: mapBoard(x.boardCode ?? x.boardName),
    refundable,
    cancellationPolicy: refundable ? policyFromTiers(tiers, total, currency) : nonRefundablePolicy,
    nightlyNet: evenNightly(total, c.checkIn, c.checkOut, c.rooms),
    netCurrency: currency,
    requiresRecheck: x.rateType === "RECHECK",
  };
}

const base = () => env().HOTELBEDS_API_BASE;

export const hotelbedsAdapter: SupplierAdapter = {
  id: "hotelbeds",
  displayName: "Hotelbeds",
  isConfigured: configured,

  async search(c, signal) {
    const code = await resolveDestination(c.destination, parseMap(process.env.HOTELBEDS_DESTINATIONS));
    if (!code) return []; // Hotelbeds has no destination matching what was typed
    const body = { stay: { checkIn: c.checkIn, checkOut: c.checkOut }, occupancies: occupancies(c), destination: { code } };
    const usdPerEur = await usdPerEurNow();
    const hotels = await supplierCall({ source: "hotelbeds", operation: "search", request: body, retries: 1 }, async () => {
      const res = await httpJson(`${base()}/hotel-api/1.0/hotels`, { method: "POST", headers: headers(), body: JSON.stringify(body), signal });
      const hotels = ((res.body as { hotels?: { hotels?: HbHotel[] } }).hotels?.hotels ?? []).map((h) => normaliseHotel(h, c, usdPerEur)).filter((h): h is NetHotel => !!h);
      return { result: hotels, raw: res.text };
    });
    return withContent(hotels);
  },

  async getHotel(id, c) {
    const body = { stay: { checkIn: c.checkIn, checkOut: c.checkOut }, occupancies: occupancies(c), hotels: { hotel: [Number(id)] } };
    const usdPerEur = await usdPerEurNow();
    const found = await supplierCall({ source: "hotelbeds", operation: "getHotel", request: body, retries: 1 }, async () => {
      const res = await httpJson(`${base()}/hotel-api/1.0/hotels`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
      const h = (res.body as { hotels?: { hotels?: HbHotel[] } }).hotels?.hotels?.[0];
      return { result: h ? normaliseHotel(h, c, usdPerEur) : null, raw: res.text };
    });
    return found ? (await withContent([found]))[0]! : null;
  },

  async checkRate(rateKey, c, ctx) {
    const body = { rooms: [{ rateKey }] };
    const usdPerEur = await usdPerEurNow();
    return supplierCall<CheckRateResult>({ source: "hotelbeds", operation: "checkRate", request: body, retries: 1 }, async () => {
      const res = await httpJson(`${base()}/hotel-api/1.0/checkrates`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
      const hotel = (res.body as { hotel?: HbHotel }).hotel;
      const rate = hotel?.rooms?.[0]?.rates?.[0];
      if (!hotel || !rate) return { result: { bookable: false, rate: null, reason: "Rate no longer available" }, raw: res.text };
      const cur = supportedCurrency(hotel.currency, usdPerEur);
      if (!cur) return { result: { bookable: false, rate: null, reason: `Supplier currency ${hotel.currency} isn't set up for pricing` }, raw: res.text };
      return { result: { bookable: true, rate: normaliseRate(rate, ctx.supplierHotelId, ctx.roomId, cur.currency, c, cur.factor) }, raw: res.text };
    });
  },

  async book(rateKey, ctx) {
    const names = [`${ctx.guests.firstName} ${ctx.guests.lastName}`, ...ctx.guests.additionalGuests];
    const body = {
      holder: { name: ctx.guests.firstName, surname: ctx.guests.lastName },
      rooms: [{ rateKey, paxes: [{ roomId: 1, type: "AD", name: ctx.guests.firstName, surname: ctx.guests.lastName }] }],
      clientReference: ctx.clientReference.slice(0, 20),
      remark: [ctx.guests.specialRequests, names.length > 1 ? `Guests: ${names.join(", ")}` : ""].filter(Boolean).join(" · ").slice(0, 500),
      tolerance: 0,
    };
    return supplierCall<SupplierBookingResult>({ source: "hotelbeds", operation: "book", bookingId: ctx.bookingId, request: { ...body, holder: "[redacted]" } }, async () => {
      const res = await httpJson(`${base()}/hotel-api/1.0/bookings`, { method: "POST", headers: headers(), body: JSON.stringify(body), timeoutMs: 60_000 });
      const b = (res.body as { booking?: { reference: string; status: string; hotel?: { supplier?: { name?: string } } } }).booking;
      if (!b) throw new SupplierError("Booking response had no booking", false);
      return { result: { status: b.status === "CONFIRMED" ? "confirmed" : "pending", supplierRef: b.reference, hotelConfirmation: null }, raw: res.text };
    });
  },

  async getBooking(supplierRef, ctx) {
    return supplierCall<SupplierBookingResult>({ source: "hotelbeds", operation: "getBooking", bookingId: ctx.bookingId, retries: 2 }, async () => {
      const res = await httpJson(`${base()}/hotel-api/1.0/bookings/${encodeURIComponent(supplierRef)}`, { headers: headers() });
      const b = (res.body as { booking?: { reference: string; status: string } }).booking;
      return { result: { status: b?.status === "CONFIRMED" ? "confirmed" : b?.status === "CANCELLED" ? "failed" : "pending", supplierRef, hotelConfirmation: null }, raw: res.text };
    });
  },

  async cancel(supplierRef, ctx) {
    return supplierCall({ source: "hotelbeds", operation: "cancel", bookingId: ctx.bookingId }, async () => {
      const res = await httpJson(`${base()}/hotel-api/1.0/bookings/${encodeURIComponent(supplierRef)}?cancellationFlag=CANCELLATION`, { method: "DELETE", headers: headers() });
      const b = (res.body as { booking?: { status: string; hotel?: { cancellationAmount?: number }; currency?: string } }).booking;
      return {
        result: { cancelled: b?.status === "CANCELLED", penalty: b?.hotel?.cancellationAmount != null ? { amount: b.hotel.cancellationAmount, currency: b.currency ?? "" } : null },
        raw: res.text,
      };
    });
  },
};
