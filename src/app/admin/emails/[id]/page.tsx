import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { formatDateTime } from "@/lib/format";
import { Card, PageHeader, Pill } from "@/components/admin/ui";

export const metadata = { title: "Email" };

export default async function EmailView({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("emails.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const e = await db.query.emailOutbox.findFirst({ where: eq(schema.emailOutbox.id, id) });
  if (!e) notFound();
  return (
    <>
      <PageHeader back={{ href: "/admin/emails", label: "Emails" }} title={e.subject} intro={<span className="flex flex-wrap gap-2"><Pill>{e.status}</Pill> to {e.to} · {formatDateTime(e.createdAt)}{e.error ? ` · ${e.error}` : ""}</span>} />
      <Card>
        {/* Rendered in a sandboxed frame so the email's HTML can't affect the admin page */}
        <iframe title="Email preview" sandbox="" srcDoc={e.html} className="h-[70vh] w-full rounded-[var(--radius-sm)] border border-line bg-white" />
      </Card>
    </>
  );
}
