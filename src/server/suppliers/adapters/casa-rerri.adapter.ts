import "server-only";
import { and, asc, eq, gt, gte, ilike, inArray, lt, ne, or, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { addDaysISO, eachNight } from "../../dates";
import type { BoardType, FacilityId, PhotoTone, PolicyRule, PublicHotel, SearchCriteria } from "@/lib/types";
import type { NetRate, NetRoom, SupplierAdapter } from "../types";
import { SupplierError } from "../types";
import { randomToken } from "../../security/crypto";

/**
 * Casa Rerri's own and partner inventory, read from PostgreSQL (FR-5.2).
 * Availability = calendar allotment (or room default) minus rooms held by
 * unexpired drafts and paid/confirmed bookings.
 */

const HOLDING = sql`(${schema.bookings.status} in ('paid','confirmed','cancellation_requested','completed') or (${schema.bookings.status} in ('draft','awaiting_payment') and ${schema.bookings.holdExpiresAt} > now()))`;

export function ownPolicy(refundable: boolean, freeCancelDays: number, checkIn: string): PolicyRule[] {
  if (!refundable) {
    return [{ penaltyFraction: 1, text: "Non-refundable. The full amount is charged at booking and is not refunded if you cancel, change or do not arrive." }];
  }
  const deadlineDate = addDaysISO(checkIn, -freeCancelDays);
  const until = `${deadlineDate}T11:00:00.000Z`; // 12:00 Lagos time (UTC+1)
  const pretty = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(new Date(until));
  return [
    { until, penaltyFraction: 0, text: `Free cancellation until 12:00 (Lagos time) on ${pretty}.` },
    { penaltyFraction: 1, text: `Cancellations after 12:00 on ${pretty}, and no-shows, are charged the full room cost.` },
  ];
}

export function encodeRateKey(planId: string, c: Pick<SearchCriteria, "checkIn" | "checkOut" | "rooms">) {
  return `crs|${planId}|${c.checkIn}|${c.checkOut}|${c.rooms}`;
}
function decodeRateKey(key: string) {
  const [p, planId, checkIn, checkOut, rooms] = key.split("|");
  if (p !== "crs" || !planId || !checkIn || !checkOut || !rooms) throw new SupplierError("Invalid rate key", false);
  return { planId, checkIn, checkOut, rooms: Number(rooms) };
}

type PropertyRow = typeof schema.properties.$inferSelect;
type ImageRow = typeof schema.propertyImages.$inferSelect;

export function toPublicHotel(p: PropertyRow, images: ImageRow[]): PublicHotel {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    type: p.type,
    inventory: p.source === "partner" ? "partner" : "casa-rerri",
    source: "casa-rerri",
    stars: p.stars,
    // Demonstration listings never show review scores (no invented ratings)
    guestRating: !p.isDemo && p.guestRating != null && p.guestRatingCount ? { score: p.guestRating, count: p.guestRatingCount, provider: p.guestRatingProvider ?? "Guest reviews" } : null,
    destinationId: p.destinationId,
    area: p.area,
    city: p.city,
    country: p.country,
    address: p.address,
    summary: p.summary,
    description: p.description.split(/\n{2,}/).filter(Boolean),
    facilities: p.facilities as FacilityId[],
    checkInFrom: p.checkInFrom,
    checkOutUntil: p.checkOutUntil,
    photos: images.length
      ? images.sort((a, b) => a.sort - b.sort).map((i) => ({ src: i.url, alt: i.alt, tone: i.tone as PhotoTone }))
      : [{ src: null, alt: p.name, tone: "linen" }],
    isDemo: p.isDemo,
  };
}

async function loadRooms(propertyIds: string[], c: SearchCriteria, excludeBookingId?: string): Promise<Map<string, NetRoom[]>> {
  const out = new Map<string, NetRoom[]>();
  if (!propertyIds.length) return out;
  const rts = await db.select().from(schema.roomTypes).where(and(inArray(schema.roomTypes.propertyId, propertyIds), eq(schema.roomTypes.active, true))).orderBy(asc(schema.roomTypes.sort));
  if (!rts.length) return out;
  const rtIds = rts.map((r) => r.id);
  const nights = eachNight(c.checkIn, c.checkOut);
  const [plans, cal, held] = await Promise.all([
    db.select().from(schema.ratePlans).where(and(inArray(schema.ratePlans.roomTypeId, rtIds), eq(schema.ratePlans.active, true))),
    db.select().from(schema.availability).where(and(inArray(schema.availability.roomTypeId, rtIds), gte(schema.availability.date, c.checkIn), lt(schema.availability.date, c.checkOut))),
    db
      .select({ roomTypeId: schema.bookings.roomTypeId, checkIn: schema.bookings.checkIn, checkOut: schema.bookings.checkOut, rooms: schema.bookings.rooms })
      .from(schema.bookings)
      .where(
        and(
          inArray(schema.bookings.roomTypeId, rtIds),
          lt(schema.bookings.checkIn, c.checkOut),
          gt(schema.bookings.checkOut, c.checkIn),
          HOLDING,
          excludeBookingId ? ne(schema.bookings.id, excludeBookingId) : undefined,
        ),
      ),
  ]);
  for (const rt of rts) {
    let minLeft = Infinity;
    const priceByNight: { date: string; override: number | null }[] = [];
    let closed = false;
    for (const night of nights) {
      const row = cal.find((a) => a.roomTypeId === rt.id && a.date === night);
      if (row?.closed) closed = true;
      const allot = row?.allotment ?? rt.defaultAllotment;
      const used = held.filter((h) => h.roomTypeId === rt.id && h.checkIn <= night && h.checkOut > night).reduce((s, h) => s + h.rooms, 0);
      minLeft = Math.min(minLeft, allot - used);
      priceByNight.push({ date: night, override: row?.priceOverride ?? null });
    }
    const available = closed ? 0 : Math.max(0, minLeft);
    const rates: NetRate[] = plans
      .filter((p) => p.roomTypeId === rt.id)
      .sort((a, b) => a.netPrice - b.netPrice)
      .map((p) => ({
        rateKey: encodeRateKey(p.id, c),
        source: "casa-rerri" as const,
        supplierHotelId: rt.propertyId,
        roomId: rt.id,
        board: p.board as BoardType,
        refundable: p.refundable,
        cancellationPolicy: ownPolicy(p.refundable, p.freeCancelDays, c.checkIn),
        // date overrides replace the cheapest plan's price; other plans keep their difference
        nightlyNet: priceByNight.map((n) => ({ date: n.date, amount: n.override != null ? n.override + (p.netPrice - Math.min(...plans.filter((x) => x.roomTypeId === rt.id).map((x) => x.netPrice))) : p.netPrice })),
        netCurrency: p.currency,
      }));
    const room: NetRoom = {
      id: rt.id,
      name: rt.name,
      bed: rt.bed,
      sizeSqm: rt.sizeSqm,
      maxAdults: rt.maxAdults,
      maxChildren: rt.maxChildren,
      highlights: rt.highlights,
      photo: { src: rt.imageUrl, alt: `${rt.name}`, tone: rt.tone as PhotoTone },
      available,
      rates,
    };
    const list = out.get(rt.propertyId) ?? [];
    list.push(room);
    out.set(rt.propertyId, list);
  }
  return out;
}

async function properties(where: ReturnType<typeof and>) {
  const props = await db.select().from(schema.properties).where(where);
  const imgs = props.length ? await db.select().from(schema.propertyImages).where(inArray(schema.propertyImages.propertyId, props.map((p) => p.id))) : [];
  return props.map((p) => ({ p, images: imgs.filter((i) => i.propertyId === p.id) }));
}

export const casaRerriAdapter: SupplierAdapter = {
  id: "casa-rerri",
  displayName: "Casa Rerri inventory",
  isConfigured: () => true,

  async search(c) {
    const q = c.destination.trim();
    const like = `%${q}%`;
    const found = await properties(
      and(
        eq(schema.properties.status, "active"),
        q
          ? or(
              ilike(schema.properties.city, like),
              ilike(schema.properties.area, like),
              ilike(schema.properties.name, like),
              ilike(schema.properties.country, like),
              ilike(schema.properties.destinationId, like),
            )
          : undefined,
      ),
    );
    const rooms = await loadRooms(found.map((f) => f.p.id), c);
    return found.map(({ p, images }) => ({ hotel: toPublicHotel(p, images), rooms: rooms.get(p.id) ?? [] }));
  },

  async getHotel(idOrSlug, c) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const [found] = await properties(and(eq(schema.properties.status, "active"), isUuid ? eq(schema.properties.id, idOrSlug) : eq(schema.properties.slug, idOrSlug)));
    if (!found) return null;
    const rooms = await loadRooms([found.p.id], c);
    return { hotel: toPublicHotel(found.p, found.images), rooms: rooms.get(found.p.id) ?? [] };
  },

  async checkRate(rateKey, c) {
    const k = decodeRateKey(rateKey);
    if (k.checkIn !== c.checkIn || k.checkOut !== c.checkOut || k.rooms !== c.rooms) return { bookable: false, rate: null, reason: "Stay details changed" };
    const plan = await db.query.ratePlans.findFirst({ where: eq(schema.ratePlans.id, k.planId) });
    if (!plan || !plan.active) return { bookable: false, rate: null, reason: "Rate no longer offered" };
    const rt = await db.query.roomTypes.findFirst({ where: eq(schema.roomTypes.id, plan.roomTypeId) });
    if (!rt) return { bookable: false, rate: null, reason: "Room no longer offered" };
    const rooms = await loadRooms([rt.propertyId], c);
    const room = rooms.get(rt.propertyId)?.find((r) => r.id === rt.id);
    const rate = room?.rates.find((r) => r.rateKey === rateKey) ?? null;
    if (!room || !rate) return { bookable: false, rate: null, reason: "Room not available" };
    if ((room.available ?? 0) < c.rooms) return { bookable: false, rate, reason: "Not enough rooms left for these dates" };
    return { bookable: true, rate };
  },

  async book(rateKey, ctx) {
    const k = decodeRateKey(rateKey);
    return db.transaction(async (tx) => {
      const plan = await tx.query.ratePlans.findFirst({ where: eq(schema.ratePlans.id, k.planId) });
      if (!plan) return { status: "failed" as const, supplierRef: null, hotelConfirmation: null, message: "Rate plan missing" };
      // serialise bookings for this room type so two payments can't take the last room
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${plan.roomTypeId}))`);
      const rooms = await loadRooms([ctx.supplierHotelId], ctx.criteria, ctx.bookingId);
      const room = rooms.get(ctx.supplierHotelId)?.find((r) => r.id === plan.roomTypeId);
      if (!room || (room.available ?? 0) < ctx.criteria.rooms) {
        return { status: "failed" as const, supplierRef: null, hotelConfirmation: null, message: "No longer available for these dates" };
      }
      return { status: "confirmed" as const, supplierRef: ctx.clientReference, hotelConfirmation: `CR-${randomToken(6).replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase()}` };
    });
  },

  async getBooking(supplierRef, ctx) {
    const b = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, ctx.bookingId) });
    if (!b) return { status: "failed", supplierRef, hotelConfirmation: null, message: "Unknown booking" };
    return { status: b.hotelConfirmation ? "confirmed" : "pending", supplierRef, hotelConfirmation: b.hotelConfirmation };
  },

  async cancel() {
    // Own inventory: releasing the booking (status change) frees the room.
    return { cancelled: true, penalty: null };
  },
};
