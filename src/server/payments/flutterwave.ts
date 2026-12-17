import "server-only";
import { env, paymentMode } from "../config/server-env";
import { safeEqual } from "../security/crypto";
import { GatewayError, type GatewayTransaction, type PaymentGateway } from "./types";

/**
 * Flutterwave Standard, API v3 (https://developer.flutterwave.com/docs).
 * Amounts in major units. Webhooks: the `verif-hash` header must equal the
 * secret hash set in the dashboard (FLUTTERWAVE_SECRET_HASH).
 * v4 differs (OAuth client credentials, HMAC-SHA256 `flutterwave-signature`);
 * confirm which key set the Casa Rerri dashboard shows before going live.
 */
const key = () => {
  const k = env().FLUTTERWAVE_SECRET_KEY;
  if (!k) throw new GatewayError("Flutterwave is not configured (FLUTTERWAVE_SECRET_KEY missing)");
  return k;
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${env().FLUTTERWAVE_API_BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let body: { status?: string; message?: string; data?: T } = {};
  try {
    body = JSON.parse(text);
  } catch {
    /* non-JSON */
  }
  if (!res.ok || body.status !== "success") throw new GatewayError(`Flutterwave: ${body.message ?? `HTTP ${res.status}`}`, text.slice(0, 5000));
  return body.data as T;
}

interface FwTxn {
  id: number;
  tx_ref: string;
  status: string;
  amount: number;
  charged_amount?: number;
  currency: string;
  app_fee?: number | null;
  created_at?: string;
}

export const flutterwave: PaymentGateway = {
  id: "flutterwave",
  label: "Flutterwave",
  isConfigured: () => !!env().FLUTTERWAVE_SECRET_KEY && !!env().FLUTTERWAVE_SECRET_HASH,
  mode: () => paymentMode().flutterwave,
  supports: (c) => c === "NGN" || c === "USD",

  async initialise(r) {
    const d = await call<{ link: string }>("/v3/payments", {
      method: "POST",
      body: JSON.stringify({
        tx_ref: r.reference,
        amount: r.amount,
        currency: r.currency,
        redirect_url: r.callbackUrl,
        customer: { email: r.email, name: r.name, phonenumber: r.phone ?? undefined },
        customizations: { title: "Casa Rerri Stays", description: `Booking ${r.bookingReference}` },
        meta: { booking_id: r.bookingId, booking_reference: r.bookingReference },
      }),
    });
    return { checkoutUrl: d.link };
  },

  async verify(reference) {
    const d = await call<FwTxn>(`/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`);
    return {
      status: d.status === "successful" ? "success" : d.status === "pending" ? "pending" : "failed",
      reference: d.tx_ref,
      gatewayTransactionId: String(d.id),
      amountPaid: d.amount,
      currency: d.currency,
      fee: d.app_fee ?? null,
      paidAt: d.created_at ?? null,
      raw: d,
    };
  },

  parseWebhook(rawBody, headers) {
    const given = headers.get("verif-hash") ?? "";
    const expected = env().FLUTTERWAVE_SECRET_HASH;
    const valid = !!expected && !!given && safeEqual(given, expected);
    let p: { event?: string; "event.type"?: string; data?: { id?: number; tx_ref?: string; status?: string; FlwRef?: string } } = {};
    try {
      p = JSON.parse(rawBody);
    } catch {
      return { valid: false, eventType: "malformed", eventId: null, reference: null, payload: null };
    }
    const type = p.event ?? p["event.type"] ?? "unknown";
    if (/refund/i.test(type)) {
      return {
        valid,
        eventType: type,
        eventId: `${type}:${p.data?.id ?? ""}`,
        reference: null,
        refund: { gatewayRefundId: p.data?.id != null ? String(p.data.id) : null, transactionReference: p.data?.tx_ref ?? null, status: /complete|success/i.test(p.data?.status ?? "") ? "processed" : /fail/i.test(p.data?.status ?? "") ? "failed" : "pending" },
        payload: p,
      };
    }
    return { valid, eventType: type, eventId: `${type}:${p.data?.id ?? p.data?.tx_ref ?? ""}`, reference: p.data?.tx_ref ?? null, payload: p };
  },

  async refund({ gatewayTransactionId, amount }) {
    if (!gatewayTransactionId) throw new GatewayError("Flutterwave refund needs the transaction id");
    const d = await call<{ id: number; status: string }>(`/v3/transactions/${gatewayTransactionId}/refund`, { method: "POST", body: JSON.stringify({ amount }) });
    return { gatewayRefundId: String(d.id), status: /complete|success/i.test(d.status) ? "processed" : "pending" };
  },

  async listTransactions(from, to) {
    const out: GatewayTransaction[] = [];
    for (let page = 1; page <= 50; page++) {
      const res = await fetch(`${env().FLUTTERWAVE_API_BASE}/v3/transactions?from=${from.slice(0, 10)}&to=${to.slice(0, 10)}&page=${page}`, {
        headers: { Authorization: `Bearer ${key()}` },
        cache: "no-store",
      });
      const body = (await res.json()) as { data?: FwTxn[]; meta?: { page_info?: { total_pages?: number } } };
      for (const t of body.data ?? []) out.push({ reference: t.tx_ref, gatewayTransactionId: String(t.id), amount: t.amount, currency: t.currency, fee: t.app_fee ?? null, status: t.status, paidAt: t.created_at ?? null });
      if (!body.meta?.page_info?.total_pages || page >= body.meta.page_info.total_pages) break;
    }
    return out;
  },
};

