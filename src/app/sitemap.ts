import type { MetadataRoute } from "next";
import { eq, and } from "drizzle-orm";
import { db, schema } from "@/server/db/client";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const [props, dests] = await Promise.all([
    db.select({ slug: schema.properties.slug, updatedAt: schema.properties.updatedAt }).from(schema.properties).where(and(eq(schema.properties.status, "active"), eq(schema.properties.isDemo, false))),
    db.select({ name: schema.destinations.name }).from(schema.destinations),
  ]);
  const fixed = ["", "/search", "/about", "/contact", "/help", "/partners", "/booking", "/legal/terms", "/legal/privacy", "/legal/cancellation", "/legal/cookies"].map((p) => ({ url: `${site}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 }));
  return [
    ...fixed,
    ...dests.map((d) => ({ url: `${site}/search?destination=${encodeURIComponent(d.name)}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...props.map((p) => ({ url: `${site}/hotel/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
