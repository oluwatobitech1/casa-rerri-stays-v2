import type { BookingView } from "@/lib/booking-view";
import type { Booking } from "../db/schema";

export function toView(b: Booking): BookingView {
  return {
    id: b.id,
    reference: b.reference,
    status: b.status,
    holdExpiresAt: b.holdExpiresAt.toISOString(),
    property: b.propertySnapshot,
    roomName: b.roomName,
    bed: b.bed,
    board: b.board,
    rooms: b.rooms,
    adults: b.adults,
    children: b.children,
    childAges: b.childAges,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights: b.nights,
    refundable: b.refundable,
    cancellationPolicy: b.cancellationPolicy,
    guest: {
      firstName: b.guestFirstName ?? "",
      lastName: b.guestLastName ?? "",
      email: b.guestEmail ?? "",
      phone: b.guestPhone ?? "",
      nationality: b.guestNationality ?? "",
      additionalGuests: b.additionalGuests,
      specialRequests: b.specialRequests ?? "",
    },
    currency: b.currency,
    roomTotal: b.roomTotal,
    taxes: b.taxes,
    serviceCharge: b.serviceCharge,
    total: b.total,
    nightly: b.nightly,
    hotelConfirmation: b.hotelConfirmation,
    invoiceNumber: b.invoiceNumber,
    isDemo: b.isDemo,
    source: b.source,
    priceConfirmed: !!b.priceConfirmedAt,
  };
}
