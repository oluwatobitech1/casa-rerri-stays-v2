"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

/**
 * WhatsApp click-to-chat (FR-10.3). Number comes from admin settings; on a
 * booking page the message is pre-filled with the booking reference.
 * Hidden until a number is configured — no invented contact details.
 */
export function WhatsAppButton({ number }: { number: string }) {
  const path = usePathname();
  const digits = number.replace(/\D/g, "");
  if (digits.length < 8) return null;
  const ref = path.match(/CRS-\d{6}-[A-Z0-9]{5}/)?.[0];
  const text = ref ? `Hello Casa Rerri Stays, I need help with booking ${ref}.` : "Hello Casa Rerri Stays, I have a question about a stay.";
  return (
    <a
      href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-[#1f7a4d] px-5 text-[0.9375rem] font-semibold text-white shadow-[var(--shadow-raised)] transition hover:bg-[#186440] focus-visible:shadow-[var(--shadow-focus)] focus-visible:outline-none max-sm:size-14 max-sm:justify-center max-sm:px-0"
      aria-label={ref ? `Chat with us on WhatsApp about booking ${ref}` : "Chat with us on WhatsApp"}
    >
      <MessageCircle size={22} aria-hidden />
      <span className="max-sm:sr-only">Chat with us</span>
    </a>
  );
}
