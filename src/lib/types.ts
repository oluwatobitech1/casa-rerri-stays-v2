/**
 * Public (client-safe) shapes. Server adapters normalise every source into
 * these, and every price here was computed on the server (FR-5.4, FR-9).
 */

export type CurrencyCode = "NGN" | "USD";
export type InventorySource = "casa-rerri" | "partner" | "supplier";
export type SourceId = "casa-rerri" | "hotelbeds" | "ratehawk" | "tbo" | "demo-supplier";
export type BoardType = "room-only" | "breakfast" | "half-board" | "full-board" | "all-inclusive";
export type PhotoTone = "dusk" | "linen" | "stone" | "sage" | "clay" | "night";
export type PaymentGatewayId = "paystack" | "flutterwave";

export type FacilityId =
  | "wifi" | "pool" | "gym" | "parking" | "airport-shuttle" | "restaurant" | "spa" | "power-24h"
  | "air-conditioning" | "kitchen" | "workspace" | "concierge" | "beach-access" | "family-rooms";

export interface Money {
  amount: number;
  currency: CurrencyCode;
}

export interface PhotoRef {
  src?: string | null;
  alt: string;
  tone: PhotoTone;
}

export interface PolicyRule {
  /** ISO date-time; this rule applies until then. */
  until?: string;
  penaltyFraction: number;
  text: string;
}

export interface PublicHotel {
  id: string; // supplier hotel id (own inventory: property uuid)
  slug: string;
  name: string;
  type: string;
  inventory: InventorySource;
  source: SourceId;
  stars: number;
  guestRating?: { score: number; count: number; provider: string } | null;
  destinationId: string | null;
  area: string;
  city: string;
  country: string;
  address: string;
  summary: string;
  description: string[];
  facilities: FacilityId[];
  checkInFrom: string;
  checkOutUntil: string;
  photos: PhotoRef[];
  isDemo: boolean;
}

export interface PricedRate {
  rateKey: string;
  board: BoardType;
  refundable: boolean;
  freeCancellationUntil: string | null; // ISO
  cancellationPolicy: PolicyRule[];
  /** All prices NGN, all rooms, after markup; display converts with FX. */
  nightly: { date: string; amount: number }[];
  roomTotal: number;
  taxes: number;
  serviceCharge: number;
  total: number;
  currency: CurrencyCode;
}

export interface PricedRoom {
  id: string;
  name: string;
  bed: string;
  sizeSqm?: number | null;
  maxAdults: number;
  maxChildren: number;
  highlights: string[];
  photo: PhotoRef;
  /** Rooms left for these dates, where the source tells us. */
  available: number | null;
  fitsParty: boolean;
  rates: PricedRate[];
}

export interface HotelWithRooms {
  hotel: PublicHotel;
  rooms: PricedRoom[];
}

export interface SearchResult {
  hotel: PublicHotel;
  from: { total: number; nightly: number; board: BoardType; refundable: boolean; currency: CurrencyCode };
  boards: BoardType[];
  hasFreeCancellation: boolean;
}

export interface SearchCriteria {
  destination: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  adults: number;
  children: number;
  childAges: number[];
}

export type SortKey = "recommended" | "price-asc" | "price-desc" | "rating";

export interface SearchFilters {
  priceMin?: number;
  priceMax?: number;
  stars: number[];
  minGuestRating?: number;
  facilities: FacilityId[];
  areas: string[];
  types: string[];
  boards: BoardType[];
  freeCancellation: boolean;
}

export type BookingStatus =
  | "draft" | "awaiting_payment" | "paid" | "confirmed" | "completed" | "failed"
  | "cancellation_requested" | "cancelled" | "refunded";

export interface Destination {
  id: string;
  name: string;
  country: string;
  blurb: string;
  photo: PhotoRef;
}
