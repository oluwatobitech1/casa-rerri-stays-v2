import Link from "next/link";
import { cn } from "@/lib/cn";

/** Arch mark: a doorway — "casa" — with a keystone. Placeholder until final brand assets arrive. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 36" className={cn("h-9 w-8", className)} aria-hidden>
      <path d="M3 35V15.5C3 8.04 8.82 2 16 2s13 6.04 13 13.5V35" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M9 35V17c0-4.14 3.13-7.5 7-7.5s7 3.36 7 7.5v18" fill="none" stroke="currentColor" strokeWidth="1.4" opacity=".6" />
      <path d="M14 2.4h4l-.7 4h-2.6z" fill="currentColor" />
      <path d="M1 35h30" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Casa Rerri Stays — home">
      <LogoMark className={inverse ? "text-gold" : "text-bronze"} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-serif text-[1.5rem] font-semibold tracking-[-0.01em]", inverse ? "text-ivory" : "text-ink")}>Casa Rerri</span>
        <span className={cn("mt-0.5 text-[0.625rem] font-semibold tracking-[0.32em]", inverse ? "text-gold" : "text-bronze-deep")}>STAYS</span>
      </span>
    </Link>
  );
}
