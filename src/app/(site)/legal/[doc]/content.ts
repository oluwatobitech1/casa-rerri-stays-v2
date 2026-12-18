/**
 * Policy text. Written from the PRD's rules (payment, refunds, NDPA 2023).
 * Must be reviewed by Casa Rerri’s legal adviser before launch; set
 * LEGAL_TEXT_APPROVED=true once approved to remove the review notice.
 */
export interface Doc {
  title: string;
  description: string;
  sections: { heading: string; body: string[] }[];
}

export const DOCS: Record<string, Doc> = {
  terms: {
    title: "Terms and conditions",
    description: "The terms that apply when you book a stay through Casa Rerri Stays.",
    sections: [
      { heading: "Who we are", body: ["Casa Rerri Stays is an online booking service operated by Casa Rerri. We sell stays at Casa Rerri’s own residences, at partner hotels, and at hotels supplied by international hotel suppliers.", "When you book a partner or supplier property, the accommodation is provided by that property. We arrange the booking and take payment on its behalf."] },
      { heading: "Making a booking", body: ["A booking is confirmed only when we have verified your payment with the payment gateway and the property has confirmed your room. Until then, your booking is not guaranteed.", "When you select a room we hold it for 20 minutes. Before you pay, we recheck the price and availability with the property. If the price has changed, we show you the new price and ask you to confirm it — we never change a confirmed price without your agreement.", "You must be at least 18 to book. The lead guest named on the booking must check in and show photo ID that matches the booking."] },
      { heading: "Prices and payment", body: ["Prices shown in search results and on property pages are totals for your stay, including taxes (VAT) and our service charge, unless stated otherwise.", "You can view prices in Nigerian naira or US dollars. The currency you pay in is fixed when you select your room; US dollar amounts use our exchange rate for that day.", "Payments are processed by Paystack or Flutterwave. We do not see or store your card details.", "Some properties charge local fees on arrival (for example city taxes or deposits). Where the property tells us about these, we show them before you book."] },
      { heading: "Changes and cancellations", body: ["Each rate has its own cancellation policy, shown before you pay and on your voucher. Non-refundable rates cannot be cancelled for a refund.", "To cancel, use the Cancel booking option on your booking page, or contact us. We show the refund due before you confirm. See our Cancellation and refund policy for details.", "Changes to dates or rooms are not available online at the moment; please contact us and we will help where the property allows."] },
      { heading: "If something goes wrong", body: ["If a property cannot confirm your booking after you have paid, we will contact you to offer an alternative. If we cannot offer a suitable alternative within 2 hours, we refund your payment in full to your original payment method.", "If you have a problem during your stay, please tell the property straight away and contact us so we can help."] },
      { heading: "Special requests", body: ["We pass special requests to the property, but cannot guarantee them."] },
      { heading: "Liability", body: ["We are responsible for arranging your booking with reasonable care and skill. The property is responsible for providing the accommodation and its services. Nothing in these terms limits any rights you have under Nigerian consumer protection law."] },
      { heading: "Governing law", body: ["These terms are governed by the laws of the Federal Republic of Nigeria."] },
    ],
  },
  privacy: {
    title: "Privacy policy",
    description: "How Casa Rerri Stays collects, uses and protects your personal data.",
    sections: [
      { heading: "Who is responsible for your data", body: ["Casa Rerri is the data controller for personal data collected through Casa Rerri Stays. We process personal data in line with the Nigeria Data Protection Act 2023 (NDPA)."] },
      { heading: "What we collect", body: ["Booking details: names of the lead guest and other guests, email, phone number, nationality, stay dates, room choices and special requests.", "Account details, if you create an account: your name, email, phone, nationality, preferred currency and a securely hashed password.", "Payment records: the amount, currency, gateway, transaction reference and status. Card details are handled by Paystack or Flutterwave and never stored by us.", "Technical data: IP address and browser information used for security, fraud prevention and to keep you signed in."] },
      { heading: "How we use it", body: ["To make and manage your booking, including sharing the necessary guest details with the property or hotel supplier that provides your stay.", "To take and verify payments, issue receipts and process refunds.", "To send you emails about your booking and account. We do not send marketing emails without your consent.", "To keep the service secure and meet our legal and accounting obligations."] },
      { heading: "Who we share it with", body: ["The property you book, and where applicable the hotel supplier that provides it.", "Payment processors (Paystack, Flutterwave), our email provider and our hosting providers, under contracts that protect your data.", "Authorities, where the law requires it."] },
      { heading: "International transfers", body: ["If you book a stay outside Nigeria, your booking details are shared with a property or supplier in that country so they can provide your stay. We take steps to make sure such transfers are protected as the NDPA requires."] },
      { heading: "How long we keep it", body: ["We keep booking and payment records for as long as needed for accounting and legal purposes, and account data for as long as your account is open. You can ask us to delete your account at any time."] },
      { heading: "Your rights", body: ["You can ask to access, correct or delete your personal data, to restrict or object to how we use it, and to receive a copy of it. You can withdraw consent at any time.", "To make a request, contact us through the Contact page. If you are not satisfied with our response, you can complain to the Nigeria Data Protection Commission."] },
      { heading: "Security", body: ["We use encryption in transit (HTTPS), hashed passwords, access controls for our staff, and encryption for sensitive partner bank details. Every administrative action is logged."] },
    ],
  },
  cookies: {
    title: "Cookies policy",
    description: "Which cookies Casa Rerri Stays uses, why, and how to change your choice.",
    sections: [
      { heading: "What cookies are", body: ["Cookies are small files a website stores in your browser. We also use similar browser storage (local storage) for a few settings. This policy covers both."] },
      { heading: "Essential cookies (always on)", body: ["crs_session — keeps you signed in to your account. Removed when you sign out or after it expires.", "crs_bookings — lets you return to a booking you made as a guest on this device, without signing in. Lasts 90 days.", "crs_consent — remembers the cookie choice you made on this banner. Lasts 180 days.", "crs_signup_offer_seen (local storage) — remembers that you closed the sign-up offer so it isn’t shown again for 7 days.", "Our payment partners, Paystack and Flutterwave, set their own essential cookies on their checkout pages to process your payment securely."] },
      { heading: "Preference cookies (only with your permission)", body: ["crs_currency — remembers whether you prefer prices in naira or US dollars. Lasts one year.", "crs_chat (local storage) — keeps your conversation with our help assistant on this device so you can pick it up again."] },
      { heading: "What we don’t use", body: ["We don’t use advertising cookies, and we don’t use cookies to track you across other websites. We don’t currently use analytics cookies; if we add them, we’ll ask for your permission first and update this policy."] },
      { heading: "Changing your choice", body: ["Use the “Cookie settings” link at the bottom of any page to change your choice at any time. Choosing “Essential only” removes the preference cookies we set earlier. You can also delete cookies in your browser settings, but you will then be signed out."] },
      { heading: "Questions", body: ["Contact us through the Contact page. You can read more about how we handle personal data in our privacy policy."] },
    ],
  },
  cancellation: {
    title: "Cancellation and refund policy",
    description: "How cancellations and refunds work for Casa Rerri Stays bookings.",
    sections: [
      { heading: "Every rate has its own policy", body: ["Each room rate shows its cancellation policy before you pay, on the review page, on your booking page and on your voucher. Flexible rates allow free cancellation until a stated date and time; non-refundable rates do not allow a refund."] },
      { heading: "How your refund is calculated", body: ["Refund = amount paid − the property’s cancellation charge for the date you cancel − our service charge, where the service charge is non-refundable.", "We always show you the exact refund before you confirm a cancellation."] },
      { heading: "How to cancel", body: ["Open your booking (from My bookings, or Find a booking with your reference and email) and choose Cancel booking. You can also contact us. We confirm by email once the property has processed the cancellation."] },
      { heading: "How refunds are paid", body: ["Refunds go back to the original payment method through the same gateway (Paystack or Flutterwave). We cannot refund to a different card or bank account.", "Once processed, refunds usually take 5–10 working days to appear, depending on your bank."] },
      { heading: "If the property can’t confirm your booking", body: ["If you have paid and the property cannot confirm your room, we will contact you to offer an alternative. If we cannot offer a suitable one within 2 hours, we refund you in full automatically."] },
      { heading: "No-shows and early departure", body: ["If you do not arrive, or leave early, the property may charge the full stay. Refunds for unused nights are at the property’s discretion."] },
    ],
  },
};
