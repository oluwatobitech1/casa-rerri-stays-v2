import "server-only";
import type { PublicHotel, SearchCriteria } from "@/lib/types";
import { env } from "../../config/server-env";
import { httpJson, supplierCall } from "../log";
import { NotConfiguredError, SupplierError, type CheckRateResult, type SupplierBookingResult, type NetHotel, type NetRate, type SupplierAdapter } from "../types";
import { evenNightly, mapBoard, nonRefundablePolicy, parseMap, policyFromTiers } from "./shared";

/**
 * TBO Holidays Hotel API — built to the published API reference.
 * AWAITING CREDENTIALS: not exercised against the TBO staging environment.
 * Needs TBO_USERNAME, TBO_PASSWORD and TBO_HOTEL_CODES
 * (our destination id → comma-free list of TBO hotel codes joined by "+").
 */

interface TboRoom {
  Name: string[];
  BookingCode: string;
  Inclusion?: string;
  MealType?: string;
  TotalFare: number;
  TotalTax?: number;
  IsRefundable: boolean;
  CancelPolicies?: { FromDate: string; ChargeType: string; CancellationCharge: number }[];
}
interface TboHotel {
  HotelCode: string;
  Currency: string;
  Rooms: TboRoom[];
}

const configured = () => !!(env().TBO_USERNAME && env().TBO_PASSWORD);
function auth() {
  const e = env();
  if (!e.TBO_USERNAME || !e.TBO_PASSWORD) throw new NotConfiguredError("TBO");
  return { Authorization: "Basic " + Buffer.from(`${e.TBO_USERNAME}:${e.TBO_PASSWORD}`).toString("base64"), "Content-Type": "application/json" };
}
const url = (p: string) => `${env().TBO_API_BASE}${p}`;
const paxRooms = (c: SearchCriteria) =>
  Array.from({ length: c.rooms }, (_, i) => {
    const ages = c.childAges.filter((_, k) => k % c.rooms === i);
    return { Adults: Math.floor(c.adults / c.rooms) + (i < c.adults % c.rooms ? 1 : 0), Children: ages.length, ChildrenAges: ages };
  });
// TBO dates are dd/mm/yyyy in cancellation policies
const tboDate = (s: string) => {
  const m = s.match(/^(\d{2})-(\d{2})-(\d{4})/) ?? s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}T00:00:00Z` : s;
};
function ok(body: unknown) {
  const s = (body as { Status?: { Code: number; Description?: string } }).Status;
  if (!s || s.Code !== 200) throw new SupplierError(`TBO error: ${s?.Description ?? "unknown"}`, false);
}

export function normaliseTbo(h: TboHotel, c: SearchCriteria): NetHotel | null {
  if (h.Currency !== "USD" && h.Currency !== "NGN") return null;
  const hotel: PublicHotel = {
    id: h.HotelCode, slug: `tbo--${h.HotelCode}`, name: `Hotel ${h.HotelCode}`, type: "Hotel", inventory: "supplier", source: "tbo", stars: 0, guestRating: null,
    destinationId: null, area: "", city: "", country: "", address: "", summary: "", description: [], facilities: [], checkInFrom: "", checkOutUntil: "",
    photos: [{ alt: h.HotelCode, tone: "linen" }], isDemo: false,
  };
  const rooms = new Map<string, NetRate[]>();
  for (const r of h.Rooms) {
    const name = r.Name[0] ?? "Room";
    const tiers = (r.CancelPolicies ?? []).filter((p) => p.CancellationCharge > 0).map((p) => ({ from: tboDate(p.FromDate), amount: p.ChargeType === "Percentage" ? (r.TotalFare * p.CancellationCharge) / 100 : p.CancellationCharge }));
    rooms.set(name, [
      ...(rooms.get(name) ?? []),
      {
        rateKey: r.BookingCode, source: "tbo", supplierHotelId: h.HotelCode, roomId: name, board: mapBoard(r.MealType ?? r.Inclusion), refundable: r.IsRefundable,
        cancellationPolicy: r.IsRefundable ? policyFromTiers(tiers, r.TotalFare, h.Currency) : nonRefundablePolicy,
        nightlyNet: evenNightly(r.TotalFare, c.checkIn, c.checkOut, c.rooms), netCurrency: h.Currency as "USD" | "NGN", requiresRecheck: true,
      },
    ]);
  }
  return {
    hotel,
    rooms: [...rooms.entries()].map(([name, rates]) => ({ id: name, name, bed: "", maxAdults: Math.ceil(c.adults / c.rooms), maxChildren: Math.ceil(c.children / c.rooms), highlights: [], photo: { alt: name, tone: "linen" as const }, available: null, rates })),
  };
}

async function searchCodes(codes: string, c: SearchCriteria, signal?: AbortSignal) {
  const body = { CheckIn: c.checkIn, CheckOut: c.checkOut, HotelCodes: codes, GuestNationality: "NG", PaxRooms: paxRooms(c), ResponseTime: 9, IsDetailedResponse: true, Filters: { Refundable: false, NoOfRooms: 0, MealType: "All" } };
  return supplierCall({ source: "tbo", operation: "search", request: body, retries: 1 }, async () => {
    const res = await httpJson(url("/Search"), { method: "POST", headers: auth(), body: JSON.stringify(body), signal });
    const status = (res.body as { Status?: { Code: number } }).Status?.Code;
    if (status === 201) return { result: [] as NetHotel[], raw: res.text }; // no availability
    ok(res.body);
    const hotels = ((res.body as { HotelResult?: TboHotel[] }).HotelResult ?? []).map((h) => normaliseTbo(h, c)).filter((h): h is NetHotel => !!h);
    return { result: hotels, raw: res.text };
  });
}

export const tboAdapter: SupplierAdapter = {
  id: "tbo",
  displayName: "TBO Holidays",
  isConfigured: configured,
  async search(c, signal) {
    const codes = parseMap(process.env.TBO_HOTEL_CODES)[c.destination.trim().toLowerCase()];
    return codes ? searchCodes(codes.replace(/\+/g, ","), c, signal) : [];
  },
  async getHotel(id, c) {
    return (await searchCodes(id, c))[0] ?? null;
  },
  async checkRate(rateKey, c, ctx) {
    const body = { BookingCode: rateKey, PaymentMode: "Limit" };
    return supplierCall<CheckRateResult>({ source: "tbo", operation: "checkRate", request: body, retries: 1 }, async () => {
      const res = await httpJson(url("/PreBook"), { method: "POST", headers: auth(), body: JSON.stringify(body) });
      ok(res.body);
      const h = (res.body as { HotelResult?: TboHotel[] }).HotelResult?.[0];
      const rate = h ? normaliseTbo(h, c)?.rooms.flatMap((r) => r.rates).find((r) => r.rateKey === rateKey) : undefined;
      return { result: rate ? { bookable: true, rate: { ...rate, roomId: ctx.roomId } } : { bookable: false, rate: null, reason: "Rate no longer available" }, raw: res.text };
    });
  },
  async book(rateKey, ctx) {
    return supplierCall<SupplierBookingResult>({ source: "tbo", operation: "book", bookingId: ctx.bookingId, request: { BookingCode: rateKey, ClientReferenceId: ctx.clientReference } }, async () => {
      const check = await tboAdapter.checkRate(rateKey, ctx.criteria, { supplierHotelId: ctx.supplierHotelId, roomId: ctx.roomId });
      if (!check.bookable || !check.rate) throw new SupplierError("TBO: rate not bookable at prebook", false);
      const fare = check.rate.nightlyNet.reduce((s, n) => s + n.amount, 0) * ctx.criteria.rooms;
      const res = await httpJson(url("/Book"), {
        method: "POST",
        headers: auth(),
        timeoutMs: 60_000,
        body: JSON.stringify({
          BookingCode: rateKey,
          CustomerDetails: [{ CustomerNames: [{ Title: "Mr", FirstName: ctx.guests.firstName, LastName: ctx.guests.lastName, Type: "Adult" }] }],
          ClientReferenceId: ctx.clientReference,
          BookingReferenceId: ctx.clientReference,
          TotalFare: Math.round(fare * 100) / 100,
          EmailId: ctx.guests.email,
          PhoneNumber: ctx.guests.phone.replace(/\D/g, ""),
          BookingType: "Voucher",
          PaymentMode: "Limit",
        }),
      });
      ok(res.body);
      const conf = (res.body as { ConfirmationNumber?: string }).ConfirmationNumber ?? null;
      return { result: { status: conf ? "confirmed" : "pending", supplierRef: conf, hotelConfirmation: null }, raw: res.text };
    });
  },
  async getBooking(supplierRef, ctx) {
    return supplierCall<SupplierBookingResult>({ source: "tbo", operation: "getBooking", bookingId: ctx.bookingId, retries: 2 }, async () => {
      const res = await httpJson(url("/BookingDetail"), { method: "POST", headers: auth(), body: JSON.stringify({ ConfirmationNumber: supplierRef, PaymentMode: "Limit" }) });
      ok(res.body);
      const st = (res.body as { BookingDetail?: { BookingStatus?: string } }).BookingDetail?.BookingStatus ?? "";
      return { result: { status: /confirm/i.test(st) ? "confirmed" : /cancel|fail/i.test(st) ? "failed" : "pending", supplierRef, hotelConfirmation: null }, raw: res.text };
    });
  },
  async cancel(supplierRef, ctx) {
    return supplierCall({ source: "tbo", operation: "cancel", bookingId: ctx.bookingId }, async () => {
      const res = await httpJson(url("/Cancel"), { method: "POST", headers: auth(), body: JSON.stringify({ ConfirmationNumber: supplierRef }) });
      ok(res.body);
      return { result: { cancelled: true, penalty: null }, raw: res.text };
    });
  },
};
