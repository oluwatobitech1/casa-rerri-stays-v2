import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { decrypt } from "@/server/security/crypto";
import { audit } from "@/server/audit";
import { formatDateTime } from "@/lib/format";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, Pill, inputCls, labelCls } from "@/components/admin/ui";
import { approvePartner, rejectPartner } from "../actions";

export const metadata = { title: "Partner application" };

export default async function Partner({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("partners.review");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await db.query.partners.findFirst({ where: eq(schema.partners.id, id) });
  if (!p) notFound();
  // Bank details: decrypted only for finance / super admin, and the viewing is audit-logged.
  const canSeeBank = can(user.role, "revenue.manage");
  let bank: { bankName: string; accountName: string; accountNumber: string } | null = null;
  if (canSeeBank) {
    bank = JSON.parse(decrypt(p.bankDetailsEnc));
    await audit(user, "partner.view_bank_details", "partner", id);
  }
  return (
    <>
      <PageHeader back={{ href: "/admin/partners", label: "Partners" }} title={p.businessName} intro={<Pill tone={p.status === "approved" ? "success" : p.status === "rejected" ? "danger" : "warning"}>{p.status}</Pill>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card title="Business">
            <dl className="grid gap-x-6 gap-y-2 text-[0.9375rem] sm:grid-cols-2">
              {[
                ["CAC number", p.cacNumber],
                ["Contact", p.contactName],
                ["Email", p.email],
                ["Phone", p.phone],
                ["Address", p.address],
                ["Received", formatDateTime(p.createdAt)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.8125rem] text-muted">{k}</dt>
                  <dd className="break-words text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card title="Property">
            <p className="font-semibold text-ink">
              {p.propertyName} · {p.propertyCity} · {p.roomCount} rooms
            </p>
            <p className="mt-3 whitespace-pre-line text-[0.9375rem] text-ink-soft">{p.propertyDescription}</p>
            {p.propertyId && (
              <Link href={`/admin/properties/${p.propertyId}`} className="mt-4 inline-block font-semibold text-bronze-deep hover:underline">
                Open property record →
              </Link>
            )}
          </Card>
          <Card title="Payout account">
            {bank ? (
              <p className="text-[0.9375rem]">
                {bank.bankName} · {bank.accountName} · {bank.accountNumber}
              </p>
            ) : (
              <p className="text-[0.9375rem] text-muted">Encrypted. Visible to finance and super admins only.</p>
            )}
          </Card>
        </div>
        {p.status === "pending" ? (
          <Card title="Decision">
            <div className="flex flex-col gap-5">
              <ActionForm action={approvePartner} submit="Approve and create draft property" variant="accent">
                <input type="hidden" name="partnerId" value={p.id} />
                <label className={labelCls}>
                  Note (optional)
                  <input name="note" className={inputCls} />
                </label>
              </ActionForm>
              <ActionForm action={rejectPartner} submit="Reject application" variant="ghost">
                <input type="hidden" name="partnerId" value={p.id} />
                <label className={labelCls}>
                  Reason
                  <input name="note" className={inputCls} required />
                </label>
              </ActionForm>
            </div>
          </Card>
        ) : (
          <Card title="Review">
            <p className="text-[0.9375rem] text-ink-soft">
              {p.status} {p.reviewedAt ? formatDateTime(p.reviewedAt) : ""}
              {p.reviewNote ? ` — ${p.reviewNote}` : ""}
            </p>
          </Card>
        )}
      </div>
    </>
  );
}
