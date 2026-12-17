import { env } from "@/server/config/server-env";
import { safeEqual } from "@/server/security/crypto";

/** Cron endpoints require `Authorization: Bearer $CRON_SECRET` (Vercel Cron sends this). */
export function cronAuthorized(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  return safeEqual(h, `Bearer ${env().CRON_SECRET}`);
}
