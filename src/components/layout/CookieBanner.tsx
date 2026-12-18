"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
import { CONSENT_EVENT, readConsent, saveConsent, type Consent } from "@/lib/consent";
import { Button } from "@/components/ui/Button";

/** Cookie notice. Non-blocking bar at the bottom; reopened from the footer "Cookie settings" link. */
export function CookieBanner() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!readConsent()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener("crs:cookie-settings", reopen);
    return () => window.removeEventListener("crs:cookie-settings", reopen);
  }, []);
  if (!open) return null;
  const choose = (c: Consent) => {
    saveConsent(c);
    setOpen(false);
  };
  return (
    <section
      role="region"
      aria-label="Cookie choices"
      className="fixed inset-x-0 bottom-0 z-[55] border-t border-line bg-surface shadow-[0_-12px_32px_-18px_rgb(6_19_56/0.45)] motion-safe:animate-[rise-in_260ms_var(--ease-out-soft)]"
    >
      <div className="container-page flex flex-col gap-4 py-4 sm:py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="flex gap-3">
          <Cookie size={22} className="mt-0.5 shrink-0 text-bronze" aria-hidden />
          <p className="text-[0.875rem] leading-relaxed text-ink-soft">
            <span className="font-semibold text-ink">We use cookies to run this site.</span> Essential cookies keep you signed in and keep your bookings secure. With your
            permission we also remember preferences such as your currency and chat history. We don’t use advertising or tracking cookies.{" "}
            <Link href="/legal/cookies" className="font-semibold text-deep-blue underline-offset-2 hover:underline">
              Cookies policy
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button variant="secondary" onClick={() => choose("essential")}>
            Essential only
          </Button>
          <Button variant="primary" onClick={() => choose("all")}>
            Accept all
          </Button>
        </div>
      </div>
    </section>
  );
}

/** Footer link that reopens the banner so visitors can change their mind. */
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("crs:cookie-settings"))} className={className}>
      Cookie settings
    </button>
  );
}

export { CONSENT_EVENT };
