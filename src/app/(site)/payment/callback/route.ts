import { NextResponse } from "next/server";
import { verifyAttempt } from "@/server/payments/service";
import { registerJobHandlers } from "@/server/jobs-registry";
import { runDueJobs } from "@/server/jobs";
import { PAYMENT_REFERENCE_PATTERN } from "@/server/payments/references";
import { env } from "@/server/config/server-env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Gateway redirect target (flow step 4). The query string is NOT trusted:
 * we only take the reference from it and verify with the gateway API.
 * Flutterwave appends tx_ref; Paystack appends reference/trxref.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const ref = u.searchParams.get("reference") ?? u.searchParams.get("tx_ref") ?? u.searchParams.get("trxref") ?? "";
  const site = env().NEXT_PUBLIC_SITE_URL;
  if (!PAYMENT_REFERENCE_PATTERN.test(ref)) return NextResponse.redirect(`${site}/payment/status?error=invalid`, 303);
  const out = await verifyAttempt(ref, "callback");
  if (out.state === "paid") {
    registerJobHandlers();
    await runDueJobs(3).catch(() => undefined); // try supplier booking now; cron retries if needed
  }
  return NextResponse.redirect(`${site}/payment/status?reference=${encodeURIComponent(ref)}`, 303);
}
