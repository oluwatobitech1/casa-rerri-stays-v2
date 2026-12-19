import { describe, expect, it } from "vitest";
import { mapBoard, policyFromTiers, evenNightly, parseMap } from "@/server/suppliers/adapters/shared";
import { normaliseHotel } from "@/server/suppliers/adapters/hotelbeds.adapter";
import { addDaysISO, eachNight, nightsISO } from "@/server/dates";
import { validateCriteria, criteriaFromParams, criteriaToQuery } from "@/lib/search-params";

const c = { destination: "Dubai", checkIn: "2027-03-10", checkOut: "2027-03-13", rooms: 1, adults: 2, children: 0, childAges: [] };

describe("supplier normalisation helpers", () => {
  it("maps board codes", () => {
    expect(mapBoard("BB")).toBe("breakfast");
    expect(mapBoard("HB")).toBe("half-board");
    expect(mapBoard("AI")).toBe("all-inclusive");
    expect(mapBoard("RO")).toBe("room-only");
    expect(mapBoard("Breakfast included")).toBe("breakfast");
  });
  it("spreads a stay total across nights per room", () => {
    expect(evenNightly(600, "2027-03-10", "2027-03-13", 2)).toEqual([
      { date: "2027-03-10", amount: 100 },
      { date: "2027-03-11", amount: 100 },
      { date: "2027-03-12", amount: 100 },
    ]);
  });
  it("builds policy rules from penalty tiers", () => {
    const p = policyFromTiers([{ from: "2027-03-08T10:00:00Z", amount: 300 }], 600, "USD");
    expect(p[0]).toMatchObject({ until: "2027-03-08T10:00:00.000Z", penaltyFraction: 0 });
    expect(p[1]).toMatchObject({ penaltyFraction: 0.5 });
  });
  it("parses destination maps", () => {
    expect(parseMap("dubai:DXB, london:LON")).toEqual({ dubai: "DXB", london: "LON" });
  });
});

describe("Hotelbeds normalisation (published response shape)", () => {
  const h = {
    code: 1234,
    name: "Test Hotel",
    categoryName: "4 STARS",
    destinationName: "Dubai",
    zoneName: "Deira",
    currency: "USD",
    rooms: [
      {
        code: "DBL.ST",
        name: "Double Standard",
        rates: [
          { rateKey: "k1", rateType: "BOOKABLE" as const, net: "450.00", allotment: 5, boardCode: "BB", rooms: 1, adults: 2, children: 0, cancellationPolicies: [{ amount: "150.00", from: "2099-03-08T23:59:00+04:00" }] },
          { rateKey: "k2", rateType: "RECHECK" as const, net: "390.00", allotment: 2, boardCode: "RO", rooms: 1, adults: 2, children: 0, cancellationPolicies: [{ amount: "390.00", from: new Date().toISOString() }] },
        ],
      },
    ],
  };
  it("normalises hotel, rooms, rates and policies", () => {
    const n = normaliseHotel(h, c)!;
    expect(n.hotel).toMatchObject({ slug: "hotelbeds--1234", stars: 4, source: "hotelbeds", inventory: "supplier" });
    const [r1, r2] = n.rooms[0]!.rates;
    expect(r1).toMatchObject({ board: "breakfast", refundable: true, netCurrency: "USD" });
    expect(r1!.nightlyNet).toHaveLength(3);
    expect(r1!.nightlyNet[0]!.amount).toBe(150);
    expect(r2).toMatchObject({ board: "room-only", refundable: false, requiresRecheck: true });
    expect(n.rooms[0]!.available).toBe(2);
  });
  it("skips hotels priced in unsupported currencies", () => {
    expect(normaliseHotel({ ...h, currency: "EUR" }, c)).toBeNull(); // no euro rate set
    expect(normaliseHotel({ ...h, currency: "GBP" }, c, 1.1)).toBeNull();
  });
  it("converts euro prices to USD at the admin-set rate", () => {
    const n = normaliseHotel({ ...h, currency: "EUR" }, c, 1.1)!;
    const r1 = n.rooms[0]!.rates[0]!;
    expect(r1.netCurrency).toBe("USD");
    expect(r1.nightlyNet.reduce((t, x) => t + x.amount, 0)).toBeCloseTo(495, 2); // €450 × 1.1
  });
});

describe("dates and search validation (FR-1.2)", () => {
  it("date helpers", () => {
    expect(nightsISO("2027-02-27", "2027-03-02")).toBe(3);
    expect(eachNight("2027-12-31", "2028-01-02")).toEqual(["2027-12-31", "2028-01-01"]);
    expect(addDaysISO("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("rejects past check-in, reversed dates, >30 nights, adults < rooms", () => {
    const future = addDaysISO(new Date().toISOString().slice(0, 10), 10);
    expect(validateCriteria({ ...c, checkIn: "2020-01-01", checkOut: "2020-01-02" }).checkIn).toBeTruthy();
    expect(validateCriteria({ ...c, checkIn: future, checkOut: future }).checkOut).toBeTruthy();
    expect(validateCriteria({ ...c, checkIn: future, checkOut: addDaysISO(future, 31) }).checkOut).toMatch(/30 nights/);
    expect(validateCriteria({ ...c, checkIn: future, checkOut: addDaysISO(future, 2), rooms: 3, adults: 2 }).guests).toBeTruthy();
    expect(validateCriteria({ ...c, checkIn: future, checkOut: addDaysISO(future, 2) })).toEqual({});
  });
  it("clamps URL state to limits and round-trips (FR-1.4)", () => {
    const parsed = criteriaFromParams(new URLSearchParams("destination=Lagos&checkIn=2027-01-10&checkOut=2027-01-12&rooms=9&adults=40&children=2&ages=5,30"));
    expect(parsed.rooms).toBe(5);
    expect(parsed.adults).toBe(20);
    expect(parsed.childAges).toEqual([5, 17]);
    expect(criteriaFromParams(new URLSearchParams(criteriaToQuery(parsed)))).toEqual(parsed);
  });
});
