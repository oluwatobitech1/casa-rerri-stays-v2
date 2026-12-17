import { asc } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader } from "@/components/admin/ui";
import { createProperty } from "../actions";
import { PropertyFields } from "../PropertyFields";

export const metadata = { title: "Add property" };

export default async function NewProperty() {
  await requireStaff("properties.manage");
  const dests = await db.select({ id: schema.destinations.id, name: schema.destinations.name }).from(schema.destinations).orderBy(asc(schema.destinations.sort));
  return (
    <>
      <PageHeader back={{ href: "/admin/properties", label: "Properties" }} title="Add property" intro="Saved as a draft. Add photos, rooms and rates, then make it live." />
      <Card>
        <ActionForm action={createProperty} submit="Create draft property" variant="accent">
          <PropertyFields destinations={dests} />
        </ActionForm>
      </Card>
    </>
  );
}
