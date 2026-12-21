"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import Image, { type ImageLoaderProps } from "next/image";

/**
 * Unsplash photos are resized and compressed by Unsplash's own image CDN (AVIF/WebP via
 * auto=format), so each device downloads only the width it needs and Vercel's image
 * quota isn't used. Every other image goes through Next.js's optimiser as usual.
 */
function unsplashLoader({ src, width, quality }: ImageLoaderProps) {
  const base = src.split("?")[0];
  return `${base}?auto=format&fit=crop&w=${width}&q=${quality ?? 62}`;
}

/**
 * Hotelbeds photos come from its CDN in fixed widths: the standard 320 px folder and "bigger"
 * (800 px), which every hotel photo has. Larger folders aren't guaranteed for every picture,
 * so they aren't used: a broken photo is worse than a slightly softer one.
 */
const HB = "https://photos.hotelbeds.com/giata/";
const hbPath = (src: string) => src.slice(HB.length).replace(/^(small|medium|bigger|xl|xxl|original)\//, "");
function hotelbedsLoader({ src, width }: ImageLoaderProps) {
  return `${HB}${width <= 320 ? "" : "bigger/"}${hbPath(src)}`;
}

/**
 * If a photo fails to load, try once more at the standard size (Hotelbeds), then show the
 * navy name panel instead of a broken-image icon and stray alt text.
 */
export function SmartImage({ src, alt, sizes, priority, className }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const [failed, setFailed] = useState(0);
  const unsplash = src.startsWith("https://images.unsplash.com/");
  const hotelbeds = src.startsWith(HB);
  if (failed >= 2 || (failed === 1 && !hotelbeds)) return <MissingPhoto name={alt} />;
  const retry = failed === 1 && hotelbeds;
  return (
    <Image
      key={retry ? "retry" : "first"}
      src={retry ? `${HB}${hbPath(src)}` : src}
      alt={alt}
      sizes={sizes}
      priority={priority}
      className={`${className ?? ""} text-transparent`}
      fill
      quality={unsplash ? 62 : 75}
      unoptimized={retry}
      loader={retry ? undefined : unsplash ? unsplashLoader : hotelbeds ? hotelbedsLoader : undefined}
      onError={() => setFailed((n) => n + 1)}
    />
  );
}

/** Navy panel with the hotel's name: for hotels whose supplier sent no photo, or whose photo won't load. */
export function MissingPhoto({ name }: { name: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-[linear-gradient(165deg,#173a7a,#061338)] p-6 text-center" aria-hidden>
      <div>
        <Building2 className="mx-auto size-9 text-gold/70" strokeWidth={1.4} />
        <p className="mt-2 line-clamp-2 font-[family-name:var(--font-display)] text-[1.25rem] font-medium leading-tight text-white/85">{name}</p>
      </div>
    </div>
  );
}
