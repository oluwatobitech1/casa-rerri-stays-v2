import type { BookingStatus, CurrencyCode, PolicyRule } from "./types";

/** Serializable booking shape passed from server pages to client components. */
export interface BookingView {
  id: string;
  reference: string;
  status: BookingStatus;
  holdExpiresAt: string;
  property: { name: string; address: string; city: string; stars: number; slug: string; checkInFrom: string; checkOutUntil: string; imageUrl?: string | null; tone?: string };
  roomName: string;
  bed: string;
  board: string;
  rooms: number;
  adults: number;
  children: number;
  childAges: number[];
  checkIn: string;
  checkOut: string;
  nights: number;
  refundable: boolean;
  cancellationPolicy: PolicyRule[];
  guest: { firstName: string; lastName: string; email: string; phone: string; nationality: string; additionalGuests: string[]; specialRequests: string };
  currency: CurrencyCode;
  roomTotal: number;
  discountPercent: number;
  discount: number;
  taxes: number;
  serviceCharge: number;
  total: number;
  nightly: { date: string; amount: number }[];
  hotelConfirmation: string | null;
  invoiceNumber: string | null;
  isDemo: boolean;
  source: string;
  priceConfirmed: boolean;
}

export const STATUS_LABELS: Record<BookingStatus, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" | "bronze" }> = {
  draft: { label: "Not yet paid", tone: "neutral" },
  awaiting_payment: { label: "Awaiting payment", tone: "warning" },
  paid: { label: "Paid — confirming with hotel", tone: "info" },
  confirmed: { label: "Confirmed", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  failed: { label: "Not confirmed", tone: "danger" },
  cancellation_requested: { label: "Cancellation requested", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
};
