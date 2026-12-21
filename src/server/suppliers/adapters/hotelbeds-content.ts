import "server-only";
import { and, gt, inArray } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { env } from "../../config/server-env";
import { httpJson, supplierCall } from "../log";
import type { NetHotel } from "../types";

/**
 * Hotelbeds Content API: photos, description and address for the hotels the
 * Booking API returns (it sends only names and prices). Content changes
 * rarely, so each hotel's content is cached for a week and fetched in batches.
 * Any failure leaves the hotels as they were: content never blocks a search.
 */

const PHOTO_BASE = "https://photos.hotelbeds.com/giata/";
const TTL_MS = 7 * 86400_000;
const BATCH = 50;
const BUDGET_MS = 6_000;

export interface HotelContent {
  photos: { src: string; alt: string }[];
  roomPhotos: Record<string, string>;
  description: string[];
  address: string;
}

interface HbImage {
  path: string;
  imageTypeCode?: string;
  order?: number;
  visualOrder?: number;
  roomCode?: string;
}
interface HbContentHotel {
  code: number;
  name?: { content?: string };
  description?: { content?: string };
  address?: { content?: string };
  city?: { content?: string };
  images?: HbImage[];
}

/** Largest picture first in the URL; the browser loader swaps the size folder (see SmartImage). */
export const photoUrl = (path: string) => `${PHOTO_BASE}bigger/${path.replace(/^\/+/, "")}`;

export function toContent(h: HbContentHotel): HotelContent {
  const name = h.name?.content ?? "Hotel";
  const imgs = [...(h.images ?? [])].filter((i) => i.path);
  // general/exterior pictures first, then the supplier's own order
  const rank = (i: HbImage) => (i.imageTypeCode === "GEN" ? 0 : i.imageTypeCode === "HAB" ? 2 : 1);
  imgs.sort((a, b) => rank(a) - rank(b) || (a.visualOrder ?? a.order ?? 99) - (b.visualOrder ?? b.order ?? 99));
  const seen = new Set<string>();
  const photos = imgs
    .filter((i) => !seen.has(i.path) && seen.add(i.path))
    .slice(0, 14)
    .map((i, n) => ({ src: photoUrl(i.path), alt: n === 0 ? name : `${name}, photo ${n + 1}` }));
  const roomPhotos: Record<string, string> = {};
  for (const i of imgs) if (i.roomCode && !roomPhotos[i.roomCode]) roomPhotos[i.roomCode] = photoUrl(i.path);
  const description = (h.description?.content ?? "")
    .split(/\n+|(?<=\.)\s{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const address = [h.address?.content, h.city?.content].filter(Boolean).join(", ");
  return { photos, roomPhotos, description, address };
}

async function fetchContent(codes: string[]): Promise<Record<string, HotelContent>> {
  const out: Record<string, HotelContent> = {};
  // lazy import keeps the adapter → content dependency one-way
  const { headers } = await import("./hotelbeds.adapter");
  for (let i = 0; i < codes.length; i += BATCH) {
    const batch = codes.slice(i, i + BATCH);
    // Ask only for the fields we show (much smaller replies); if Hotelbeds rejects the list, ask for all.
    const url = (fields: string) =>
      `${env().HOTELBEDS_API_BASE}/hotel-content-api/1.0/hotels?codes=${batch.join(",")}&fields=${fields}&language=ENG&from=1&to=${batch.length}&useSecondaryLanguage=false`;
    const call = (fields: string) =>
      supplierCall({ source: "hotelbeds", operation: "content", request: { codes: batch, fields } }, async () => {
        const res = await httpJson(url(fields), { headers: headers(), timeoutMs: BUDGET_MS });
        return { result: ((res.body as { hotels?: HbContentHotel[] })?.hotels ?? []) as HbContentHotel[], raw: res.text };
      });
    const hotels = await call("name,description,address,city,images").catch(() => call("all"));
    for (const h of hotels) out[String(h.code)] = toContent(h);
    // remember hotels with no content too, so they aren't requested on every search
    for (const c of batch) out[c] ??= { photos: [], roomPhotos: {}, description: [], address: "" };
  }
  return out;
}

async function contentFor(codes: string[]): Promise<Record<string, HotelContent>> {
  if (!codes.length) return {};
  const keys = codes.map((c) => `hbcontent:${c}`);
  const rows = await db
    .select()
    .from(schema.searchCache)
    .where(and(inArray(schema.searchCache.key, keys), gt(schema.searchCache.expiresAt, new Date())));
  const found: Record<string, HotelContent> = {};
  for (const r of rows) found[r.key.slice("hbcontent:".length)] = r.payload as HotelContent;
  const missing = codes.filter((c) => !found[c]);
  if (missing.length) {
    const fresh = await fetchContent(missing);
    const expiresAt = new Date(Date.now() + TTL_MS);
    for (const [code, payload] of Object.entries(fresh)) {
      found[code] = payload;
      await db
        .insert(schema.searchCache)
        .values({ key: `hbcontent:${code}`, payload: payload as never, expiresAt })
        .onConflictDoUpdate({ target: schema.searchCache.key, set: { payload: payload as never, expiresAt } });
    }
  }
  return found;
}

export function applyContent(n: NetHotel, c: HotelContent | undefined): NetHotel {
  if (!c) return n;
  const hotel = { ...n.hotel };
  if (c.photos.length) hotel.photos = c.photos.map((p) => ({ src: p.src, alt: p.alt, tone: "dusk" as const }));
  if (c.description.length) {
    hotel.description = c.description;
    const first = c.description[0]!;
    hotel.summary = first.length > 180 ? `${first.slice(0, 177).replace(/\s+\S*$/, "")}…` : first;
  }
  if (c.address) hotel.address = c.address;
  const rooms = n.rooms.map((r) => (c.roomPhotos[r.id] ? { ...r, photo: { src: c.roomPhotos[r.id], alt: r.name, tone: "dusk" as const } } : r));
  return { hotel, rooms };
}

/** Adds photos and descriptions; returns the hotels unchanged if content is slow or fails. */
export async function withContent(hotels: NetHotel[]): Promise<NetHotel[]> {
  if (!hotels.length) return hotels;
  try {
    const content = await Promise.race([
      contentFor(hotels.map((h) => h.hotel.id)),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("content timeout")), BUDGET_MS + 1_000)),
    ]);
    return hotels.map((h) => applyContent(h, content[h.hotel.id]));
  } catch {
    return hotels;
  }
}
