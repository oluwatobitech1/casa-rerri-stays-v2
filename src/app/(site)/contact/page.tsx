import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getSetting } from "@/server/settings";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "Contact us", description: "Get help with a booking or ask Casa Rerri Stays a question.", alternates: { canonical: "/contact" } };
export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const c = await getSetting("contact");
  const wa = c.whatsappNumber.replace(/\D/g, "");
  const items = [
    c.supportEmail && { icon: Mail, label: "Email", value: c.supportEmail, href: `mailto:${c.supportEmail}` },
    c.supportPhone && { icon: Phone, label: "Phone", value: c.supportPhone, href: `tel:${c.supportPhone.replace(/[^\d+]/g, "")}` },
    wa.length >= 8 && { icon: MessageCircle, label: "WhatsApp", value: "Chat with us", href: `https://wa.me/${wa}` },
    c.supportHours && { icon: Clock, label: "Hours", value: c.supportHours },
    c.address && { icon: MapPin, label: "Office", value: c.address },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string; href?: string }[];
  return (
    <div className="container-page grid gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-16">
      <div>
        <h1 className="type-h1">How can we help?</h1>
        <p className="mt-4 max-w-md text-[1.0625rem] text-ink-soft">
          Questions about a stay, a payment or a cancellation? Send us a message — include your booking reference if you have one and we’ll find it straight away.
        </p>
        {items.length > 0 && (
          <ul className="mt-10 flex flex-col gap-5">
            {items.map((i) => (
              <li key={i.label} className="flex items-start gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-bronze-soft text-bronze-deep">
                  <i.icon size={19} aria-hidden />
                </span>
                <div>
                  <p className="text-[0.8125rem] text-muted">{i.label}</p>
                  {i.href ? (
                    <a href={i.href} className="font-semibold text-ink hover:text-bronze-deep" {...(i.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                      {i.value}
                    </a>
                  ) : (
                    <p className="font-semibold text-ink">{i.value}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ContactForm />
    </div>
  );
}
