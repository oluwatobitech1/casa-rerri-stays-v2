/**
 * Server-side pricing engine (FR-9.1–9.4). Pure functions: inputs are the
 * normalised net nightly prices from an adapter plus the admin settings.
 * The browser never computes a payable amount.
 */
import type { SettingsMap } from "./settings";

export type Ccy = "NGN" | "USD";

export interface MarkupRuleLite {
  scope: "global" | "supplier" | "destination";
  scopeKey: string | null;
  percent: number;
  active: boolean;
}

export interface QuoteInput {
  nightlyNet: { date: string; amount: number }[]; // per room
  netCurrency: Ccy;
  rooms: number;
  source: string;
  destinationId?: string | null;
  chargeCurrency: Ccy;
  pricing: SettingsMap["pricing"];
  fx: SettingsMap["fx"];
  markupRules: MarkupRuleLite[];
  /** Member discount on the room price (0–50). Taxes and service charge are worked out on the discounted price. */
  discountPercent?: number;
}

export interface Quote {
  currency: Ccy;
  fxRate: number; // NGN per USD used
  netCost: number; // in net currency, all rooms/nights
  netCurrency: Ccy;
  markupPercent: number;
  markup: number; // charge currency
  roomTotal: number; // charge currency, after markup, before any discount
  discountPercent: number;
  discount: number; // member discount, charge currency
  taxes: number;
  serviceCharge: number;
  total: number;
  nightly: { date: string; amount: number }[]; // selling price per night, all rooms, charge currency
}

const round = (n: number, c: Ccy) => (c === "NGN" ? Math.round(n) : Math.round(n * 100) / 100);

export function convert(amount: number, from: Ccy, to: Ccy, ngnPerUsd: number): number {
  if (from === to) return amount;
  return from === "USD" ? amount * ngnPerUsd : amount / ngnPerUsd;
}

/** Most specific active rule wins: destination → supplier → global. */
export function markupPercentFor(rules: MarkupRuleLite[], source: string, destinationId?: string | null): number {
  const active = rules.filter((r) => r.active);
  const dest = destinationId ? active.find((r) => r.scope === "destination" && r.scopeKey === destinationId) : undefined;
  const sup = active.find((r) => r.scope === "supplier" && r.scopeKey === source);
  const glob = active.find((r) => r.scope === "global");
  return (dest ?? sup ?? glob)?.percent ?? 0;
}

export function quote(i: QuoteInput): Quote {
  if (!i.nightlyNet.length) throw new Error("No nights to price");
  if (i.rooms < 1) throw new Error("At least one room");
  const c = i.chargeCurrency;
  const fx = i.fx.ngnPerUsd;
  if (!(fx > 0)) throw new Error("Exchange rate not set");
  const pct = markupPercentFor(i.markupRules, i.source, i.destinationId);

  const nightly = i.nightlyNet.map((n) => ({
    date: n.date,
    amount: round(convert(n.amount, i.netCurrency, c, fx) * (1 + pct / 100) * i.rooms, c),
  }));
  const netCost = i.nightlyNet.reduce((s, n) => s + n.amount, 0) * i.rooms;
  const netInCharge = convert(netCost, i.netCurrency, c, fx);
  const roomTotal = round(nightly.reduce((s, n) => s + n.amount, 0), c);
  const markup = round(roomTotal - netInCharge, c);
  const discountPercent = Math.min(50, Math.max(0, i.discountPercent ?? 0));
  const discount = round(roomTotal * (discountPercent / 100), c);
  const charged = roomTotal - discount;
  const taxes = round(charged * (i.pricing.vatPercent / 100), c);
  const sc = i.pricing.serviceCharge;
  const serviceCharge = round(sc.type === "percent" ? charged * (sc.value / 100) : convert(sc.value, "NGN", c, fx), c);
  return {
    currency: c,
    fxRate: fx,
    netCost: round(netCost, i.netCurrency),
    netCurrency: i.netCurrency,
    markupPercent: pct,
    markup,
    roomTotal,
    discountPercent,
    discount,
    taxes,
    serviceCharge,
    total: round(charged + taxes + serviceCharge, c),
    nightly,
  };
}

/** Margin after the gateway fee, in charge currency (FR-9.4). */
export function margin(q: Pick<Quote, "markup" | "serviceCharge"> & { discount?: number }, gatewayFee: number): number {
  return Math.round((q.markup - (q.discount ?? 0) + q.serviceCharge - gatewayFee) * 100) / 100;
}

/**
 * Refund on cancellation (Refunds rule 1): paid − supplier penalty −
 * non-refundable service charge. `now` decides which policy rule applies.
 */
export function refundFor(
  b: { total: number; serviceCharge: number; taxes: number; roomTotal: number; cancellationPolicy: { until?: string; penaltyFraction: number; text?: string }[]; currency: Ccy },
  pricing: SettingsMap["pricing"],
  now = new Date(),
): { penalty: number; refund: number; serviceChargeKept: number } {
  // first rule whose deadline hasn't passed; rules without `until` apply after all deadlines
  const rule = b.cancellationPolicy.find((r) => r.until && now < new Date(r.until)) ?? b.cancellationPolicy.find((r) => !r.until) ?? { penaltyFraction: 1 };
  const penalty = round((b.roomTotal + b.taxes) * rule.penaltyFraction, b.currency);
  const serviceChargeKept = pricing.serviceCharge.refundable ? 0 : b.serviceCharge;
  const refund = Math.max(0, round(b.total - penalty - serviceChargeKept, b.currency));
  return { penalty, refund, serviceChargeKept };
}
