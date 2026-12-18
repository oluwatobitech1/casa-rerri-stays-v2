import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit", "@node-rs/argon2", "pg"],
  outputFileTracingIncludes: { "/api/bookings/**": ["./assets/fonts/**", "./assets/brand/**"], "/payment/**": ["./assets/fonts/**", "./assets/brand/**"], "/api/**": ["./assets/fonts/**", "./assets/brand/**"], "/admin/**": ["./assets/fonts/**", "./assets/brand/**"] },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  images: {
    // smaller files: AVIF first, then WebP; optimised images are cached for 31 days
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "photos.hotelbeds.com" },
      // sample photography (Unsplash licence) until Casa Rerri uploads its own
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
