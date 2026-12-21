import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ db: {}, schema: {} }));
import { matchDestination, norm, toEntries } from "@/server/suppliers/adapters/hotelbeds-destinations";

const entries = toEntries([
  { code: "LOS", name: { content: "Lagos" }, countryCode: "NG", zones: [{ zoneCode: 1, name: "Victoria Island" }, { zoneCode: 2, name: { content: "Lekki" } }] },
  { code: "ABV", name: { content: "Abuja" }, countryCode: "NG" },
  { code: "PHC", name: { content: "Port Harcourt" }, countryCode: "NG" },
  { code: "CBQ", name: { content: "Calabar" }, countryCode: "NG" },
  { code: "ACC", name: { content: "Accra" }, countryCode: "GH" },
]);

describe("Hotelbeds destination matching", () => {
  it("normalises names", () => {
    expect(norm("Port-Harcourt (Rivers State)")).toBe("port harcourt");
    expect(norm("Abuja FCT")).toBe("abuja");
  });
  it("matches cities, districts and 'district, city' searches", () => {
    expect(matchDestination("Port Harcourt", entries)).toBe("PHC");
    expect(matchDestination("calabar", entries)).toBe("CBQ");
    expect(matchDestination("Lekki", entries)).toBe("LOS");
    expect(matchDestination("Ikeja, Lagos", entries)).toBe("LOS");
    expect(matchDestination("Accra, Ghana", entries)).toBe("ACC");
    expect(matchDestination("Abuja FCT", entries)).toBe("ABV");
  });
  it("returns nothing for places Hotelbeds doesn't have", () => {
    expect(matchDestination("Ibadan", entries)).toBeNull();
    expect(matchDestination("", entries)).toBeNull();
  });
});
