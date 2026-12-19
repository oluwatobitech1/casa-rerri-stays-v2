import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "./db/client";

/**
 * Admin-editable settings (FR-9.2, 9.3, 11.6). Defaults apply until an
 * admin saves a value; the admin screens mark unconfirmed defaults.
 */
export interface SettingsMap {
  pricing: { vatPercent: number; serviceCharge: { type: "percent" | "fixed"; value: number; refundable: boolean }; confirmed: boolean };
  fx: {
    ngnPerUsd: number;
    asOf: string;
    confirmed: boolean;
    /** US$ per €1, for suppliers that price in euros (e.g. Hotelbeds test accounts). 0 = not set: euro-priced rooms are skipped. */
    usdPerEur?: number;
  };
  gateways: { paystack: { enabled: boolean; usdEnabled: boolean }; flutterwave: { enabled: boolean } };
  contact: {
    supportEmail: string;
    supportPhone: string;
    whatsappNumber: string; // international format, digits only, e.g. 2348012345678
    supportHours: string;
    address: string;
    socials: { instagram: string; facebook: string; x: string; linkedin: string };
  };
  booking: { holdMinutes: number; maxRooms: number; maxNights: number };
  /** Homepage hero photograph (uploaded in Admin → Content). Null shows the navy hero without a photo. */
  homepage: { heroImageUrl: string | null; heroImageAlt: string };
  /** Sign-up offer: percentage off the room price for signed-in customers (first paid booking only when firstBookingOnly). */
  memberDiscount: { enabled: boolean; percent: number; firstBookingOnly: boolean };
}

export const SETTING_DEFAULTS: SettingsMap = {
  pricing: { vatPercent: 7.5, serviceCharge: { type: "percent", value: 5, refundable: false }, confirmed: false },
  fx: { ngnPerUsd: 1550, asOf: "2026-12-16", confirmed: false, usdPerEur: 0 },
  gateways: { paystack: { enabled: true, usdEnabled: false }, flutterwave: { enabled: true } },
  contact: {
    // Business contact details supplied by the owner (Dec 2026). Admin → Site content overrides these.
    supportEmail: "info@casarerri.ng",
    supportPhone: "+234 803 300 2585",
    whatsappNumber: "2348033002585",
    supportHours: "",
    address: "Gudu-Apo District, Abuja, Nigeria",
    socials: { instagram: "", facebook: "", x: "", linkedin: "" },
  },
  booking: { holdMinutes: 20, maxRooms: 5, maxNights: 30 },
  homepage: { heroImageUrl: null, heroImageAlt: "" },
  memberDiscount: { enabled: true, percent: 10, firstBookingOnly: true },
};

export async function getSetting<K extends keyof SettingsMap>(key: K): Promise<SettingsMap[K]> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, key) });
  const def = SETTING_DEFAULTS[key];
  if (!row) return def;
  const v = row.value as Partial<SettingsMap[K]>;
  return typeof def === "object" ? ({ ...def, ...v } as SettingsMap[K]) : (v as SettingsMap[K]);
}

export async function getSettings(): Promise<SettingsMap> {
  const rows = await db.select().from(schema.settings);
  const out = structuredClone(SETTING_DEFAULTS) as SettingsMap;
  for (const r of rows) {
    const k = r.key as keyof SettingsMap;
    if (k in out) (out as unknown as Record<string, unknown>)[k] = { ...(out[k] as object), ...(r.value as object) };
  }
  return out;
}

export async function setSetting<K extends keyof SettingsMap>(key: K, value: SettingsMap[K], userId?: string) {
  await db
    .insert(schema.settings)
    .values({ key, value: value as never, updatedBy: userId ?? null, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: value as never, updatedBy: userId ?? null, updatedAt: new Date() } });
}
