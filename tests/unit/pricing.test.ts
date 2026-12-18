import { describe, expect, it } from "vitest";
import { convert, margin, markupPercentFor, quote, refundFor } from "@/server/pricing";

const pricing = { vatPercent: 7.5, serviceCharge: { type: "percent" as const, value: 5, refundable: false }, confirmed: true };
const fx = { ngnPerUsd: 1500, asOf: "2026-12-16", confirmed: true };
const rules = [
  { scope: "global" as const, scopeKey: null, percent: 10, active: true },
  { scope: "supplier" as const, scopeKey: "casa-rerri", percent: 0, active: true },
  { scope: "destination" as const, scopeKey: "dubai", percent: 15, active: true },
];

describe("markup rules (FR-9.1)", () => {
  it("most specific rule wins", () => {
    expect(markupPercentFor(rules, "hotelbeds", null)).toBe(10);
    expect(markupPercentFor(rules, "casa-rerri", "lagos")).toBe(0);
    expect(markupPercentFor(rules, "hotelbeds", "dubai")).toBe(15);
  });
  it("ignores inactive rules", () => {
    expect(markupPercentFor([{ ...rules[0]!, active: false }], "x", null)).toBe(0);
  });
});

describe("quote", () => {
  const nights = [
    { date: "2027-01-10", amount: 100000 },
    { date: "2027-01-11", amount: 100000 },
  ];
  it("prices NGN stays: markup, VAT on room total, service charge", () => {
    const q = quote({ nightlyNet: nights, netCurrency: "NGN", rooms: 2, source: "hotelbeds", chargeCurrency: "NGN", pricing, fx, markupRules: rules });
    expect(q.roomTotal).toBe(440000); // 100k × 1.1 × 2 nights × 2 rooms
    expect(q.markup).toBe(40000);
    expect(q.taxes).toBe(33000);
    expect(q.serviceCharge).toBe(22000);
    expect(q.total).toBe(495000);
    expect(q.netCost).toBe(400000);
  });
  it("member discount comes off the room price; VAT and service charge follow the discounted price", () => {
    const q = quote({ nightlyNet: nights, netCurrency: "NGN", rooms: 2, source: "hotelbeds", chargeCurrency: "NGN", pricing, fx, markupRules: rules, discountPercent: 10 });
    expect(q.roomTotal).toBe(440000);
    expect(q.discount).toBe(44000);
    expect(q.taxes).toBe(29700); // 7.5% of 396,000
    expect(q.serviceCharge).toBe(19800); // 5% of 396,000
    expect(q.total).toBe(445500); // 495,000 × 0.9
    expect(margin({ markup: q.markup, serviceCharge: q.serviceCharge, discount: q.discount }, 0)).toBe(15800);
  });
  it("discount is capped and defaults to none", () => {
    expect(quote({ nightlyNet: nights, netCurrency: "NGN", rooms: 1, source: "x", chargeCurrency: "NGN", pricing, fx, markupRules: [] }).discount).toBe(0);
    expect(quote({ nightlyNet: nights, netCurrency: "NGN", rooms: 1, source: "x", chargeCurrency: "NGN", pricing, fx, markupRules: [], discountPercent: 90 }).discountPercent).toBe(50);
  });
  it("converts USD supplier rates into an NGN charge", () => {
    const q = quote({ nightlyNet: [{ date: "2027-01-10", amount: 100 }], netCurrency: "USD", rooms: 1, source: "demo-supplier", destinationId: "dubai", chargeCurrency: "NGN", pricing, fx, markupRules: rules });
    expect(q.roomTotal).toBe(172500); // 100 USD × 1500 × 1.15
  });
  it("charges in USD with cents", () => {
    const q = quote({ nightlyNet: [{ date: "2027-01-10", amount: 150000 }], netCurrency: "NGN", rooms: 1, source: "casa-rerri", chargeCurrency: "USD", pricing, fx, markupRules: rules });
    expect(q.roomTotal).toBe(100);
    expect(q.total).toBe(112.5);
  });
  it("supports a fixed NGN service charge, converted for USD", () => {
    const q = quote({ nightlyNet: [{ date: "2027-01-10", amount: 150000 }], netCurrency: "NGN", rooms: 1, source: "casa-rerri", chargeCurrency: "USD", pricing: { ...pricing, serviceCharge: { type: "fixed", value: 3000, refundable: false } }, fx, markupRules: rules });
    expect(q.serviceCharge).toBe(2);
  });
  it("refuses to price without a rate or nights", () => {
    expect(() => quote({ nightlyNet: [], netCurrency: "NGN", rooms: 1, source: "x", chargeCurrency: "NGN", pricing, fx, markupRules: [] })).toThrow();
    expect(() => quote({ nightlyNet: nights, netCurrency: "NGN", rooms: 1, source: "x", chargeCurrency: "NGN", pricing, fx: { ...fx, ngnPerUsd: 0 }, markupRules: [] })).toThrow();
  });
  it("converts both ways", () => {
    expect(convert(10, "USD", "NGN", 1500)).toBe(15000);
    expect(convert(15000, "NGN", "USD", 1500)).toBe(10);
  });
});

describe("refund calculation (Refunds rule 1)", () => {
  const b = { total: 495000, serviceCharge: 22000, taxes: 33000, roomTotal: 440000, currency: "NGN" as const };
  const policy = [
    { until: "2027-01-07T11:00:00.000Z", penaltyFraction: 0, text: "free" },
    { penaltyFraction: 1, text: "full" },
  ];
  it("before the deadline: full refund minus non-refundable service charge", () => {
    expect(refundFor({ ...b, cancellationPolicy: policy }, pricing, new Date("2027-01-01"))).toEqual({ penalty: 0, refund: 473000, serviceChargeKept: 22000 });
  });
  it("after the deadline: nothing back", () => {
    expect(refundFor({ ...b, cancellationPolicy: policy }, pricing, new Date("2027-01-08")).refund).toBe(0);
  });
  it("refundable service charge is returned", () => {
    expect(refundFor({ ...b, cancellationPolicy: policy }, { ...pricing, serviceCharge: { ...pricing.serviceCharge, refundable: true } }, new Date("2027-01-01")).refund).toBe(495000);
  });
  it("non-refundable rate refunds nothing", () => {
    expect(refundFor({ ...b, cancellationPolicy: [{ penaltyFraction: 1, text: "nr" }] }, pricing, new Date("2027-01-01")).refund).toBe(0);
  });
});
