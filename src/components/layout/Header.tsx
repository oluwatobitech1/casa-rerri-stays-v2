"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BedDouble, Building, CircleHelp, Hotel, LayoutDashboard, LogOut, MapPin, Menu, Tag, UserRound, X } from "lucide-react";
import { signOut } from "@/app/actions/session";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { CurrencyMenu } from "./CurrencyMenu";
import { CurrencySwitch } from "./CurrencySwitch";
import { Logo } from "./Logo";
import { CATEGORY_NAV, PRIMARY_NAV } from "./navigation";

const ICONS = { bed: BedDouble, hotel: Hotel, apartment: Building, pin: MapPin, tag: Tag } as const;

/** Booking.com-style header: navy bar with account actions, then a row of category pills. Hotel stays only. */
export function Header({ user }: { user: { firstName: string; isStaff: boolean } | null }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const [sheetTop, setSheetTop] = useState(64);

  useEffect(() => setOpen(false), [pathname, params]);
  useEffect(() => {
    if (open && headerRef.current) setSheetTop(Math.max(0, Math.round(headerRef.current.getBoundingClientRect().bottom)));
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const kind = params.get("kind");
  const activePill = pathname === "/search" ? (kind === "hotel" ? "hotel" : kind === "apartment" ? "apartment" : "stays") : pathname === "/" || pathname.startsWith("/hotel") ? "stays" : null;

  return (
    <>
      <header ref={headerRef} className="relative z-40 bg-navy text-white md:sticky md:top-0 md:shadow-[0_8px_24px_-16px_rgb(6_19_56/0.6)]">
        {/* Row 1 — logo and account actions */}
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo inverse />
          <div className="flex items-center gap-1 sm:gap-2">
            <div className="hidden md:block">
              <CurrencyMenu />
            </div>
            <Link href="/help" aria-label="Help and FAQs" title="Help and FAQs" className="hidden size-10 place-items-center rounded-[var(--radius-sm)] text-white hover:bg-white/10 md:grid">
              <CircleHelp size={21} aria-hidden />
            </Link>
            <Link href="/partners" className="hidden h-10 items-center whitespace-nowrap rounded-[var(--radius-sm)] px-3 text-[0.9375rem] font-semibold hover:bg-white/10 lg:inline-flex">
              List your property
            </Link>
            {user ? (
              <details className="relative hidden md:block">
                <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[0.9375rem] font-semibold hover:bg-white/10 [&::-webkit-details-marker]:hidden">
                  <span className="grid size-7 place-items-center rounded-full bg-gold text-[0.8125rem] font-bold text-navy" aria-hidden>
                    {user.firstName.slice(0, 1).toUpperCase()}
                  </span>
                  {user.firstName}
                </summary>
                <div className="absolute right-0 z-50 mt-2 w-56 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 text-ink shadow-[var(--shadow-raised)]">
                  <Link href="/my-bookings" className="flex h-10 items-center rounded-[6px] px-3 text-[0.9375rem] hover:bg-linen">
                    My bookings
                  </Link>
                  <Link href="/account" className="flex h-10 items-center rounded-[6px] px-3 text-[0.9375rem] hover:bg-linen">
                    Profile
                  </Link>
                  {user.isStaff && (
                    <Link href="/admin" className="flex h-10 items-center gap-2 rounded-[6px] px-3 text-[0.9375rem] hover:bg-linen">
                      <LayoutDashboard size={16} aria-hidden /> Admin
                    </Link>
                  )}
                  <form action={signOut}>
                    <button type="submit" className="flex h-10 w-full items-center gap-2 rounded-[6px] px-3 text-left text-[0.9375rem] hover:bg-linen">
                      <LogOut size={16} aria-hidden /> Sign out
                    </button>
                  </form>
                </div>
              </details>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <Link href="/register" className="inline-flex h-9 items-center whitespace-nowrap rounded-[var(--radius-xs)] border border-white bg-white px-3 text-[0.875rem] font-semibold text-deep-blue hover:bg-ivory">
                  Register
                </Link>
                <Link href="/login" className="inline-flex h-9 items-center whitespace-nowrap rounded-[var(--radius-xs)] border border-white bg-white px-3 text-[0.875rem] font-semibold text-deep-blue hover:bg-ivory">
                  Sign in
                </Link>
              </div>
            )}
            <Link href={user ? "/my-bookings" : "/login"} aria-label={user ? "My bookings" : "Sign in"} className="grid size-10 place-items-center rounded-[var(--radius-sm)] hover:bg-white/10 md:hidden">
              <UserRound size={21} aria-hidden />
            </Link>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="grid size-10 place-items-center rounded-[var(--radius-sm)] hover:bg-white/10 md:hidden"
            >
              {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
            </button>
          </div>
        </div>

        {/* Row 2 — category pills */}
        <nav aria-label="Main" className="container-page">
          <ul className="-mx-1 flex gap-1 px-1 pb-3 pt-1">
            {CATEGORY_NAV.map((item) => {
              const Icon = ICONS[item.icon];
              const active = activePill === item.match;
              return (
                <li key={item.href} className={cn("shrink-0", "desktopOnly" in item && item.desktopOnly && "hidden md:block")}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[0.875rem] font-medium transition-colors sm:h-11 sm:gap-2 sm:px-4 sm:text-[0.9375rem]",
                      active ? "border-white bg-white/12 text-white" : "border-transparent text-white/90 hover:bg-white/10",
                    )}
                  >
                    <Icon size={18} aria-hidden className="max-[359px]:hidden" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      {/* Mobile menu sheet — outside the header so it can fill the screen */}
      <div id="mobile-menu" hidden={!open} style={{ top: sheetTop }} className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto bg-surface md:hidden">
        <nav aria-label="Mobile" className="container-page flex flex-col py-5">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={pathname === item.href ? "page" : undefined}
              className="flex h-14 items-center border-b border-line text-[1.125rem] font-semibold text-ink aria-[current=page]:text-deep-blue"
            >
              {item.label}
            </Link>
          ))}
          <Link href="/partners" onClick={() => setOpen(false)} className="flex h-14 items-center border-b border-line text-[1.125rem] font-semibold text-ink">
            List your property
          </Link>
          <div className="mt-7 flex flex-col gap-3">
            {user ? (
              <>
                <ButtonLink href="/my-bookings" variant="primary" size="lg" fullWidth>
                  My bookings
                </ButtonLink>
                <ButtonLink href="/account" variant="secondary" size="lg" fullWidth>
                  Profile
                </ButtonLink>
                {user.isStaff && (
                  <ButtonLink href="/admin" variant="ghost" size="lg" fullWidth>
                    Admin
                  </ButtonLink>
                )}
                <form action={signOut}>
                  <button type="submit" className="h-13 w-full text-[0.9375rem] font-semibold text-ink-soft">
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <>
                <ButtonLink href="/login" variant="primary" size="lg" fullWidth>
                  Sign in
                </ButtonLink>
                <ButtonLink href="/register" variant="secondary" size="lg" fullWidth>
                  Register
                </ButtonLink>
              </>
            )}
          </div>
          <div className="mt-7 flex items-center justify-between border-t border-line pt-5">
            <span className="text-[0.875rem] text-muted">Show prices in</span>
            <CurrencySwitch />
          </div>
        </nav>
      </div>
    </>
  );
}
