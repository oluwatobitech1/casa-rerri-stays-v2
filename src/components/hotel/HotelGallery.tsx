"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";
import type { PhotoRef } from "@/lib/types";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { cn } from "@/lib/cn";

/**
 * Desktop: one large image + four-up mosaic. Mobile: native swipe carousel
 * with scroll-snap, counter and arrow controls.
 */
export function HotelGallery({ photos, name }: { photos: PhotoRef[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (i: number) => {
    const el = track.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };
  const mosaic = [...photos.slice(1, 5)];
  while (mosaic.length < 4) mosaic.push({ alt: "Additional photo", tone: "linen" });

  return (
    <section aria-label={`${name} photo gallery`}>
      {/* Mobile carousel */}
      <div className="relative md:hidden">
        <div
          ref={track}
          className="scroll-x flex"
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(Math.min(photos.length - 1, index + 1));
            if (e.key === "ArrowLeft") go(Math.max(0, index - 1));
          }}
          tabIndex={0}
        >
          {photos.map((p, i) => (
            <div key={i} className="w-full shrink-0 snap-start">
              <PhotoSlot photo={p} className="aspect-[4/3]" priority={i === 0} sizes="100vw" />
            </div>
          ))}
        </div>
        <span className="absolute right-3 top-3 rounded-[var(--radius-xs)] bg-black/45 px-2 py-1 text-[0.75rem] font-semibold text-white">
          {index + 1} / {photos.length}
        </span>
        <div className="absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
          {[
            { label: "Previous photo", icon: <ChevronLeft size={18} aria-hidden />, on: () => go(Math.max(0, index - 1)), off: index === 0 },
            { label: "Next photo", icon: <ChevronRight size={18} aria-hidden />, on: () => go(Math.min(photos.length - 1, index + 1)), off: index === photos.length - 1 },
          ].map((b) => (
            <button key={b.label} type="button" aria-label={b.label} onClick={b.on} disabled={b.off} className="grid size-10 place-items-center rounded-full bg-white/85 text-ink shadow disabled:opacity-0">
              {b.icon}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop mosaic */}
      <div className="hidden h-[min(62vh,560px)] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-[var(--radius-md)] md:grid">
        <PhotoSlot photo={photos[0]!} className="col-span-2 row-span-2" priority sizes="(min-width:1280px) 620px, 50vw" />
        {mosaic.map((p, i) => (
          <PhotoSlot key={i} photo={p} className={cn("h-full")} sizes="(min-width:1280px) 310px, 25vw">
            {i === 3 && photos.length > 5 && (
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-white/90 px-3 py-2 text-[0.8125rem] font-semibold text-ink">
                <Images size={15} aria-hidden /> All {photos.length} photos
              </span>
            )}
          </PhotoSlot>
        ))}
      </div>
    </section>
  );
}
