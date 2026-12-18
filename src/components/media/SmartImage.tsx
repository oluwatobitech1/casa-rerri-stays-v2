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

export function SmartImage({ src, alt, sizes, priority, className }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const unsplash = src.startsWith("https://images.unsplash.com/");
  return <Image src={src} alt={alt} sizes={sizes} priority={priority} className={className} fill quality={unsplash ? 62 : 75} loader={unsplash ? unsplashLoader : undefined} />;
}
