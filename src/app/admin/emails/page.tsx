import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { env } from "@/server/config/server-env";
import { formatDateTime } from "@/lib/format";
import { PageHeader, Pill, Table } from "@/components/admin/ui";
import { Notification } from "@/components/ui/States";

export const metadata = { title: "Emails" };

export default async function Emails() {
  await requireStaff("emails.view");
  const rows = await db.select().from(schema.emailOutbox).orderBy(desc(schema.emailOutbox.createdAt)).limit(100);
  const provider = env().EMAIL_PROVIDER;
  return (
    <>
      <PageHeader title="Email outbox" intro="Every transactional email the platform has generated (FR-10.1)." />
      {(provider === "none" || !env().EMAIL_API_KEY) && (
        <Notification tone="warning" className="mb-6" title="No email provider is configured">
          Emails are generated and stored here but not delivered. Set EMAIL_PROVIDER and EMAIL_API_KEY (Resend or Postmark) to send them.
        </Notification>
      )}
      <Table
        head={["To", "Subject", "Template", "Attachments", "Status", "Created"]}
        rows={rows.map((e) => [
          e.to.replace(/^(.).*(@.*)$/, "$1***$2"),
          <Link key="s" href={`/admin/emails/${e.id}`} className="font-medium underline-offset-2 hover:underline">
            {e.subject}
          </Link>,
          e.template,
          e.attachments.join(", ") || "—",
          <Pill key="st" tone={e.status === "sent" ? "success" : e.status === "failed" ? "danger" : "warning"}>{e.status.replace("_", " ")}</Pill>,
          formatDateTime(e.createdAt),
        ])}
        empty="No emails yet."
      />
    </>
  );
}
