import { reconcile } from "@/server/payments/service";
import { cronAuthorized } from "../auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Nightly: reconcile yesterday's gateway transactions against payment attempts. */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return new Response("unauthorized", { status: 401 });
  const url = new URL(req.url);
  const day = url.searchParams.get("day") ?? new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return new Response("bad day", { status: 400 });
  return Response.json(await reconcile(day));
}
