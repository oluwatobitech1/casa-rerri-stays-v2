import type { MetadataRoute } from "next";

/** Private areas are never crawled. Search engines and AI answer engines (GEO/AEO) may read public pages. */
const PRIVATE = ["/admin", "/api", "/checkout", "/booking/", "/payment", "/account", "/my-bookings", "/reset-password", "/verify-email"];
const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "Bingbot"];

export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  // Staging and preview sites stay out of search results until launch.
  if (process.env.NEXT_PUBLIC_APP_ENV !== "production") return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }, ...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow: ["/", "/llms.txt"], disallow: PRIVATE }))],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
