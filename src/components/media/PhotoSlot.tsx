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
  dusk: "radial-gradient(120% 90% at 85% 10%, rgb(217 173 85 / 0.38), transparent 55%), linear-gradient(165deg, #173a7a 0%, #0a1f4d 55%, #061338 100%)",
  linen: "radial-gradient(110% 80% at 20% 0%, rgb(255 255 255 / 0.7), transparent 60%), linear-gradient(170deg, #eef1f6 0%, #d6dce7 100%)",
  stone: "radial-gradient(110% 80% at 80% 0%, rgb(255 255 255 / 0.5), transparent 60%), linear-gradient(170deg, #d5dbe5 0%, #9aa6b8 100%)",
  sage: "radial-gradient(110% 80% at 75% 5%, rgb(233 199 127 / 0.3), transparent 60%), linear-gradient(170deg, #5a7d8c 0%, #2c4a5e 100%)",
  clay: "radial-gradient(110% 80% at 80% 5%, rgb(255 244 214 / 0.55), transparent 60%), linear-gradient(170deg, #e9c77f 0%, #b8862f 100%)",
  night: "radial-gradient(90% 70% at 70% 15%, rgb(217 173 85 / 0.28), transparent 60%), linear-gradient(170deg, #0b347a 0%, #040c26 100%)",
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
            style={{ backgroundImage: `repeating-linear-gradient(115deg, transparent 0 46px, ${dark ? "#e9c77f" : "#ffffff"} 46px 47px)` }}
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
