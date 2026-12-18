/** Answers describe how the platform works today; policies per stay are shown on each room before booking. */
export const FAQ: { topic: string; items: { q: string; a: string }[] }[] = [
  {
    topic: "Booking",
    items: [
      { q: "How do I book a stay?", a: "Search by city, area or hotel name, choose your dates and guests, pick a room, enter the lead guest’s details and pay. Your booking reference looks like CRS-261218-AB3CD." },
      { q: "How long is my room held while I pay?", a: "Your selected room is held for 20 minutes from the moment you choose it. If the hold runs out, search again — availability and price are checked again before you pay." },
      { q: "Can I book without creating an account?", a: "Yes. You can book as a guest. Use your booking reference and email on the Find a booking page to see it later, or create an account to keep all your bookings in one place." },
      { q: "When is my booking confirmed?", a: "Only after your payment has been verified with the payment provider and the property has accepted the reservation. You’ll then see a confirmation page with your voucher and receipt." },
    ],
  },
  {
    topic: "Prices and payment",
    items: [
      { q: "Which payment methods can I use?", a: "Payments go through Paystack (and Flutterwave where enabled) on their secure checkout pages. Casa Rerri never sees or stores your card details." },
      { q: "Are taxes included in the price?", a: "The total you pay is shown before checkout, with VAT and any service charge listed separately in the price breakdown." },
      { q: "Can I pay in US dollars?", a: "You can view prices in naira or US dollars. Whether you can pay in dollars depends on the payment options enabled for your booking, which are shown at checkout." },
      { q: "What if the price changes before I pay?", a: "We re-check the price and availability just before payment. If anything changed, we show you the new price and ask you to confirm before continuing." },
    ],
  },
  {
    topic: "Changes and cancellations",
    items: [
      { q: "How do I cancel?", a: "Open your booking (from My bookings, or Find a booking with your reference and email) and choose Request cancellation. The room’s cancellation policy and any charge are shown before you confirm." },
      { q: "Will I get a refund?", a: "Refunds follow the cancellation policy shown on your room when you booked. Approved refunds are returned to your original payment method; your bank’s processing time applies." },
    ],
  },
  {
    topic: "After booking",
    items: [
      { q: "Where are my voucher and receipt?", a: "On your confirmation page and in your booking details you can download a PDF voucher and an invoice/receipt at any time." },
      { q: "I can’t find my booking", a: "Use Find a booking with your booking reference and the email you booked with. If that doesn’t work, contact us with your reference." },
    ],
  },
  {
    topic: "Your account and offers",
    items: [
      { q: "Is there a discount for creating an account?", a: "Yes, when the sign-up offer is running: members get a percentage off the room price on their first paid booking. Create a free account and sign in before you choose your room — the discount is applied automatically at checkout and shown in the price breakdown." },
      { q: "Do I need an account to book?", a: "No. You can book as a guest. An account keeps all your bookings, vouchers and receipts in one place and lets you use member offers." },
    ],
  },
  {
    topic: "Contact",
    items: [
      { q: "How do I contact Casa Rerri Stays?", a: "Use the Contact page to send us a message, or chat with us on WhatsApp from the chat button. Include your booking reference if you have one." },
    ],
  },
];
