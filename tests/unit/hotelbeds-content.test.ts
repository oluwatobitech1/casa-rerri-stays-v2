import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ db: {}, schema: {} }));
import { applyContent, photoUrl, toContent } from "@/server/suppliers/adapters/hotelbeds-content";

const content = {
  code: 1234,
  name: { content: "Test Hotel" },
  description: { content: "A calm hotel by the lagoon.\nRooms have sea views." },
  address: { content: "1 Marina Road" },
  city: { content: "LAGOS" },
  images: [
    { path: "12/1234/1234a_hb_r_001.jpg", imageTypeCode: "HAB", order: 1, roomCode: "DBL.ST" },
    { path: "12/1234/1234a_hb_a_002.jpg", imageTypeCode: "GEN", visualOrder: 2 },
    { path: "12/1234/1234a_hb_a_001.jpg", imageTypeCode: "GEN", visualOrder: 1 },
    { path: "12/1234/1234a_hb_a_001.jpg", imageTypeCode: "GEN", visualOrder: 1 },
  ],
};

describe("Hotelbeds content", () => {
  it("builds photo URLs on the Hotelbeds CDN, general pictures first, without duplicates", () => {
    const c = toContent(content);
    expect(c.photos.map((p) => p.src)).toEqual([
      "https://photos.hotelbeds.com/giata/bigger/12/1234/1234a_hb_a_001.jpg",
      "https://photos.hotelbeds.com/giata/bigger/12/1234/1234a_hb_a_002.jpg",
      "https://photos.hotelbeds.com/giata/bigger/12/1234/1234a_hb_r_001.jpg",
    ]);
    expect(c.photos[0]!.alt).toBe("Test Hotel");
    expect(c.roomPhotos["DBL.ST"]).toBe(photoUrl("12/1234/1234a_hb_r_001.jpg"));
    expect(c.description).toEqual(["A calm hotel by the lagoon.", "Rooms have sea views."]);
    expect(c.address).toBe("1 Marina Road, LAGOS");
  });

  it("puts photos, summary, address and room photos on the hotel", () => {
    const base = {
      hotel: { id: "1234", name: "Test Hotel", photos: [{ alt: "Test Hotel", tone: "linen" as const }], summary: "", description: [], address: "" },
      rooms: [{ id: "DBL.ST", name: "Double", photo: { alt: "Double", tone: "linen" as const } }],
    } as never;
    const out = applyContent(base, toContent(content));
    expect(out.hotel.photos).toHaveLength(3);
    expect(out.hotel.summary).toBe("A calm hotel by the lagoon.");
    expect(out.rooms[0]!.photo.src).toContain("1234a_hb_r_001.jpg");
  });

  it("leaves a hotel unchanged when there's no content", () => {
    const base = { hotel: { id: "1", photos: [{ alt: "x", tone: "linen" }] }, rooms: [] } as never;
    expect(applyContent(base, undefined)).toBe(base);
  });
});
