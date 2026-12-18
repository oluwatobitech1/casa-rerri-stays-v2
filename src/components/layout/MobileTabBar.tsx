"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BedDouble, CalendarCheck, House, Search, UserRound } from "lucide-react";
import { cn } from "@/lib/cn";

/** Hidden where the page has its own bottom actions (checkout and payment). */
const HIDE = [/^\/checkout/, /^\/payment/];

/**
 * App-style bottom navigation for phones: Home · Stays · [Search] · Bookings · Account.
 * The raised centre button starts a search. Hidden from tablet width up.
 */
export function MobileTabBar({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  if (HIDE.some((r) => r.test(pathname))) return null;
  const bookingsHref = signedIn ? "/my-bookings" : "/booking";
  const accountHref = signedIn ? "/account" : "/login";
  const items = [
    { href: "/", label: "Home", icon: House, active: pathname === "/" },
    { href: "/search", label: "All stays", icon: BedDouble, active: pathname.startsWith("/search") || pathname.startsWith("/hotel") },
    null, // centre button
    { href: bookingsHref, label: "Bookings", icon: CalendarCheck, active: pathname.startsWith("/my-bookings") || pathname.startsWith("/booking") },
    { href: accountHref, label: signedIn ? "Account" : "Sign in", icon: UserRound, active: ["/account", "/login", "/register"].some((p) => pathname.startsWith(p)) },
  ];
  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-14px_rgb(6_19_56/0.35)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-end">
        {items.map((it, i) =>
          it === null ? (
            <li key="search" className="flex justify-center">
              <Link
                href={pathname === "/" ? "/#search" : "/search"}
                aria-label="Search stays"
                className="relative -top-5 flex flex-col items-center gap-1 text-[0.75rem] font-semibold text-ink"
              >
                <span className="grid size-[60px] place-items-center rounded-full border-4 border-surface bg-gold text-navy shadow-[0_8px_20px_-6px_rgb(6_19_56/0.45)] transition active:scale-95">
                  <Search size={24} strokeWidth={2.4} aria-hidden />
                </span>
                Search
              </Link>
            </li>
          ) : (
            <li key={it.href + i}>
              <Link
                href={it.href}
                aria-current={it.active ? "page" : undefined}
                className={cn(
                  "relative flex h-[68px] flex-col items-center justify-center gap-1 text-[0.75rem] font-semibold transition-colors",
                  it.active ? "text-deep-blue" : "text-muted hover:text-ink",
                )}
              >
                {it.active && <span className="absolute top-0 h-[3px] w-10 rounded-b-full bg-gold" aria-hidden />}
                <it.icon size={22} strokeWidth={it.active ? 2.3 : 1.9} aria-hidden />
                {it.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
