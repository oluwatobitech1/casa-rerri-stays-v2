import { inArray } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { ROLE_LABELS, ROLE_PERMISSIONS, STAFF_ROLES } from "@/server/auth/permissions";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, Pill, inputCls, labelCls } from "@/components/admin/ui";
import { inviteStaff, updateStaff } from "./actions";

export const metadata = { title: "Staff" };

export default async function Staff() {
  const me = await requireStaff("staff.manage");
  const staff = await db.select().from(schema.users).where(inArray(schema.users.role, STAFF_ROLES));
  const roleSelect = (def: string) => (
    <select name="role" defaultValue={def} className={inputCls}>
      {STAFF_ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABELS[r]}
        </option>
      ))}
      <option value="customer">Remove staff access</option>
    </select>
  );
  return (
    <>
      <PageHeader title="Staff and roles" intro="Role-based access (FR-11.1). Changes sign the person out everywhere." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="Team">
          <ul className="flex flex-col gap-3">
            {staff.map((u) => (
              <li key={u.id} className="rounded-[var(--radius-sm)] bg-ivory p-3">
                <p className="font-semibold text-ink">
                  {u.firstName} {u.lastName} <span className="font-normal text-muted">· {u.email}</span> {u.disabledAt && <Pill tone="danger">disabled</Pill>}
                </p>
                {u.id === me.id ? (
                  <p className="mt-1 text-[0.875rem] text-muted">{ROLE_LABELS[u.role]} (you)</p>
                ) : (
                  <ActionForm action={updateStaff} submit="Save" variant="secondary" inline className="mt-2">
                    <input type="hidden" name="userId" value={u.id} />
                    <label className={labelCls}>
                      Role
                      {roleSelect(u.role)}
                    </label>
                    <label className="flex min-h-11 items-center gap-2 text-[0.875rem]">
                      <input type="checkbox" name="disabled" defaultChecked={!!u.disabledAt} className="size-4" /> Disabled
                    </label>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex flex-col gap-6">
          <Card title="Invite a team member">
            <ActionForm action={inviteStaff} submit="Send invite" variant="accent">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelCls}>
                  First name
                  <input name="firstName" className={inputCls} />
                </label>
                <label className={labelCls}>
                  Last name
                  <input name="lastName" className={inputCls} />
                </label>
              </div>
              <label className={labelCls}>
                Email
                <input name="email" type="email" className={inputCls} required />
              </label>
              <label className={labelCls}>
                Role
                {roleSelect("support")}
              </label>
            </ActionForm>
          </Card>
          <Card title="What each role can do">
            <dl className="flex flex-col gap-3 text-[0.875rem]">
              {STAFF_ROLES.map((r) => (
                <div key={r}>
                  <dt className="font-semibold text-ink">{ROLE_LABELS[r]}</dt>
                  <dd className="text-ink-soft">{ROLE_PERMISSIONS[r].join(", ")}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
