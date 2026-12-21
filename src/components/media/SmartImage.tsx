"use client";

import { useState } from "react";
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
 * If a photo fails to load, try once more at the standard size (Hotelbeds), then hide it so the
 * card's colour panel shows instead of a broken-image icon and stray alt text.
 */
export function SmartImage({ src, alt, sizes, priority, className }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const [failed, setFailed] = useState(0);
  const unsplash = src.startsWith("https://images.unsplash.com/");
  const hotelbeds = src.startsWith(HB);
  if (failed >= 2 || (failed === 1 && !hotelbeds)) return null;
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
