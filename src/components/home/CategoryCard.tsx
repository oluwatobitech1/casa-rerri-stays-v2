import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { PhotoTone } from "@/lib/types";
import { plural } from "@/lib/format";
import { PhotoSlot } from "@/components/media/PhotoSlot";

const BLURBS: Record<string, string> = {
  "Serviced apartment": "Space to live, cook and work, with housekeeping and concierge.",
  Apartment: "Self-contained homes for longer and family stays.",
  Hotel: "Full-service stays with restaurants, pools and 24-hour front desks.",
  "Boutique hotel": "Smaller, design-led hotels with character.",
  Resort: "Pools, spas and time away.",
};

/** Accommodation category tile — new property types appear automatically. */
export function CategoryCard({ type, count, tone, imageUrl }: { type: string; count: number; tone: PhotoTone; imageUrl: string | null }) {
  return (
    <Link href={`/search?type=${encodeURIComponent(type)}`} className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface transition hover:border-bronze hover:shadow-[var(--shadow-card)] focus-visible:shadow-[var(--shadow-focus)]">
      <PhotoSlot photo={{ src: imageUrl, alt: `${type} stays`, tone }} className="aspect-[3/2]" sizes="(min-width:1024px) 300px, (min-width:640px) 50vw, 100vw" />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="type-title text-[1.125rem]">{type}s</h3>
          <ArrowUpRight size={18} className="shrink-0 text-bronze transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </div>
        <p className="text-[0.875rem] text-ink-soft">{BLURBS[type] ?? "Explore stays of this kind."}</p>
        <p className="mt-auto pt-2 text-[0.8125rem] font-semibold text-bronze-deep">{plural(count, "property", "properties")}</p>
      </div>
    </Link>
  );
}
