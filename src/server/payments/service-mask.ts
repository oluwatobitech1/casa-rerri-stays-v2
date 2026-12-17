/** Mask personal data before storing gateway payloads (Security requirements). */
export function maskPayload(p: unknown): unknown {
  if (p == null || typeof p !== "object") return p;
  if (Array.isArray(p)) return p.map(maskPayload);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
    if (/email/i.test(k) && typeof v === "string") out[k] = v.replace(/^(.).*(@.*)$/, "$1***$2");
    else if (/phone|mobile/i.test(k) && typeof v === "string") out[k] = v.replace(/\d(?=\d{3})/g, "*");
    else if (/^(last4|bin|authorization_code|signature|card_number|account_number)$/i.test(k)) out[k] = "[masked]";
    else if (/^(authorization|card)$/i.test(k)) out[k] = "[masked]";
    else out[k] = maskPayload(v);
  }
  return out;
}
