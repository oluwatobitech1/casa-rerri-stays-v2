import Link from "next/link";
import { Clock, Headset, Mail, MapPin, Phone } from "lucide-react";
import type { SettingsMap } from "@/server/settings";
import { Logo } from "./Logo";
import { FOOTER_NAV } from "./navigation";

function Column({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="text-[0.875rem] font-semibold text-gold">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-[0.9375rem] text-ivory/75 transition-colors hover:text-ivory">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer({ contact }: { contact: SettingsMap["contact"] }) {
  const socials = (Object.entries(contact.socials) as [string, string][]).filter(([, url]) => /^https:\/\//.test(url));
  const names: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", x: "X", linkedin: "LinkedIn" };
  return (
    <footer className="bg-espresso-deep text-ivory/80">
      <div className="container-page grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.3fr]">
        <div className="max-w-sm">
          <Logo inverse />
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-ivory/70">
            Casa Rerri Stays brings Casa Rerri’s own apartments, partner hotels and international stays together in one place, with secure payment in naira or US
            dollars.
          </p>
        </div>
        <Column title="Explore" links={FOOTER_NAV.explore} />
        <Column title="Company" links={FOOTER_NAV.company} />
        <Column title="Policies" links={FOOTER_NAV.policies} />
        <div>
          <h2 className="text-[0.875rem] font-semibold text-gold">Customer support</h2>
          <ul className="mt-4 space-y-3 text-[0.9375rem]">
            {contact.supportEmail && (
              <li className="flex items-start gap-3">
                <Mail size={17} className="mt-1 shrink-0 text-gold" aria-hidden />
                <a href={`mailto:${contact.supportEmail}`} className="break-all hover:text-ivory">
                  {contact.supportEmail}
                </a>
              </li>
            )}
            {contact.supportPhone && (
              <li className="flex items-start gap-3">
                <Phone size={17} className="mt-1 shrink-0 text-gold" aria-hidden />
                <a href={`tel:${contact.supportPhone.replace(/[^\d+]/g, "")}`} className="hover:text-ivory">
                  {contact.supportPhone}
                </a>
              </li>
            )}
            {contact.supportHours && (
              <li className="flex items-start gap-3">
                <Clock size={17} className="mt-1 shrink-0 text-gold" aria-hidden />
                <span>{contact.supportHours}</span>
              </li>
            )}
            {contact.address && (
              <li className="flex items-start gap-3">
                <MapPin size={17} className="mt-1 shrink-0 text-gold" aria-hidden />
                <span>{contact.address}</span>
              </li>
            )}
            {!contact.supportEmail && !contact.supportPhone && (
              <li className="text-[0.875rem] text-ivory/55">Support email and phone number will be published here soon.</li>
            )}
            <li className="flex items-start gap-3">
              <Headset size={17} className="mt-1 shrink-0 text-gold" aria-hidden />
              <Link href="/contact" className="hover:text-ivory">
                Send us a message
              </Link>
            </li>
          </ul>
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Social media">
              {socials.map(([k, url]) => (
                <li key={k}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-[var(--radius-sm)] border border-ivory/15 px-3 text-[0.8125rem] text-ivory/75 hover:border-gold hover:text-ivory">
                    {names[k]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-page flex flex-col gap-3 py-6 text-[0.8125rem] text-ivory/55 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Casa Rerri Stays. All rights reserved.</p>
          <p>Payments processed securely by Paystack and Flutterwave. We never store card details.</p>
        </div>
      </div>
    </footer>
  );
}
