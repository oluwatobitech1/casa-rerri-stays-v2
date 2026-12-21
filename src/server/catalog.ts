import "server-only";
import { and, asc, desc, eq, gt, inArray, min } from "drizzle-orm";
import { cache } from "react";
import type { Destination, HotelWithRooms, PhotoTone, PricedRate, PricedRoom, PublicHotel, SearchCriteria, SearchResult, SourceId } from "@/lib/types";
import { db, schema } from "./db/client";
import { quote, markupPercentFor, type MarkupRuleLite } from "./pricing";
import { getSettings, type SettingsMap } from "./settings";
import { sha256 } from "./security/crypto";
import { casaRerriAdapter, toPublicHotel } from "./suppliers/adapters/casa-rerri.adapter";
import { demoSupplierAdapter } from "./suppliers/adapters/demo.adapter";
import { hotelbedsAdapter } from "./suppliers/adapters/hotelbeds.adapter";
import { ratehawkAdapter } from "./suppliers/adapters/ratehawk.adapter";
import { tboAdapter } from "./suppliers/adapters/tbo.adapter";
import type { NetHotel, NetRate, SupplierAdapter } from "./suppliers/types";

/**
 * Catalogue service: orchestrates adapters (FR-2.1), caches supplier
 * searches for 10 minutes (FR-2.5) and prices every rate on the server.
 */

export const ADAPTERS: SupplierAdapter[] = [casaRerriAdapter, hotelbedsAdapter, ratehawkAdapter, tboAdapter, demoSupplierAdapter];
export const SUPPLIER_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 10 * 60_000;
const EXTERNAL = new Set<SourceId>(["hotelbeds", "ratehawk", "tbo", "demo-supplier"]);

export function adapterFor(source: string): SupplierAdapter {
  const a = ADAPTERS.find((x) => x.id === source);
  if (!a) throw new Error(`Unknown source ${source}`);
  return a;
}

/** Supplier hotels use "<source>--<id>"; anything else is an own-inventory slug. */
export function parseHotelSlug(slug: string): { source: SourceId; id: string } {
  const i = slug.indexOf("--");
  if (i > 0) {
    const source = slug.slice(0, i) as SourceId;
    if (EXTERNAL.has(source)) return { source, id: slug.slice(i + 2) };
  }
  return { source: "casa-rerri", id: slug };
}

export interface PricingContext {
  pricing: SettingsMap["pricing"];
  fx: SettingsMap["fx"];
  markupRules: MarkupRuleLite[];
}

export const pricingContext = cache(async (): Promise<PricingContext> => {
  const [s, rules] = await Promise.all([getSettings(), db.select().from(schema.markupRules).where(eq(schema.markupRules.active, true))]);
  return { pricing: s.pricing, fx: s.fx, markupRules: rules.map((r) => ({ scope: r.scope, scopeKey: r.scopeKey, percent: r.percent, active: r.active })) };
});

export function priceRate(rate: NetRate, rooms: number, destinationId: string | null, ctx: PricingContext, currency: "NGN" | "USD" = "NGN"): PricedRate {
  const q = quote({
    nightlyNet: rate.nightlyNet,
    netCurrency: rate.netCurrency,
    rooms,
    source: rate.source,
    destinationId,
    chargeCurrency: currency,
    pricing: ctx.pricing,
    fx: ctx.fx,
    markupRules: ctx.markupRules,
  });
  return {
    rateKey: rate.rateKey,
    board: rate.board,
    refundable: rate.refundable,
    freeCancellationUntil: rate.refundable ? (rate.cancellationPolicy.find((p) => p.penaltyFraction === 0)?.until ?? null) : null,
    cancellationPolicy: rate.cancellationPolicy,
    nightly: q.nightly,
    roomTotal: q.roomTotal,
    taxes: q.taxes,
    serviceCharge: q.serviceCharge,
    total: q.total,
    currency: q.currency,
  };
}

export function fitsParty(room: { maxAdults: number; maxChildren: number; available: number | null }, c: SearchCriteria) {
  return room.maxAdults * c.rooms >= c.adults && room.maxChildren * c.rooms >= c.children && (room.available === null || room.available >= c.rooms);
}

function priceHotel(n: NetHotel, c: SearchCriteria, ctx: PricingContext): HotelWithRooms {
  const rooms: PricedRoom[] = n.rooms.map((r) => ({
    id: r.id,
    name: r.name,
    bed: r.bed,
    sizeSqm: r.sizeSqm ?? null,
    maxAdults: r.maxAdults,
    maxChildren: r.maxChildren,
    highlights: r.highlights,
    photo: r.photo,
    available: r.available,
    fitsParty: fitsParty(r, c),
    rates: r.rates.map((rate) => priceRate(rate, c.rooms, n.hotel.destinationId, ctx)),
  }));
  return { hotel: n.hotel, rooms };
}

async function withCache<T>(key: string, fn: () => Promise<T>, ttlMs: number | ((value: T) => number) = CACHE_TTL_MS): Promise<T> {
  const row = await db.query.searchCache.findFirst({ where: and(eq(schema.searchCache.key, key), gt(schema.searchCache.expiresAt, new Date())) });
  if (row) return row.payload as T;
  const value = await fn();
  const expiresAt = new Date(Date.now() + (typeof ttlMs === "function" ? ttlMs(value) : ttlMs));
  await db
    .insert(schema.searchCache)
    .values({ key, payload: value as never, expiresAt })
    .onConflictDoUpdate({ target: schema.searchCache.key, set: { payload: value as never, expiresAt } });
  return value;
}

function timeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${label} timed out after ${ms} ms`)), ms))]);
}

export interface SearchOutcome {
  results: SearchResult[];
  failures: { source: string; reason: string }[];
  fx: number;
}

export async function searchHotels(c: SearchCriteria): Promise<SearchOutcome> {
  const ctx = await pricingContext();
  const active = ADAPTERS.filter((a) => a.isConfigured());
  const settled = await Promise.allSettled(
    active.map((a) => {
      const run = () => a.search(c);
      const p = EXTERNAL.has(a.id) ? withCache(`search:${a.id}:${sha256(JSON.stringify(c))}`, run) : run();
      return timeout(p, SUPPLIER_TIMEOUT_MS, a.displayName);
    }),
  );
  const results: SearchResult[] = [];
  const failures: SearchOutcome["failures"] = [];
  settled.forEach((s, i) => {
    if (s.status === "rejected") {
      failures.push({ source: active[i]!.id, reason: String((s.reason as Error)?.message ?? s.reason) });
      return;
    }
    for (const n of s.value) {
      const priced = priceHotel(n, c, ctx);
      const rates = priced.rooms.filter((r) => r.fitsParty).flatMap((r) => r.rates);
      if (!rates.length) continue;
      const cheapest = rates.reduce((a, b) => (b.total < a.total ? b : a));
      results.push({
        hotel: priced.hotel,
        from: { total: cheapest.total, nightly: Math.round(cheapest.roomTotal / Math.max(1, cheapest.nightly.length)), board: cheapest.board, refundable: cheapest.refundable, currency: cheapest.currency },
        boards: [...new Set(rates.map((r) => r.board))],
        hasFreeCancellation: rates.some((r) => r.refundable),
      });
    }
  });
  return { results, failures, fx: ctx.fx.ngnPerUsd };
}

export async function getHotelPriced(slug: string, c: SearchCriteria): Promise<HotelWithRooms | null> {
  const { source, id } = parseHotelSlug(slug);
  const adapter = adapterFor(source);
  if (!adapter.isConfigured()) return null;
  const n = await adapter.getHotel(id, c);
  if (!n) return null;
  return priceHotel(n, c, await pricingContext());
}

/** Lightweight hotel lookup for metadata/SEO (own inventory only). */
export async function getOwnHotelMeta(slug: string): Promise<PublicHotel | null> {
  const p = await db.query.properties.findFirst({ where: and(eq(schema.properties.slug, slug), eq(schema.properties.status, "active")) });
  if (!p) return null;
  const imgs = await db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, p.id));
  return toPublicHotel(p, imgs);
}

export async function activePropertySlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db.select({ slug: schema.properties.slug, updatedAt: schema.properties.updatedAt }).from(schema.properties).where(eq(schema.properties.status, "active"));
}

/** Featured own-inventory stays with a "from, per night" price (after markup, before taxes). */
export async function featuredHotels(limit = 6, opts: { featuredOnly?: boolean; source?: "casa-rerri" | "partner" } = {}): Promise<{ hotel: PublicHotel; fromNightly: number }[]> {
  const ctx = await pricingContext();
  const { featuredOnly = true, source } = opts;
  const props = await db
    .select()
    .from(schema.properties)
    .where(
      and(
        eq(schema.properties.status, "active"),
        featuredOnly ? eq(schema.properties.featured, true) : undefined,
        source ? eq(schema.properties.source, source) : undefined,
      ),
    )
    .orderBy(desc(schema.properties.featured), schema.properties.name)
    .limit(limit);
  if (!props.length) return [];
  const ids = props.map((p) => p.id);
  const [imgs, mins] = await Promise.all([
    db.select().from(schema.propertyImages).where(inArray(schema.propertyImages.propertyId, ids)),
    db
      .select({ propertyId: schema.roomTypes.propertyId, net: min(schema.ratePlans.netPrice), currency: schema.ratePlans.currency })
      .from(schema.ratePlans)
      .innerJoin(schema.roomTypes, eq(schema.roomTypes.id, schema.ratePlans.roomTypeId))
      .where(and(inArray(schema.roomTypes.propertyId, ids), eq(schema.ratePlans.active, true), eq(schema.roomTypes.active, true)))
      .groupBy(schema.roomTypes.propertyId, schema.ratePlans.currency),
  ]);
  return props.map((p) => {
    const m = mins.find((x) => x.propertyId === p.id);
    const pct = markupPercentFor(ctx.markupRules, "casa-rerri", p.destinationId);
    const net = Number(m?.net ?? 0) * (m?.currency === "USD" ? ctx.fx.ngnPerUsd : 1);
    return { hotel: toPublicHotel(p, imgs.filter((i) => i.propertyId === p.id)), fromNightly: Math.round(net * (1 + pct / 100)) };
  });
}

export async function listDestinations(featuredOnly = true): Promise<Destination[]> {
  const rows = await db
    .select()
    .from(schema.destinations)
    .where(featuredOnly ? eq(schema.destinations.featured, true) : undefined)
    .orderBy(asc(schema.destinations.sort));
  return rows.map((d) => ({ id: d.id, name: d.name, country: d.country, blurb: d.blurb, photo: { src: d.imageUrl, alt: `${d.name}, ${d.country}`, tone: d.tone as PhotoTone } }));
}

/** Autocomplete suggestions (FR-1.1): destinations, then own hotels. */
export async function suggestions(): Promise<{ label: string; detail: string; kind: "destination" | "hotel" }[]> {
  const [dests, props] = await Promise.all([
    db.select().from(schema.destinations).orderBy(asc(schema.destinations.sort)),
    db.select({ name: schema.properties.name, area: schema.properties.area, city: schema.properties.city }).from(schema.properties).where(eq(schema.properties.status, "active")),
  ]);
  return [
    ...dests.map((d) => ({ label: d.name, detail: d.country, kind: "destination" as const })),
    ...props.map((p) => ({ label: p.name, detail: `${p.area}, ${p.city}`, kind: "hotel" as const })),
  ];
}

/* ── Homepage content (Day 2) ─────────────────────────── */

export interface OfferView {
  id: string;
  title: string;
  description: string;
  photo: { src: string | null; alt: string; tone: PhotoTone };
  ctaLabel: string;
  ctaHref: string;
  isDemo: boolean;
}

export async function listOffers(): Promise<OfferView[]> {
  const rows = await db.select().from(schema.offers).where(eq(schema.offers.active, true)).orderBy(asc(schema.offers.sort));
  return rows.map((o) => ({ id: o.id, title: o.title, description: o.description, photo: { src: o.imageUrl, alt: o.title, tone: o.tone as PhotoTone }, ctaLabel: o.ctaLabel, ctaHref: o.ctaHref, isDemo: o.isDemo }));
}

export async function listTestimonials() {
  return db.select().from(schema.testimonials).where(eq(schema.testimonials.active, true)).orderBy(asc(schema.testimonials.sort)).limit(6);
}

/** Accommodation categories with live counts — new property types appear automatically. */
export async function accommodationCategories(): Promise<{ type: string; count: number; tone: PhotoTone; imageUrl: string | null }[]> {
  const props = await db.select({ id: schema.properties.id, type: schema.properties.type }).from(schema.properties).where(eq(schema.properties.status, "active"));
  const imgs = props.length ? await db.select().from(schema.propertyImages).where(inArray(schema.propertyImages.propertyId, props.map((p) => p.id))) : [];
  const tones: PhotoTone[] = ["linen", "dusk", "sage", "clay", "stone"];
  const byType = new Map<string, string[]>();
  for (const p of props) byType.set(p.type, [...(byType.get(p.type) ?? []), p.id]);
  return [...byType.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([type, ids], i) => ({ type, count: ids.length, tone: tones[i % tones.length]!, imageUrl: imgs.find((im) => ids.includes(im.propertyId) && im.url)?.url ?? null }));
}

/**
 * Live stays for the homepage: real availability searches (2 adults, 2 nights) across every
 * connected source, so each price is a genuine quote for the dates shown with it.
 *  - Searches two weeks out first; if that finds fewer hotels than needed, the following weeks
 *    fill the rest (each hotel keeps its own dates).
 *  - Fresh results are cached for 6 hours (10 minutes if a supplier failed), well inside quotas.
 *  - The scheduled job (cron tick) refreshes them in the background, so visitors rarely wait.
 *  - If a fresh search is slow or fails, the last real results (up to 7 days old) are shown.
 */
export interface LiveStay extends SearchResult {
  checkIn: string;
  checkOut: string;
}
export interface LiveStays {
  destination: string;
  results: LiveStay[];
}

const LAST_GOOD_TTL_MS = 7 * 86400_000;
const isoInDays = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export async function liveStays(destination: string, limit = 6, waitMs = 9_000): Promise<LiveStays> {
  const dest = destination.toLowerCase();
  const lastKey = `home:last2:${dest}`;
  const firstIn = isoInDays(14);
  try {
    const out = await timeout(
      withCache(
        `home:v2:${dest}:${limit}:${firstIn}`,
        async () => {
          const picked: LiveStay[] = [];
          const seen = new Set<string>();
          let ok = true;
          for (const offset of [14, 21, 28]) {
            if (picked.length >= limit) break;
            const checkIn = isoInDays(offset);
            const checkOut = isoInDays(offset + 2);
            const r = await searchHotels({ destination, checkIn, checkOut, rooms: 1, adults: 2, children: 0, childAges: [] });
            if (r.failures.length) ok = false;
            const fresh = r.results
              .filter((x) => !x.hotel.isDemo && !seen.has(`${x.hotel.source}:${x.hotel.id}`))
              .sort((a, b) => Number(!!b.hotel.photos[0]?.src) - Number(!!a.hotel.photos[0]?.src) || b.hotel.stars - a.hotel.stars);
            for (const x of fresh) {
              if (picked.length >= limit) break;
              seen.add(`${x.hotel.source}:${x.hotel.id}`);
              picked.push({ ...x, checkIn, checkOut });
            }
          }
          const value = { destination, results: picked, ok };
          if (picked.length) {
            const expiresAt = new Date(Date.now() + LAST_GOOD_TTL_MS);
            await db
              .insert(schema.searchCache)
              .values({ key: lastKey, payload: value as never, expiresAt })
              .onConflictDoUpdate({ target: schema.searchCache.key, set: { payload: value as never, expiresAt } });
          }
          return value;
        },
        (v) => (v.ok ? 6 * 3600_000 : CACHE_TTL_MS),
      ),
      waitMs,
      "Homepage stays",
    );
    if (out.results.length) return { destination, results: out.results };
  } catch {
    // fall through to the last real results
  }
  const last = await db.query.searchCache.findFirst({ where: and(eq(schema.searchCache.key, lastKey), gt(schema.searchCache.expiresAt, new Date())) });
  const v = last?.payload as LiveStays | undefined;
  return { destination, results: v?.results ?? [] };
}

/** Called by the scheduled job so the homepage always has fresh real results waiting. */
export async function warmLiveStays() {
  const r = await Promise.allSettled([liveStays("Lagos", 6, 25_000), liveStays("Abuja", 3, 25_000)]);
  return r.map((x) => (x.status === "fulfilled" ? x.value.results.length : -1));
}
