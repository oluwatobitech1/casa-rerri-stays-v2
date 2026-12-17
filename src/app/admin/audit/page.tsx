import { count, desc } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { formatDateTime } from "@/lib/format";
import { PageHeader, Pager, Table } from "@/components/admin/ui";

export const metadata = { title: "Audit log" };
const PER = 50;

export default async function Audit({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireStaff("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [rows, total] = await Promise.all([
    db.select().from(schema.auditLog).orderBy(desc(schema.auditLog.createdAt)).limit(PER).offset((page - 1) * PER),
    db.select({ n: count() }).from(schema.auditLog),
  ]);
  return (
    <>
      <PageHeader title="Audit log" intro="Every administrative action, with who did it and when (FR-11.8). Append-only." />
      <Table
        head={["When", "Who", "Action", "Entity", "Details", "IP"]}
        rows={rows.map((a) => [
          formatDateTime(a.createdAt),
          a.actorEmail ?? "system",
          <span key="a" className="font-medium">{a.action}</span>,
          `${a.entity}${a.entityId ? ` · ${a.entityId.slice(0, 12)}` : ""}`,
          <code key="d" className="line-clamp-2 break-all text-[0.75rem] text-ink-soft">{a.after ? JSON.stringify(a.after).slice(0, 160) : ""}</code>,
          a.ip ?? "",
        ])}
        empty="No admin actions recorded yet."
      />
      <Pager page={page} pages={Math.ceil((total[0]?.n ?? 0) / PER)} base="/admin/audit" />
    </>
  );
}
