"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutDashboard, LogOut, Menu, UserRound, X } from "lucide-react";
import { signOut } from "@/app/actions/session";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { CurrencySwitch } from "./CurrencySwitch";
import { Logo } from "./Logo";
import { PRIMARY_NAV } from "./navigation";

export function Header({
  user,
}: {
  user: { firstName: string; isStaff: boolean } | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const headerRef = useRef<HTMLElement>(null);
  const [sheetTop, setSheetTop] = useState(72);
  useEffect(() => {
    if (open && headerRef.current)
      setSheetTop(
        Math.max(
          0,
          Math.round(headerRef.current.getBoundingClientRect().bottom),
        ),
      );
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : !href.includes("#") && pathname.startsWith(href);

  return (
    <>
      <header
        ref={headerRef}
        className={cn(
          "sticky top-0 z-40 border-b bg-ivory/92 backdrop-blur-md transition-[border-color,box-shadow] duration-200",
          scrolled
            ? "border-line shadow-[0_6px_24px_-18px_rgb(35_29_24/0.35)]"
            : "border-transparent",
        )}
      >
        <div className="container-page flex h-[72px] items-center justify-between gap-6">
          <Logo />

          <nav aria-label="Main" className="hidden xl:block">
            <ul className="flex items-center gap-1">
              {PRIMARY_NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "relative inline-flex h-10 items-center whitespace-nowrap px-3 text-[0.9375rem] font-medium text-ink-soft transition-colors hover:text-ink",
                      "after:absolute after:inset-x-3 after:bottom-1.5 after:h-px after:scale-x-0 after:bg-bronze after:transition-transform aria-[current=page]:text-ink aria-[current=page]:after:scale-x-100",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="hidden items-center gap-2 xl:flex">
            <CurrencySwitch className="hidden 2xl:inline-flex" />
            {user ? (
              <details className="group relative">
                <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-[var(--radius-sm)] px-2 text-[0.9375rem] font-medium text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
                  <UserRound size={18} aria-hidden />
                  {user.firstName}
                </summary>
                <div className="absolute right-0 z-40 mt-2 w-56 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-[var(--shadow-raised)]">
                  <Link
                    href="/my-bookings"
                    className="flex h-10 items-center rounded px-3 text-[0.9375rem] text-ink hover:bg-linen"
                  >
                    My bookings
                  </Link>
                  <Link
                    href="/account"
                    className="flex h-10 items-center rounded px-3 text-[0.9375rem] text-ink hover:bg-linen"
                  >
                    Profile
                  </Link>
                  {user.isStaff && (
                    <Link
                      href="/admin"
                      className="flex h-10 items-center gap-2 rounded px-3 text-[0.9375rem] text-ink hover:bg-linen"
                    >
                      <LayoutDashboard size={16} aria-hidden /> Admin
                    </Link>
                  )}
                  <form action={signOut}>
                    <button
                      type="submit"
                      className="flex h-10 w-full items-center gap-2 rounded px-3 text-left text-[0.9375rem] text-ink hover:bg-linen"
                    >
                      <LogOut size={16} aria-hidden /> Sign out
                    </button>
                  </form>
                </div>
              </details>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-2 whitespace-nowrap px-2 text-[0.9375rem] font-medium text-ink-soft hover:text-ink"
                >
                  <UserRound size={18} aria-hidden />
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center whitespace-nowrap px-2 text-[0.9375rem] font-medium text-ink-soft hover:text-ink"
                >
                  Create account
                </Link>
              </>
            )}
            <ButtonLink href="/search" variant="accent">
              Book your stay
            </ButtonLink>
          </div>

          <div className="flex items-center gap-2 xl:hidden">
            <ButtonLink
              href="/search"
              variant="accent"
              size="sm"
              className="hidden sm:inline-flex"
            >
              Book your stay
            </ButtonLink>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="grid size-11 place-items-center rounded-[var(--radius-sm)] text-ink hover:bg-linen"
            >
              {open ? (
                <X size={22} aria-hidden />
              ) : (
                <Menu size={22} aria-hidden />
              )}
            </button>
          </div>
        </div>
      </header>
      {/* Mobile menu — full-height sheet, rendered outside the header: the header's
          backdrop blur would otherwise become the containing block of a fixed child. */}
      <div
        id="mobile-menu"
        hidden={!open}
        style={{ top: sheetTop }}
        className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto border-t border-line bg-ivory xl:hidden"
      >
        <nav aria-label="Mobile" className="container-page flex flex-col py-6">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={isActive(item.href) ? "page" : undefined}
              className="flex h-14 items-center border-b border-line font-serif text-[1.625rem] font-medium text-ink aria-[current=page]:text-bronze-deep"
            >
              {item.label}
            </Link>
          ))}
          <div className="mt-8 flex flex-col gap-3">
            <ButtonLink href="/search" variant="accent" size="lg" fullWidth>
              Book your stay
            </ButtonLink>
            {user ? (
              <>
                <ButtonLink
                  href="/my-bookings"
                  variant="secondary"
                  size="lg"
                  fullWidth
                >
                  My bookings
                </ButtonLink>
                <ButtonLink href="/account" variant="ghost" size="lg" fullWidth>
                  Profile
                </ButtonLink>
                {user.isStaff && (
                  <ButtonLink href="/admin" variant="ghost" size="lg" fullWidth>
                    Admin
                  </ButtonLink>
                )}
                <form action={signOut}>
                  <button
                    type="submit"
                    className="h-13 w-full text-[0.9375rem] font-semibold text-ink-soft"
                  >
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <>
                <ButtonLink
                  href="/login"
                  variant="secondary"
                  size="lg"
                  fullWidth
                  icon={<UserRound size={18} aria-hidden />}
                >
                  Sign in
                </ButtonLink>
                <ButtonLink
                  href="/register"
                  variant="ghost"
                  size="lg"
                  fullWidth
                >
                  Create account
                </ButtonLink>
              </>
            )}
          </div>
          <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
            <span className="text-[0.875rem] text-muted">Show prices in</span>
            <CurrencySwitch />
          </div>
        </nav>
      </div>
    </>
  );
}
