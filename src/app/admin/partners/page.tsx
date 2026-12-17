import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { formatDateTime } from "@/lib/format";
import { PageHeader, Pill, Table } from "@/components/admin/ui";

export const metadata = { title: "Partners" };

export default async function Partners() {
  await requireStaff("partners.review");
  const rows = await db.select().from(schema.partners).orderBy(desc(schema.partners.createdAt));
  return (
    <>
      <PageHeader title="Partner applications" intro="Applications from the public “List your property” form. Approving creates a draft property." />
      <Table
        head={["Business", "Property", "City", "Rooms", "Received", "Status"]}
        rows={rows.map((p) => [
          <Link key="b" href={`/admin/partners/${p.id}`} className="font-semibold underline-offset-2 hover:underline">
            {p.businessName}
          </Link>,
          p.propertyName,
          p.propertyCity,
          p.roomCount,
          formatDateTime(p.createdAt),
          <Pill key="s" tone={p.status === "approved" ? "success" : p.status === "rejected" ? "danger" : "warning"}>{p.status}</Pill>,
        ])}
        empty="No partner applications yet."
      />
    </>
  );
}
