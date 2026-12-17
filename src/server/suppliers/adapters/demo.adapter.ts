import "server-only";
import type { PublicHotel, SearchCriteria } from "@/lib/types";
import { env } from "../../config/server-env";
import { eachNight } from "../../dates";
import { randomToken } from "../../security/crypto";
import type { NetHotel, NetRate, SupplierAdapter } from "../types";
import { policyFromTiers, nonRefundablePolicy } from "./shared";

/**
 * DEMONSTRATION SUPPLIER — clearly labelled mock data used to exercise the
 * external-supplier path (USD pricing, FX, supplier booking, failure handling)
 * until Hotelbeds, RateHawk or TBO grants sandbox access.
 * Enabled only when MOCK_SUPPLIER_ENABLED=true and never in production.
 * Every hotel is flagged isDemo and shown as a demonstration listing.
 * Test hook: a lead guest surname of "Supplierfail" makes book() fail.
 */
const HOTELS: (Omit<PublicHotel, "source" | "inventory" | "isDemo" | "slug"> & { rooms: { id: string; name: string; bed: string; sizeSqm: number; maxAdults: number; maxChildren: number; highlights: string[]; usd: number }[] })[] = [
  {
    id: "dxb-creekside",
    name: "Creekside Hotel",
    type: "Hotel",
    stars: 5,
    guestRating: { score: 9.0, count: 2210, provider: "Demo supplier reviews" },
    destinationId: "dubai",
    area: "Dubai Creek",
    city: "Dubai",
    country: "United Arab Emirates",
    address: "Dubai Creek, Dubai",
    summary: "Five-star creekside hotel with a spa, three restaurants and a rooftop pool.",
    description: ["A full-service five-star hotel on the creek, close to the souks and a short ride to Downtown.", "Demonstration listing from the mock supplier feed."],
    facilities: ["wifi", "pool", "spa", "gym", "restaurant", "air-conditioning", "airport-shuttle", "concierge", "family-rooms"],
    checkInFrom: "15:00",
    checkOutUntil: "12:00",
    photos: [
      { alt: "Rooftop pool", tone: "dusk" },
      { alt: "Creek view room", tone: "linen" },
      { alt: "Spa", tone: "stone" },
    ],
    rooms: [
      { id: "deluxe", name: "Deluxe Creek View", bed: "1 king bed", sizeSqm: 40, maxAdults: 2, maxChildren: 1, highlights: ["Creek view", "Bathtub"], usd: 180 },
      { id: "suite", name: "Creek Suite", bed: "1 king bed · sofa bed", sizeSqm: 72, maxAdults: 3, maxChildren: 2, highlights: ["Separate living room", "Club lounge"], usd: 330 },
    ],
  },
  {
    id: "lon-kensington",
    name: "Kensington Townhouse",
    type: "Boutique hotel",
    stars: 4,
    guestRating: { score: 8.8, count: 1544, provider: "Demo supplier reviews" },
    destinationId: "london",
    area: "South Kensington",
    city: "London",
    country: "United Kingdom",
    address: "South Kensington, London",
    summary: "Georgian townhouse hotel near the museums and Hyde Park.",
    description: ["A converted townhouse with quiet rooms, a library lounge and breakfast in the garden room.", "Demonstration listing from the mock supplier feed."],
    facilities: ["wifi", "restaurant", "concierge", "air-conditioning"],
    checkInFrom: "15:00",
    checkOutUntil: "11:00",
    photos: [
      { alt: "Townhouse facade", tone: "stone" },
      { alt: "Double room", tone: "linen" },
    ],
    rooms: [{ id: "double", name: "Classic Double", bed: "1 double bed", sizeSqm: 18, maxAdults: 2, maxChildren: 0, highlights: ["Garden view"], usd: 220 }],
  },
  {
    id: "acc-palms",
    name: "The Palms Residence",
    type: "Serviced apartment",
    stars: 4,
    guestRating: { score: 8.7, count: 402, provider: "Demo supplier reviews" },
    destinationId: "accra",
    area: "Airport Residential",
    city: "Accra",
    country: "Ghana",
    address: "Airport Residential Area, Accra",
    summary: "Serviced apartments ten minutes from Kotoka International Airport.",
    description: ["Bright apartments with kitchens and a pool, a short drive from the airport and Osu.", "Demonstration listing from the mock supplier feed."],
    facilities: ["wifi", "pool", "air-conditioning", "kitchen", "gym", "airport-shuttle", "parking"],
    checkInFrom: "15:00",
    checkOutUntil: "11:00",
    photos: [
      { alt: "Apartment terrace", tone: "clay" },
      { alt: "Bedroom", tone: "linen" },
    ],
    rooms: [{ id: "one-bed", name: "One-Bedroom Apartment", bed: "1 king bed", sizeSqm: 55, maxAdults: 2, maxChildren: 1, highlights: ["Kitchen", "Terrace"], usd: 95 }],
  },
];

const enabled = () => env().MOCK_SUPPLIER_ENABLED === "true" && env().NEXT_PUBLIC_APP_ENV !== "production";

function build(h: (typeof HOTELS)[number], c: SearchCriteria): NetHotel {
  const nights = eachNight(c.checkIn, c.checkOut);
  const deadline = new Date(`${c.checkIn}T00:00:00Z`);
  deadline.setUTCDate(deadline.getUTCDate() - 2);
  return {
    hotel: { ...h, slug: `demo-supplier--${h.id}`, source: "demo-supplier", inventory: "supplier", isDemo: true },
    rooms: h.rooms.map((r) => {
      const mk = (refundable: boolean, board: NetRate["board"], usd: number): NetRate => ({
        rateKey: `demo|${h.id}|${r.id}|${board}|${refundable ? "R" : "N"}|${c.checkIn}|${c.checkOut}|${c.rooms}`,
        source: "demo-supplier",
        supplierHotelId: h.id,
        roomId: r.id,
        board,
        refundable,
        cancellationPolicy: refundable ? policyFromTiers([{ from: deadline.toISOString(), amount: usd * nights.length * c.rooms }], usd * nights.length * c.rooms, "USD") : nonRefundablePolicy,
        nightlyNet: nights.map((date) => ({ date, amount: usd })),
        netCurrency: "USD",
      });
      return {
        id: r.id,
        name: r.name,
        bed: r.bed,
        sizeSqm: r.sizeSqm,
        maxAdults: r.maxAdults,
        maxChildren: r.maxChildren,
        highlights: r.highlights,
        photo: { alt: r.name, tone: "linen" },
        available: 4,
        rates: [mk(false, "room-only", Math.round(r.usd * 0.9)), mk(true, "breakfast", r.usd)],
      };
    }),
  };
}

export const demoSupplierAdapter: SupplierAdapter = {
  id: "demo-supplier",
  displayName: "Demonstration supplier (mock data)",
  isConfigured: enabled,
  async search(c) {
    const q = c.destination.trim().toLowerCase();
    return HOTELS.filter((h) => !q || [h.city, h.area, h.name, h.country, h.destinationId ?? ""].some((v) => v.toLowerCase().includes(q))).map((h) => build(h, c));
  },
  async getHotel(id, c) {
    const h = HOTELS.find((x) => x.id === id);
    return h ? build(h, c) : null;
  },
  async checkRate(rateKey, c) {
    const [, hid, rid] = rateKey.split("|");
    const h = HOTELS.find((x) => x.id === hid);
    const rate = h ? build(h, c).rooms.find((r) => r.id === rid)?.rates.find((r) => r.rateKey === rateKey) : undefined;
    return rate ? { bookable: true, rate } : { bookable: false, rate: null, reason: "Rate no longer available" };
  },
  async book(_rateKey, ctx) {
    if (ctx.guests.lastName.toLowerCase() === "supplierfail") return { status: "failed", supplierRef: null, hotelConfirmation: null, message: "Demo supplier rejected the booking (test hook)" };
    return { status: "confirmed", supplierRef: `DEMO-${ctx.clientReference}`, hotelConfirmation: `DEMOHTL-${randomToken(4).replace(/[^A-Za-z0-9]/g, "").toUpperCase()}` };
  },
  async getBooking(supplierRef) {
    return { status: "confirmed", supplierRef, hotelConfirmation: null };
  },
  async cancel() {
    return { cancelled: true, penalty: null };
  },
};
