import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Destination } from "@/lib/types";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { defaultStay } from "@/lib/dates";
import { criteriaToQuery } from "@/lib/search-params";
import { cn } from "@/lib/cn";

export function DestinationCard({ destination, className, tall }: { destination: Destination; className?: string; tall?: boolean }) {
  const query = criteriaToQuery({ destination: destination.name, ...defaultStay(), rooms: 1, adults: 2, children: 0, childAges: [] });
  return (
    <Link
      href={`/search?${query}`}
      className={cn("group relative block overflow-hidden rounded-[var(--radius-md)] focus-visible:shadow-[var(--shadow-focus)]", className)}
    >
      <PhotoSlot photo={{ ...destination.photo, tone: destination.photo.tone }} sizes={tall ? "(min-width:1024px) 600px, (min-width:640px) 50vw, 100vw" : "(min-width:1024px) 300px, (min-width:640px) 50vw, 100vw"} className={cn("h-full w-full", tall ? "min-h-[15rem] lg:min-h-[22rem]" : "min-h-[15rem]")}>
        <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/45 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
          <div>
            <p className="text-[0.75rem] font-bold uppercase tracking-[0.08em] text-white/85">{destination.country}</p>
            <h3 className="text-[1.625rem] font-extrabold leading-tight tracking-[-0.02em] text-white">{destination.name}</h3>
            <p className="mt-2 max-w-xs text-[0.9375rem] text-ivory/80">{destination.blurb}</p>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-ivory/30 text-ivory transition group-hover:bg-ivory group-hover:text-ink">
            <ArrowUpRight size={18} aria-hidden />
          </span>
        </div>
      </PhotoSlot>
    </Link>
  );
}
