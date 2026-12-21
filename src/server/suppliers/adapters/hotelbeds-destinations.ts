import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { env } from "../../config/server-env";
import { httpJson, supplierCall } from "../log";

/**
 * Turns what a guest types ("Port Harcourt", "Calabar", "Lekki, Lagos") into a Hotelbeds
 * destination code, using Hotelbeds' own list of destinations (Content API), cached for 30 days.
 * Covers every Nigerian city Hotelbeds has, plus the foreign cities we feature.
 * HOTELBEDS_DESTINATIONS (city:CODE pairs) still overrides any match.
 */

const COUNTRIES = ["NG", "GH", "AE", "GB", "KE", "ZA"];
const CACHE_KEY = "hbdest:v1";
const TTL_MS = 30 * 86400_000;

interface HbText {
  content?: string;
}
interface HbDestination {
  code: string;
  name?: HbText | string;
  countryCode?: string;
  zones?: { zoneCode?: number; name?: HbText | string }[];
}
export interface DestinationEntry {
  code: string;
  country: string;
  names: string[]; // normalised city name first, then its zones
}

const text = (t: HbText | string | undefined) => (typeof t === "string" ? t : (t?.content ?? ""));

/** "Port-Harcourt (Rivers State)" → "port harcourt"; "Lekki, Lagos" → "lekki lagos". */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(state|city|metropolis|fct|federal capital territory)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function toEntries(list: HbDestination[]): DestinationEntry[] {
  return list
    .filter((d) => d.code)
    .map((d) => ({
      code: d.code,
      country: d.countryCode ?? "",
      names: [norm(text(d.name)), ...(d.zones ?? []).map((z) => norm(text(z.name)))].filter(Boolean),
    }));
}

/** Best match: city name, then a zone (district) name, then the first part of "District, City". */
export function matchDestination(query: string, entries: DestinationEntry[]): string | null {
  const q = norm(query);
  if (!q) return null;
  const parts = query.split(",").map(norm).filter(Boolean);
  const tries = [q, ...parts.slice().reverse(), ...parts];
  for (const t of tries) {
    const city = entries.find((e) => e.names[0] === t);
    if (city) return city.code;
  }
  for (const t of tries) {
    const zone = entries.find((e) => e.names.slice(1).includes(t));
    if (zone) return zone.code;
  }
  const loose = entries.find((e) => e.names[0] && (e.names[0].startsWith(q) || q.startsWith(e.names[0])) && Math.min(q.length, e.names[0].length) >= 4);
  return loose?.code ?? null;
}

async function loadEntries(): Promise<DestinationEntry[]> {
  const row = await db.query.searchCache.findFirst({ where: and(eq(schema.searchCache.key, CACHE_KEY), gt(schema.searchCache.expiresAt, new Date())) });
  if (row) return row.payload as DestinationEntry[];
  const { headers } = await import("./hotelbeds.adapter");
  const url = `${env().HOTELBEDS_API_BASE}/hotel-content-api/1.0/locations/destinations?fields=all&countryCodes=${COUNTRIES.join(",")}&language=ENG&from=1&to=1000&useSecondaryLanguage=false`;
  const list = await supplierCall({ source: "hotelbeds", operation: "destinations", request: { countries: COUNTRIES } }, async () => {
    const res = await httpJson(url, { headers: headers(), timeoutMs: 8_000 });
    return { result: ((res.body as { destinations?: HbDestination[] })?.destinations ?? []) as HbDestination[], raw: res.text };
  });
  const entries = toEntries(list);
  if (entries.length) {
    const expiresAt = new Date(Date.now() + TTL_MS);
    await db
      .insert(schema.searchCache)
      .values({ key: CACHE_KEY, payload: entries as never, expiresAt })
      .onConflictDoUpdate({ target: schema.searchCache.key, set: { payload: entries as never, expiresAt } });
  }
  return entries;
}

export async function resolveDestination(query: string, overrides: Record<string, string>): Promise<string | null> {
  const typed = query.trim().toLowerCase();
  if (overrides[typed]) return overrides[typed]!;
  const first = typed.split(",")[0]!.trim();
  if (overrides[first]) return overrides[first]!;
  try {
    return matchDestination(query, await loadEntries());
  } catch {
    return null;
  }
}
