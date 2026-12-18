import Link from "next/link";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { NewsletterForm } from "@/components/home/NewsletterForm";
import type { SettingsMap } from "@/server/settings";
import { CookieSettingsLink } from "./CookieBanner";
import { CurrencySwitch } from "./CurrencySwitch";
import { Logo } from "./Logo";
import { FOOTER_COLUMNS } from "./navigation";

const WEBSITE = { href: "https://www.casarerri.ng", label: "www.casarerri.ng" };

/** Nigeria's flag (green-white-green), drawn as a small round badge. */
function NigeriaFlag() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6 rounded-full shadow-[0_0_0_1px_rgb(6_19_56/0.12)]"
      aria-hidden
    >
      <clipPath id="ng-flag">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#ng-flag)">
        <rect width="8" height="24" fill="#008751" />
        <rect x="8" width="8" height="24" fill="#fff" />
        <rect x="16" width="8" height="24" fill="#008751" />
      </g>
    </svg>
  );
}

/** Booking.com-style footer: newsletter band, then five link columns on a light background. Every link points to a real page. */
export function Footer({ contact }: { contact: SettingsMap["contact"] }) {
  const socials = (
    Object.entries(contact.socials) as [string, string][]
  ).filter(([, url]) => /^https:\/\//.test(url));
  const names: Record<string, string> = {
    instagram: "Instagram",
    facebook: "Facebook",
    x: "X",
    linkedin: "LinkedIn",
  };
  return (
    <footer>
      {/* Newsletter band */}
      <section className="bg-navy" aria-labelledby="footer-newsletter-title">
        <div className="container-page grid items-center gap-6 py-10 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
          <div>
            <h2 id="footer-newsletter-title" className="type-h3 text-white">
              Save time, save money!
            </h2>
            <p className="mt-1.5 text-[0.9375rem] text-white/75">
              Sign up and we’ll send the best offers and new stays to you.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </section>

      {/* Link columns */}
      <div className="border-t border-line bg-ivory">
        <div className="container-page grid grid-cols-2 gap-x-6 gap-y-9 py-12 md:grid-cols-3 lg:grid-cols-5">
          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-[0.9375rem] font-bold text-ink">
                {col.title}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="text-[0.875rem] text-ink-soft transition-colors hover:text-deep-blue hover:underline"
                    >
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

        {/* Bottom bar: currency + language on the left, contact details on the right */}
        <div className="border-t border-line">
          <div className="container-page flex flex-col gap-5 py-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-5">
              <CurrencySwitch />
              <span className="inline-flex items-center gap-2 text-[0.875rem] font-semibold text-ink">
                <NigeriaFlag /> English (NG)
              </span>
            </div>
            <ul
              className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[0.875rem] text-ink-soft"
              aria-label="Contact details"
            >
              {contact.supportPhone && (
                <li>
                  <a
                    href={`tel:${contact.supportPhone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex items-center gap-2 hover:text-deep-blue"
                  >
                    <Phone size={16} className="text-gold" aria-hidden />{" "}
                    {contact.supportPhone}
                  </a>
                </li>
              )}
              {contact.supportEmail && (
                <li>
                  <a
                    href={`mailto:${contact.supportEmail}`}
                    className="inline-flex items-center gap-2 hover:text-deep-blue"
                  >
                    <Mail size={16} className="text-gold" aria-hidden />{" "}
                    {contact.supportEmail}
                  </a>
                </li>
              )}
              <li>
                <a
                  href={WEBSITE.href}
                  className="inline-flex items-center gap-2 hover:text-deep-blue"
                >
                  <Globe size={16} className="text-gold" aria-hidden />{" "}
                  {WEBSITE.label}
                </a>
              </li>
              {contact.address && (
                <li className="inline-flex items-center gap-2">
                  <MapPin size={16} className="text-gold" aria-hidden />{" "}
                  {contact.address}
                </li>
              )}
              {socials.map(([k, url]) => (
                <li key={k}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold hover:text-deep-blue"
                  >
                    {names[k]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-line">
          <div className="container-page flex flex-col items-center gap-3 py-8 text-center">
            <p className="max-w-3xl text-[0.8125rem] text-muted">
              Casa Rerri Stays is a Nigerian hospitality booking platform for
              hotels, serviced apartments and comfortable places to stay across
              Nigeria, booked in minutes.
            </p>
            <p className="text-[0.8125rem] text-muted">
              Copyright © {new Date().getFullYear()} Casa Rerri Stays™. All
              rights reserved.
            </p>
            <div className="mt-3 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
              <Logo />
              <div className="flex items-center gap-3 sm:gap-6">
                <span className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[0.875rem] font-bold text-ink">
                  <span
                    className="size-2 rounded-[2px] bg-[#3bb3e6]"
                    aria-hidden
                  />{" "}
                  Paystack
                </span>
                <span className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[0.875rem] font-bold text-ink">
                  <span
                    className="size-2 rounded-[2px] bg-[#f5a623]"
                    aria-hidden
                  />{" "}
                  Flutterwave
                </span>
              </div>
            </div>
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[0.75rem] text-muted">
              <span>
                Secure payments · Card details never touch our servers
              </span>
              <Link
                href="/admin"
                className="hover:text-deep-blue hover:underline"
              >
                Admin
              </Link>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
