import type { PhotoRef } from "@/lib/types";
import { cn } from "@/lib/cn";
import { MissingPhoto, SmartImage } from "./SmartImage";

const TONES: Record<PhotoRef["tone"], string> = {
  dusk: "linear-gradient(165deg,#173a7a,#061338)",
  night: "linear-gradient(170deg,#0b347a,#040c26)",
  linen: "linear-gradient(170deg,#eef1f6,#d6dce7)",
  stone: "linear-gradient(170deg,#d5dbe5,#9aa6b8)",
  sage: "linear-gradient(170deg,#5a7d8c,#2c4a5e)",
  clay: "linear-gradient(170deg,#e9c77f,#b8862f)",
};

/**
 * Every property, room, destination and offer image renders through PhotoSlot.
 * Photos are responsive and lazy-loaded (except `priority` ones above the fold);
 * a slot without a photo shows a brand-colour background (supplier hotels: navy, with the
 * hotel's name), which also shows through if a photo fails to load.
 */
export function PhotoSlot({
  photo,
  className,
  sizes = "(min-width: 1024px) 33vw, 100vw",
  priority,
  children,
}: {
  photo: PhotoRef;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Kept for older call sites. */
  caption?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-linen", className)} style={photo.src ? undefined : { backgroundImage: TONES[photo.tone] ?? TONES.linen }}>
      {/* A hotel with no photo gets a branded panel with its name (SmartImage does the same if a photo fails). */}
      {!photo.src && photo.tone === "dusk" && <MissingPhoto name={photo.alt} />}
      {photo.src && <SmartImage src={photo.src} alt={photo.alt} sizes={sizes} priority={priority} className="object-cover" />}
      {children}
    </div>
  );
}
