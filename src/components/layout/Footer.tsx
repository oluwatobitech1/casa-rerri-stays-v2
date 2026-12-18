import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { NewsletterForm } from "@/components/home/NewsletterForm";
import type { SettingsMap } from "@/server/settings";
import { CookieSettingsLink } from "./CookieBanner";
import { CurrencySwitch } from "./CurrencySwitch";
import { Logo } from "./Logo";
import { FOOTER_COLUMNS } from "./navigation";

/** Booking.com-style footer: newsletter band, then five link columns on a light background. Every link points to a real page. */
export function Footer({ contact }: { contact: SettingsMap["contact"] }) {
  const socials = (Object.entries(contact.socials) as [string, string][]).filter(([, url]) => /^https:\/\//.test(url));
  const names: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", x: "X", linkedin: "LinkedIn" };
  return (
    <footer>
      {/* Newsletter band */}
      <section className="bg-navy" aria-labelledby="footer-newsletter-title">
        <div className="container-page grid items-center gap-6 py-10 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
          <div>
            <h2 id="footer-newsletter-title" className="type-h3 text-white">
              Save time, save money!
            </h2>
            <p className="mt-1.5 text-[0.9375rem] text-white/75">Sign up and we’ll send the best offers and new stays to you.</p>
          </div>
          <NewsletterForm />
        </div>
      </section>

      {/* Link columns */}
      <div className="border-t border-line bg-ivory">
        <div className="container-page grid grid-cols-2 gap-x-6 gap-y-9 py-12 md:grid-cols-3 lg:grid-cols-5">
          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-[0.9375rem] font-bold text-ink">{col.title}</h2>
              <ul className="mt-3 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[0.875rem] text-ink-soft transition-colors hover:text-deep-blue hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
                {col.title === "Terms and settings" && (
                  <li>
                    <CookieSettingsLink className="text-left text-[0.875rem] text-ink-soft transition-colors hover:text-deep-blue hover:underline" />
                  </li>
                )}
              </ul>
            </nav>
          ))}
        </div>

        {(contact.supportEmail || contact.supportPhone || socials.length > 0) && (
          <div className="container-page flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line py-5 text-[0.875rem] text-ink-soft">
            {contact.supportEmail && (
              <a href={`mailto:${contact.supportEmail}`} className="inline-flex items-center gap-2 hover:text-deep-blue">
                <Mail size={16} aria-hidden /> {contact.supportEmail}
              </a>
            )}
            {contact.supportPhone && (
              <a href={`tel:${contact.supportPhone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-2 hover:text-deep-blue">
                <Phone size={16} aria-hidden /> {contact.supportPhone}
              </a>
            )}
            {socials.map(([k, url]) => (
              <a key={k} href={url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-deep-blue">
                {names[k]}
              </a>
            ))}
          </div>
        )}

        <div className="border-t border-line">
          <div className="container-page flex flex-col items-center gap-4 py-7 text-center">
            <CurrencySwitch />
            <p className="text-[0.8125rem] text-muted">Copyright © {new Date().getFullYear()} Casa Rerri Stays. All rights reserved.</p>
            <p className="max-w-xl text-[0.8125rem] text-muted">Payments are processed securely by Paystack and Flutterwave. Casa Rerri never stores your card details.</p>
            <Logo className="mt-1" />
          </div>
        </div>
      </div>
    </footer>
  );
}
