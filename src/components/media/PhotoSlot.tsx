import Image from "next/image";
import { Camera } from "lucide-react";
import type { PhotoRef, PhotoTone } from "@/lib/types";
import { cn } from "@/lib/cn";

/**
 * Every property, room and destination image renders through PhotoSlot.
 * With a `src` it shows the photograph; without one it shows a composed
 * tonal placeholder so wireframes keep their proportions until Casa Rerri's
 * photography is uploaded (PRD "Before Day 1": brand assets and photos).
 */
const tones: Record<PhotoTone, string> = {
  dusk: "radial-gradient(120% 90% at 85% 10%, rgb(222 170 104 / 0.55), transparent 55%), linear-gradient(165deg, #6a4c33 0%, #3a2b20 55%, #221a14 100%)",
  linen: "radial-gradient(110% 80% at 20% 0%, rgb(255 255 255 / 0.6), transparent 60%), linear-gradient(170deg, #ece3d2 0%, #d9c9ad 100%)",
  stone: "radial-gradient(110% 80% at 80% 0%, rgb(255 255 255 / 0.45), transparent 60%), linear-gradient(170deg, #d3cabb 0%, #a99d8b 100%)",
  sage: "radial-gradient(110% 80% at 75% 5%, rgb(244 236 214 / 0.5), transparent 60%), linear-gradient(170deg, #b3b9a2 0%, #6e7862 100%)",
  clay: "radial-gradient(110% 80% at 80% 5%, rgb(250 220 180 / 0.55), transparent 60%), linear-gradient(170deg, #cf9f77 0%, #8a5c3b 100%)",
  night: "radial-gradient(90% 70% at 70% 15%, rgb(212 176 122 / 0.35), transparent 60%), linear-gradient(170deg, #343845 0%, #15171d 100%)",
};
const darkTones: PhotoTone[] = ["dusk", "night", "clay", "sage"];

export function PhotoSlot({
  photo,
  className,
  sizes = "(min-width: 1024px) 33vw, 100vw",
  priority,
  caption = false,
  children,
}: {
  photo: PhotoRef;
  className?: string;
  sizes?: string;
  priority?: boolean;
  caption?: boolean;
  children?: React.ReactNode;
}) {
  const dark = darkTones.includes(photo.tone);
  return (
    <div className={cn("relative overflow-hidden bg-linen", className)}>
      {photo.src ? (
        <Image src={photo.src} alt={photo.alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div role="img" aria-label={photo.alt} className="absolute inset-0" style={{ background: tones[photo.tone] }}>
          {/* window-light lines give the empty frame depth */}
          <div
            className="absolute inset-0 opacity-[0.16]"
            style={{ backgroundImage: `repeating-linear-gradient(115deg, transparent 0 46px, ${dark ? "#f3e6cf" : "#ffffff"} 46px 47px)` }}
            aria-hidden
          />
          {caption && (
            <span
              className={cn(
                "absolute bottom-3 left-3 inline-flex max-w-[85%] items-center gap-1.5 rounded-[var(--radius-xs)] px-2 py-1 text-[0.6875rem] font-medium",
                dark ? "bg-black/25 text-ivory/90" : "bg-white/55 text-ink-soft",
              )}
            >
              <Camera size={12} aria-hidden className="shrink-0" />
              <span className="truncate">{photo.alt}</span>
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
