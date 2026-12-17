/**
 * Supplier adapter contract (FR-5.1). Every source — Casa Rerri's own
 * inventory, Hotelbeds, RateHawk, TBO and the labelled demo supplier —
 * implements these six calls and returns NET prices; the pricing engine adds
 * markup, taxes and service charge afterwards.
 */
import type { BoardType, FacilityId, PhotoRef, PolicyRule, PublicHotel, SearchCriteria, SourceId } from "@/lib/types";

export interface NetRate {
  rateKey: string;
  source: SourceId;
  supplierHotelId: string;
  roomId: string;
  board: BoardType;
  refundable: boolean;
  cancellationPolicy: PolicyRule[];
  /** Net price per room per night. */
  nightlyNet: { date: string; amount: number }[];
  netCurrency: "NGN" | "USD";
  /** Supplier says the price must be rechecked before booking. */
  requiresRecheck?: boolean;
}

export interface NetRoom {
  id: string;
  name: string;
  bed: string;
  sizeSqm?: number | null;
  maxAdults: number;
  maxChildren: number;
  highlights: string[];
  photo: PhotoRef;
  available: number | null;
  rates: NetRate[];
}

export interface NetHotel {
  hotel: PublicHotel;
  rooms: NetRoom[];
}

export interface GuestDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  additionalGuests: string[];
  specialRequests?: string | null;
}

export interface CheckRateResult {
  bookable: boolean;
  rate: NetRate | null;
  reason?: string;
}

export interface SupplierBookingResult {
  status: "confirmed" | "pending" | "failed";
  supplierRef: string | null;
  hotelConfirmation: string | null;
  message?: string;
}

export interface SupplierCancelResult {
  cancelled: boolean;
  penalty: { amount: number; currency: string } | null;
  message?: string;
}

export interface BookContext {
  bookingId: string;
  clientReference: string; // our booking reference, sent to the supplier for idempotency
  criteria: SearchCriteria;
  guests: GuestDetails;
  /** Own inventory: which room type. */
  roomId: string;
  supplierHotelId: string;
}

export interface SupplierAdapter {
  readonly id: SourceId;
  readonly displayName: string;
  isConfigured(): boolean;
  search(c: SearchCriteria, signal?: AbortSignal): Promise<NetHotel[]>;
  getHotel(hotelId: string, c: SearchCriteria): Promise<NetHotel | null>;
  checkRate(rateKey: string, c: SearchCriteria, ctx: { supplierHotelId: string; roomId: string }): Promise<CheckRateResult>;
  book(rateKey: string, ctx: BookContext): Promise<SupplierBookingResult>;
  getBooking(supplierRef: string, ctx: { bookingId: string; clientReference: string }): Promise<SupplierBookingResult>;
  cancel(supplierRef: string, ctx: { bookingId: string }): Promise<SupplierCancelResult>;
}

export class SupplierError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = "SupplierError";
  }
}

export class NotConfiguredError extends SupplierError {
  constructor(what: string) {
    super(`${what} is not configured: credentials missing.`, false);
    this.name = "NotConfiguredError";
  }
}

export type { FacilityId };
