import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { PageHeader, Pill, Table } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/Button";

export const metadata = { title: "Properties" };

export default async function AdminProperties() {
  await requireStaff("properties.manage");
  const rows = await db
    .select({ p: schema.properties, rooms: count(schema.roomTypes.id) })
    .from(schema.properties)
    .leftJoin(schema.roomTypes, eq(schema.roomTypes.propertyId, schema.properties.id))
    .groupBy(schema.properties.id)
    .orderBy(asc(schema.properties.name));
  return (
    <>
      <PageHeader title="Properties" intro="Casa Rerri’s own and partner inventory." actions={<ButtonLink href="/admin/properties/new" variant="accent">Add property</ButtonLink>} />
      <Table
        head={["Property", "Location", "Inventory", "Room types", "Status"]}
        rows={rows.map(({ p, rooms }) => [
          <Link key="n" href={`/admin/properties/${p.id}`} className="font-semibold text-ink underline-offset-2 hover:underline">
            {p.name}
          </Link>,
          `${p.area}, ${p.city}`,
          p.source === "partner" ? "Partner" : "Casa Rerri",
          rooms,
          <span key="s" className="flex flex-wrap gap-1">
            <Pill tone={p.status === "active" ? "success" : p.status === "inactive" ? "danger" : "neutral"}>{p.status}</Pill>
            {p.featured && <Pill tone="bronze">featured</Pill>}
            {p.isDemo && <Pill tone="warning">demo</Pill>}
          </span>,
        ])}
      />
    </>
  );
}
