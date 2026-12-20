"use client";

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
 * Hotelbeds serves each hotel photo in fixed widths (320, 800, 1024 and 2048 px) from its own
 * CDN. Pick the smallest one that covers the requested width, so phones never download 2048 px.
 */
const HB = "https://photos.hotelbeds.com/giata/";
const HB_SIZES: [number, string][] = [
  [320, ""],
  [800, "bigger/"],
  [1024, "xl/"],
  [2048, "xxl/"],
];
function hotelbedsLoader({ src, width }: ImageLoaderProps) {
  const path = src.slice(HB.length).replace(/^(small|medium|bigger|xl|xxl|original)\//, "");
  const folder = (HB_SIZES.find(([w]) => w >= width) ?? HB_SIZES[HB_SIZES.length - 1]!)[1];
  return `${HB}${folder}${path}`;
}

export function SmartImage({ src, alt, sizes, priority, className }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const unsplash = src.startsWith("https://images.unsplash.com/");
  const hotelbeds = src.startsWith(HB);
  return (
    <Image
      src={src}
      alt={alt}
      sizes={sizes}
      priority={priority}
      className={className}
      fill
      quality={unsplash ? 62 : 75}
      loader={unsplash ? unsplashLoader : hotelbeds ? hotelbedsLoader : undefined}
    />
  );
}
