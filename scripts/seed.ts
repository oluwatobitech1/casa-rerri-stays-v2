/**
 * Seed: destinations, DEMONSTRATION properties (flagged is_demo and shown
 * labelled on the site), default markup rules and staff accounts.
 * Idempotent — safe to re-run. Usage: npm run db:seed
 *
 * Staff accounts: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create the
 * first super admin. In local/staging only, SEED_DEMO_STAFF=true also creates
 * one account per role (password = SEED_ADMIN_PASSWORD) for testing RBAC.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import * as s from "../src/server/db/schema";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });

const DESTINATIONS = [
  { id: "lagos", name: "Lagos", country: "Nigeria", blurb: "Island apartments, lagoon views and the city’s best dining.", tone: "dusk", sort: 1 },
  { id: "abuja", name: "Abuja", country: "Nigeria", blurb: "Calm, green districts close to government and business.", tone: "clay", sort: 2 },
  { id: "port-harcourt", name: "Port Harcourt", country: "Nigeria", blurb: "Garden hotels in Old GRA for business stays.", tone: "sage", sort: 3 },
  { id: "ibadan", name: "Ibadan", country: "Nigeria", blurb: "Hilltop views, Bodija and easy reach of the university.", tone: "stone", sort: 4 },
  { id: "calabar", name: "Calabar", country: "Nigeria", blurb: "Leafy streets, the marina and the December carnival.", tone: "sage", sort: 5 },
  { id: "enugu", name: "Enugu", country: "Nigeria", blurb: "The Coal City: Independence Layout and hillside retreats.", tone: "clay", sort: 6 },
  { id: "accra", name: "Accra", country: "Ghana", blurb: "Serviced apartments minutes from Kotoka Airport.", tone: "stone", sort: 7 },
  { id: "dubai", name: "Dubai", country: "United Arab Emirates", blurb: "Creekside five-stars and Downtown towers.", tone: "night", sort: 8 },
  { id: "london", name: "London", country: "United Kingdom", blurb: "Townhouse hotels near the parks and museums.", tone: "linen", sort: 9, featured: false },
];

type Room = { name: string; bed: string; size: number; adults: number; children: number; highlights: string[]; base: number; tone: string; allot?: number };
type Prop = {
  slug: string; name: string; type: string; source: "casa-rerri" | "partner"; stars: number; dest: string; area: string; city: string; address: string;
  summary: string; description: string; facilities: string[]; inFrom: string; outUntil: string; featured: boolean; rating: [number, number];
  images: [string, string][]; rooms: Room[];
};

const PROPS: Prop[] = [
  {
    slug: "casa-rerri-ikoyi-residences", name: "Casa Rerri Ikoyi Residences", type: "Serviced apartment", source: "casa-rerri", stars: 5, dest: "lagos", area: "Ikoyi", city: "Lagos",
    address: "Bourdillon Road, Ikoyi, Lagos", summary: "Quiet, fully serviced apartments a short drive from the Lekki–Ikoyi Link Bridge.",
    description: "Calm, generously proportioned apartments on a tree-lined Ikoyi street, with daily housekeeping, a resident concierge and 24-hour power.\n\nEach residence has a full kitchen and separate living space, suited to longer business stays and families who want room to settle in.",
    facilities: ["wifi", "power-24h", "air-conditioning", "kitchen", "pool", "gym", "parking", "concierge", "workspace", "family-rooms"], inFrom: "14:00", outUntil: "12:00", featured: true, rating: [9.2, 214],
    images: [["Living room with floor-to-ceiling windows", "dusk"], ["Main bedroom", "linen"], ["Kitchen and dining area", "stone"], ["Rooftop pool at sunset", "clay"], ["Building entrance and garden", "sage"]],
    rooms: [
      { name: "One-Bedroom Residence", bed: "1 king bed", size: 68, adults: 2, children: 1, highlights: ["Full kitchen", "City view", "Washer-dryer"], base: 185000, tone: "linen", allot: 4 },
      { name: "Two-Bedroom Residence", bed: "1 king bed · 2 single beds", size: 112, adults: 4, children: 2, highlights: ["Two bathrooms", "Balcony", "Dining for six"], base: 285000, tone: "stone", allot: 3 },
      { name: "Penthouse Residence", bed: "2 king beds", size: 190, adults: 4, children: 2, highlights: ["Private terrace", "Lagoon view", "Butler service"], base: 520000, tone: "dusk", allot: 1 },
    ],
  },
  {
    slug: "casa-rerri-maitama-apartments", name: "Casa Rerri Maitama Apartments", type: "Apartment", source: "casa-rerri", stars: 4, dest: "abuja", area: "Maitama", city: "Abuja",
    address: "Maitama District, Abuja, FCT", summary: "Private apartments in leafy Maitama, close to embassies and the Central Business District.",
    description: "Self-contained apartments with fast Wi-Fi, a dedicated workspace and secure parking, set in a gated compound in Maitama.\n\nA good base for diplomatic and business visits, with flexible weekly rates.",
    facilities: ["wifi", "power-24h", "air-conditioning", "kitchen", "parking", "workspace", "family-rooms"], inFrom: "14:00", outUntil: "12:00", featured: true, rating: [8.9, 97],
    images: [["Apartment living area", "stone"], ["Bedroom", "linen"], ["Garden compound", "sage"]],
    rooms: [
      { name: "Studio Apartment", bed: "1 queen bed", size: 40, adults: 2, children: 0, highlights: ["Kitchenette", "Work desk"], base: 95000, tone: "linen", allot: 4 },
      { name: "Two-Bedroom Apartment", bed: "2 queen beds", size: 95, adults: 4, children: 2, highlights: ["Full kitchen", "Garden view"], base: 175000, tone: "stone", allot: 2 },
    ],
  },
  {
    slug: "the-marina-house-victoria-island", name: "The Marina House", type: "Boutique hotel", source: "partner", stars: 4, dest: "lagos", area: "Victoria Island", city: "Lagos",
    address: "Adeola Odeku Street, Victoria Island, Lagos", summary: "A 48-room boutique hotel in the business district, close to restaurants and the waterfront.",
    description: "A design-led boutique hotel in the heart of Victoria Island, with a ground-floor all-day restaurant and a quiet courtyard bar.\n\nRooms are compact but well planned, with blackout curtains, a proper desk and rain showers.",
    facilities: ["wifi", "power-24h", "air-conditioning", "restaurant", "gym", "airport-shuttle", "workspace", "concierge"], inFrom: "15:00", outUntil: "12:00", featured: true, rating: [8.6, 1032],
    images: [["Courtyard bar at dusk", "dusk"], ["Deluxe king room", "linen"], ["All-day restaurant", "clay"], ["Rain shower bathroom", "stone"]],
    rooms: [
      { name: "Classic Queen Room", bed: "1 queen bed", size: 24, adults: 2, children: 0, highlights: ["Rain shower", "Work desk"], base: 98000, tone: "linen" },
      { name: "Deluxe King Room", bed: "1 king bed", size: 32, adults: 2, children: 1, highlights: ["Courtyard view", "Seating area"], base: 128000, tone: "stone" },
    ],
  },
  {
    slug: "shoreline-suites-lekki", name: "Shoreline Suites", type: "Hotel", source: "partner", stars: 4, dest: "lagos", area: "Lekki Phase 1", city: "Lagos",
    address: "Admiralty Way, Lekki Phase 1, Lagos", summary: "Relaxed suites with a pool deck, minutes from Lekki’s restaurants and beaches.",
    description: "A partner hotel on Admiralty Way with spacious suites, a large pool deck and an easy walk to Lekki’s cafés.\n\nFamily suites sleep four, with a separate lounge and kitchenette.",
    facilities: ["wifi", "pool", "power-24h", "air-conditioning", "restaurant", "parking", "family-rooms", "beach-access"], inFrom: "14:00", outUntil: "11:00", featured: true, rating: [8.1, 486],
    images: [["Pool deck", "sage"], ["Junior suite", "linen"], ["Lobby lounge", "clay"]],
    rooms: [
      { name: "Junior Suite", bed: "1 king bed", size: 38, adults: 2, children: 1, highlights: ["Pool view", "Lounge corner"], base: 112000, tone: "linen" },
      { name: "Family Suite", bed: "1 king bed · 1 sofa bed", size: 54, adults: 3, children: 2, highlights: ["Kitchenette", "Separate lounge"], base: 158000, tone: "sage" },
    ],
  },
  {
    slug: "central-park-hotel-wuse", name: "Central Park Hotel", type: "Hotel", source: "partner", stars: 3, dest: "abuja", area: "Wuse II", city: "Abuja",
    address: "Aminu Kano Crescent, Wuse II, Abuja", summary: "Practical, well-run hotel on Wuse II’s main dining street.",
    description: "Straightforward rooms, reliable power and a busy restaurant, on one of Abuja’s liveliest streets.",
    facilities: ["wifi", "power-24h", "air-conditioning", "restaurant", "parking"], inFrom: "14:00", outUntil: "12:00", featured: false, rating: [7.8, 652],
    images: [["Hotel exterior", "clay"], ["Standard room", "linen"]],
    rooms: [{ name: "Standard Double", bed: "1 double bed", size: 22, adults: 2, children: 1, highlights: ["City view"], base: 62000, tone: "linen" }],
  },
  {
    slug: "garden-court-port-harcourt", name: "Garden Court GRA", type: "Hotel", source: "partner", stars: 4, dest: "port-harcourt", area: "Old GRA", city: "Port Harcourt",
    address: "Forces Avenue, Old GRA, Port Harcourt", summary: "Garden hotel in Old GRA with a pool and a well-regarded restaurant.",
    description: "A partner hotel set around a landscaped garden, popular with energy-sector business travellers.",
    facilities: ["wifi", "pool", "power-24h", "air-conditioning", "restaurant", "gym", "airport-shuttle", "parking"], inFrom: "14:00", outUntil: "12:00", featured: true, rating: [8.3, 311],
    images: [["Garden and pool", "sage"], ["Executive room", "stone"]],
    rooms: [{ name: "Executive King", bed: "1 king bed", size: 30, adults: 2, children: 1, highlights: ["Garden view", "Lounge access"], base: 88000, tone: "stone" }],
  },
];

async function main() {
  for (const d of DESTINATIONS) {
    await db.insert(s.destinations).values({ ...d, featured: d.featured ?? true }).onConflictDoNothing();
  }
  for (const p of PROPS) {
    const existing = await db.query.properties.findFirst({ where: eq(s.properties.slug, p.slug) });
    if (existing) continue;
    const [row] = await db
      .insert(s.properties)
      .values({
        slug: p.slug, name: p.name, type: p.type, source: p.source, status: "active", stars: p.stars, destinationId: p.dest, area: p.area, city: p.city,
        country: "Nigeria", address: p.address, summary: p.summary, description: p.description, facilities: p.facilities, checkInFrom: p.inFrom, checkOutUntil: p.outUntil,
        featured: p.featured, isDemo: true, guestRating: p.rating[0], guestRatingCount: p.rating[1], guestRatingProvider: "Demonstration reviews",
      })
      .returning();
    await db.insert(s.propertyImages).values(p.images.map(([alt, tone], i) => ({ propertyId: row!.id, alt, tone, sort: i })));
    for (const [i, r] of p.rooms.entries()) {
      const [rt] = await db
        .insert(s.roomTypes)
        .values({ propertyId: row!.id, name: r.name, bed: r.bed, sizeSqm: r.size, maxAdults: r.adults, maxChildren: r.children, highlights: r.highlights, tone: r.tone, defaultAllotment: r.allot ?? 5, sort: i })
        .returning();
      await db.insert(s.ratePlans).values([
        { roomTypeId: rt!.id, name: "Saver — room only, non-refundable", board: "room-only", refundable: false, freeCancelDays: 0, netPrice: Math.round(r.base * 0.9), currency: "NGN" },
        { roomTypeId: rt!.id, name: "Flexible — breakfast included", board: "breakfast", refundable: true, freeCancelDays: 3, netPrice: r.base, currency: "NGN" },
      ]);
    }
  }
  // Demonstration homepage content (clearly labelled on the site; replace in Admin → Site content)
  if (!(await db.select().from(s.offers)).length) {
    await db.insert(s.offers).values([
      { title: "Longer stays in Abuja", description: "Example promotion layout. Offers you create in admin — weekly rates, seasonal deals — appear here with their own image and link.", tone: "clay", ctaLabel: "Explore Abuja stays", ctaHref: "/search?destination=Abuja", isDemo: true, sort: 1 },
      { title: "Weekend in Lagos", description: "Example promotion layout for a city break. Replace this text, image and link with a real offer before launch.", tone: "dusk", ctaLabel: "Explore Lagos stays", ctaHref: "/search?destination=Lagos", isDemo: true, sort: 2 },
    ]);
  }
  if (!(await db.select().from(s.testimonials)).length) {
    await db.insert(s.testimonials).values([
      { quote: "Placeholder text. Verified reviews from guests who have completed a stay will be shown here.", author: "Sample guest", context: "Placeholder — not a real review", verified: false, sort: 1 },
      { quote: "Placeholder text. This card shows how a short guest comment and its stay details will look.", author: "Sample guest", context: "Placeholder — not a real review", verified: false, sort: 2 },
      { quote: "Placeholder text. Casa Rerri staff add and verify testimonials in the admin panel.", author: "Sample guest", context: "Placeholder — not a real review", verified: false, sort: 3 },
    ]);
  }

  const rules = await db.select().from(s.markupRules);
  if (!rules.length) {
    await db.insert(s.markupRules).values([
      { scope: "global", scopeKey: null, percent: 10 },
      { scope: "supplier", scopeKey: "casa-rerri", percent: 0 },
    ]);
  }

  const email = process.env.SEED_ADMIN_EMAIL;
  const pw = process.env.SEED_ADMIN_PASSWORD;
  if (email && pw) {
    const ph = await hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const staff: [string, "super_admin" | "operations" | "finance" | "support"][] = [[email, "super_admin"]];
    if (process.env.SEED_DEMO_STAFF === "true" && process.env.NEXT_PUBLIC_APP_ENV !== "production") {
      const [local, domain] = email.split("@");
      staff.push([`${local}+ops@${domain}`, "operations"], [`${local}+finance@${domain}`, "finance"], [`${local}+support@${domain}`, "support"]);
    }
    for (const [e, role] of staff) {
      await db
        .insert(s.users)
        .values({ email: e, passwordHash: ph, firstName: role === "super_admin" ? "Casa Rerri" : role[0]!.toUpperCase() + role.slice(1), lastName: "Admin", role, emailVerifiedAt: new Date() })
        .onConflictDoNothing();
    }
  }
  const counts = await db.execute(sql`select (select count(*) from properties) p, (select count(*) from room_types) r, (select count(*) from users) u`);
  console.log("Seeded:", counts.rows[0]);
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
