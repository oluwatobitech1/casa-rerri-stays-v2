"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BadgePercent, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { readConsent } from "@/lib/consent";

const KEY = "crs_signup_offer_seen";
const QUIET_DAYS = 7;
/** Never interrupt sign-in, checkout, payment or a booking someone is managing. */
const SKIP = [/^\/login/, /^\/register/, /^\/verify-email/, /^\/forgot-password/, /^\/reset-password/, /^\/checkout/, /^\/payment/, /^\/booking/, /^\/account/, /^\/my-bookings/, /^\/partners/, /^\/legal/];

function seenRecently(): boolean {
  try {
    const t = Number(window.localStorage.getItem(KEY) ?? 0);
    return Date.now() - t < QUIET_DAYS * 86400_000;
  } catch {
    return false;
  }
}
function remember() {
  try {
    window.localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage unavailable — the pop-up simply won't be remembered */
  }
}

/**
 * Sign-up offer for signed-out visitors. The discount itself is applied on the server
 * (member discount setting); this only invites people to create an account.
 * Shows once after a short delay or some scrolling, then stays quiet for 7 days.
 */
export function SignupOfferPopup({ percent, firstBookingOnly }: { percent: number; firstBookingOnly: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const shownThisVisit = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<Element | null>(null);

  const close = useCallback(() => {
    remember();
    setOpen(false);
    (lastFocus.current as HTMLElement | null)?.focus?.();
  }, []);

  // Leaving the page (e.g. following "Create free account") always closes it.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (shownThisVisit.current || SKIP.some((r) => r.test(pathname)) || seenRecently()) return;
    const show = () => {
      // wait until the visitor has answered the cookie banner — never stack two overlays
      if (shownThisVisit.current || seenRecently() || !readConsent()) return;
      shownThisVisit.current = true;
      lastFocus.current = document.activeElement;
      setOpen(true);
      cleanup();
    };
    const onScroll = () => {
      const h = document.documentElement;
      if (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) > 0.35) show();
    };
    const timer = window.setTimeout(show, 9000);
    window.addEventListener("scroll", onScroll, { passive: true });
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    }
    return cleanup;
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/60 p-0 backdrop-blur-[2px] motion-safe:animate-[fade-in_200ms_ease-out] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-offer-title"
        aria-describedby="signup-offer-body"
        className="relative grid max-h-[92dvh] w-full max-w-[860px] overflow-hidden rounded-t-[var(--radius-lg)] bg-surface shadow-[var(--shadow-raised)] motion-safe:animate-[rise-in_260ms_var(--ease-out-soft)] sm:grid-cols-[0.95fr_1.05fr] sm:rounded-[var(--radius-lg)]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-[var(--shadow-card)] hover:bg-white"
        >
          <X size={20} aria-hidden />
        </button>
        <div className="relative h-56 sm:h-auto sm:min-h-[460px]">
          <Image
            src="/promo/signup-offer.jpg"
            alt="Casa Rerri: your next stay is one tap away — a guest booking on her phone"
            fill
            sizes="(min-width: 640px) 420px, 100vw"
            className="object-cover object-[50%_68%] sm:object-center"
            priority
          />
        </div>
        <div className="flex flex-col justify-center gap-4 overflow-y-auto p-6 sm:p-9">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-bronze-soft px-3 py-1 text-[0.8125rem] font-bold text-navy">
            <BadgePercent size={16} className="text-bronze" aria-hidden /> Members save {percent}%
          </span>
          <h2 id="signup-offer-title" className="type-h2">
            Create an account and save {percent}%
          </h2>
          <p id="signup-offer-body" className="text-[1rem] text-ink-soft">
            Sign up for free and get {percent}% off the room price {firstBookingOnly ? "on your first booking" : "when you book"}. It takes less than a minute, and all your bookings, vouchers and receipts stay in one place.
          </p>
          <div className="mt-1 flex flex-col gap-2.5">
            <ButtonLink href="/register" variant="accent" size="lg" fullWidth onClick={remember}>
              Create free account
            </ButtonLink>
            <p className="text-center text-[0.875rem] text-ink-soft">
              Already have an account?{" "}
              <Link href="/login" onClick={remember} className="font-semibold text-deep-blue hover:underline">
                Sign in
              </Link>
            </p>
          </div>
          <button type="button" onClick={close} className="mx-auto text-[0.875rem] font-semibold text-muted underline-offset-2 hover:text-ink hover:underline">
            No thanks
          </button>
          <p className="border-t border-line pt-4 text-[0.75rem] leading-snug text-muted">
            {percent}% off the room price before taxes{firstBookingOnly ? ", on your first paid booking" : ""}. Sign in before you choose your room. Applied automatically at checkout.
          </p>
        </div>
      </div>
    </div>
  );
}
