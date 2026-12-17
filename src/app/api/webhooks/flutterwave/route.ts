import { handleWebhook } from "@/server/payments/service";
import { registerJobHandlers } from "@/server/jobs-registry";
import { runDueJobs } from "@/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Flutterwave webhook. Raw body is read BEFORE parsing so the HMAC check is exact. */
export async function POST(req: Request) {
  const raw = await req.text();
  const res = await handleWebhook("flutterwave", raw, req.headers);
  if (res.status === 200) {
    registerJobHandlers();
    await runDueJobs(3).catch(() => undefined);
  }
  return new Response(res.body, { status: res.status });
}
