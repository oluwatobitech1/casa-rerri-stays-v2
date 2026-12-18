import Link from "next/link";
import { BRAND_LOGO } from "@/config/brand";
import { cn } from "@/lib/cn";

/**
 * Casa Rerri logo. Uses the official artwork from /public/brand when configured
 * (src/config/brand.ts); otherwise a neutral text wordmark — never an invented symbol.
 */
export function Logo({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  const src = inverse ? BRAND_LOGO.onDark : BRAND_LOGO.onLight;
  return (
    <Link href="/" className={cn("inline-flex shrink-0 items-center", className)} aria-label="Casa Rerri Stays — home">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="Casa Rerri Stays" width={BRAND_LOGO.width} height={BRAND_LOGO.height} className="h-8 w-auto sm:h-9" />
      ) : (
        <span className="flex flex-col leading-none">
          <span className={cn("text-[1.375rem] font-extrabold tracking-[-0.03em]", inverse ? "text-white" : "text-navy")}>Casa Rerri</span>
          <span className={cn("mt-1 text-[0.625rem] font-bold tracking-[0.34em]", inverse ? "text-gold" : "text-bronze")}>STAYS</span>
        </span>
      )}
    </Link>
  );
}
