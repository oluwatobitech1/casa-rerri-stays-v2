import { asc } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { getSettings } from "@/server/settings";
import { paymentMode } from "@/server/config/server-env";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, Pill, inputCls, labelCls } from "@/components/admin/ui";
import { Notification } from "@/components/ui/States";
import { saveFx, saveGateways, saveMarkup, saveMemberDiscount, savePricing } from "./actions";

export const metadata = { title: "Revenue settings" };
const SUPPLIERS = ["casa-rerri", "hotelbeds", "ratehawk", "tbo", "demo-supplier"];

export default async function Revenue() {
  await requireStaff("revenue.manage");
  const [s, rules, dests] = await Promise.all([getSettings(), db.select().from(schema.markupRules), db.select().from(schema.destinations).orderBy(asc(schema.destinations.sort))]);
  const mode = paymentMode();
  return (
    <>
      <PageHeader title="Revenue settings" intro="Markups, service charge, VAT, exchange rate and payment gateways (FR-9, FR-11.6). Every change is audit-logged." />
      {(!s.pricing.confirmed || !s.fx.confirmed) && (
        <Notification tone="warning" className="mb-6" title="Default values in use">
          {!s.pricing.confirmed && "Service charge and VAT are still the defaults. "}
          {!s.fx.confirmed && "The exchange rate hasn’t been set by an admin yet. "}
          Save each section to confirm the values Casa Rerri wants.
        </Notification>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Markup rules — most specific wins (destination → supplier → global)">
          <div className="flex flex-col gap-3">
            {rules
              .sort((a, b) => a.scope.localeCompare(b.scope))
              .map((r) => (
                <ActionForm key={r.id} action={saveMarkup} submit="Save" variant="secondary" inline className="rounded-[var(--radius-sm)] bg-ivory p-3">
                  <input type="hidden" name="ruleId" value={r.id} />
                  <input type="hidden" name="scope" value={r.scope} />
                  <input type="hidden" name="scopeKey" value={r.scopeKey ?? ""} />
                  <span className="flex min-h-11 min-w-40 items-center gap-2 text-[0.9375rem]">
                    <Pill tone="bronze">{r.scope}</Pill> {r.scopeKey ?? "all bookings"}
                  </span>
                  <label className={labelCls}>
                    Markup %
                    <input name="percent" type="number" step="0.1" min={0} max={100} defaultValue={r.percent} className={`${inputCls} w-28`} />
                  </label>
                  <label className={labelCls}>
                    Status
                    <select name="active" defaultValue={r.active ? "on" : "off"} className={inputCls}>
                      <option value="on">Active</option>
                      <option value="off">Off</option>
                    </select>
                  </label>
                  {r.scope !== "global" && (
                    <label className="flex min-h-11 items-center gap-2 text-[0.8125rem]">
                      <input type="checkbox" name="delete" className="size-4" /> Delete
                    </label>
                  )}
                </ActionForm>
              ))}
            <ActionForm action={saveMarkup} submit="Add rule" variant="ghost" inline className="rounded-[var(--radius-sm)] border border-dashed border-line-strong p-3">
              <label className={labelCls}>
                Scope
                <select name="scope" defaultValue="destination" className={inputCls}>
                  <option value="supplier">Supplier</option>
                  <option value="destination">Destination</option>
                </select>
              </label>
              <label className={labelCls}>
                Supplier or destination
                <select name="scopeKey" className={inputCls}>
                  <optgroup label="Suppliers">
                    {SUPPLIERS.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Destinations">
                    {dests.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label className={labelCls}>
                Markup %
                <input name="percent" type="number" step="0.1" min={0} max={100} className={`${inputCls} w-28`} required />
              </label>
            </ActionForm>
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Service charge and VAT">
            <ActionForm action={savePricing} submit="Save charges">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className={labelCls}>
                  Service charge type
                  <select name="serviceType" defaultValue={s.pricing.serviceCharge.type} className={inputCls}>
                    <option value="percent">% of room total</option>
                    <option value="fixed">Fixed NGN per booking</option>
                  </select>
                </label>
                <label className={labelCls}>
                  Service charge value
                  <input name="serviceValue" type="number" step="0.01" min={0} defaultValue={s.pricing.serviceCharge.value} className={inputCls} />
                </label>
                <label className={labelCls}>
                  VAT %
                  <input name="vatPercent" type="number" step="0.01" min={0} max={50} defaultValue={s.pricing.vatPercent} className={inputCls} />
                </label>
              </div>
              <label className="flex min-h-11 items-center gap-2 text-[0.9375rem]">
                <input type="checkbox" name="refundable" defaultChecked={s.pricing.serviceCharge.refundable} className="size-4" /> Service charge is refunded on cancellation
              </label>
            </ActionForm>
          </Card>

          <Card title="Daily exchange rate">
            <p className="mb-3 text-[0.875rem] text-ink-soft">
              Current: ₦{s.fx.ngnPerUsd.toLocaleString("en-GB")} per US$1, set {s.fx.asOf}. USD prices are locked at room selection.
              {s.fx.usdPerEur ? ` Euro supplier prices convert at US$${s.fx.usdPerEur} per €1.` : " Euro rate not set: supplier rooms priced in euros are hidden."}
            </p>
            <ActionForm action={saveFx} submit="Update rate" inline>
              <label className={labelCls}>
                NGN per 1 USD
                <input name="ngnPerUsd" type="number" step="0.01" min={100} defaultValue={s.fx.ngnPerUsd} className={`${inputCls} w-40`} />
              </label>
              <label className={labelCls}>
                USD per 1 EUR
                <input name="usdPerEur" type="number" step="0.0001" min={0.5} max={3} defaultValue={s.fx.usdPerEur || ""} placeholder="e.g. 1.08" className={`${inputCls} w-40`} />
              </label>
            </ActionForm>
          </Card>

          <Card title="Sign-up offer (member discount)">
            <ActionForm action={saveMemberDiscount} submit="Save offer">
              <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]">
                <input type="checkbox" name="enabled" defaultChecked={s.memberDiscount.enabled} className="size-4" /> Offer switched on (shows the sign-up pop-up)
              </label>
              <label className="flex flex-col gap-1.5 text-[0.875rem] font-semibold text-ink">
                Discount on the room price (%)
                <input type="number" name="percent" min={1} max={50} step="0.5" defaultValue={s.memberDiscount.percent} className="h-11 w-32 rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3 font-normal" />
              </label>
              <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]">
                <input type="checkbox" name="firstBookingOnly" defaultChecked={s.memberDiscount.firstBookingOnly} className="size-4" /> First paid booking only
              </label>
              <p className="text-[0.8125rem] text-muted">Applies when a signed-in customer selects a room. VAT and service charge are worked out on the discounted price, and the discount reduces Casa Rerri’s margin, not the supplier’s rate.</p>
            </ActionForm>
          </Card>

          <Card title="Payment gateways">
            <ActionForm action={saveGateways} submit="Save gateways">
              <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]">
                <input type="checkbox" name="paystack" defaultChecked={s.gateways.paystack.enabled} className="size-4" /> Paystack enabled
                <Pill tone={mode.paystack === "missing" ? "danger" : "info"}>{mode.paystack === "missing" ? "keys missing" : `${mode.paystack} keys`}</Pill>
              </label>
              <label className="flex min-h-11 items-center gap-3 pl-7 text-[0.9375rem]">
                <input type="checkbox" name="paystackUsd" defaultChecked={s.gateways.paystack.usdEnabled} className="size-4" /> USD enabled on the Paystack account
              </label>
              <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]">
                <input type="checkbox" name="flutterwave" defaultChecked={s.gateways.flutterwave.enabled} className="size-4" /> Flutterwave enabled
                <Pill tone={mode.flutterwave === "missing" ? "danger" : "info"}>{mode.flutterwave === "missing" ? "keys missing" : `${mode.flutterwave} keys`}</Pill>
              </label>
              <p className="text-[0.8125rem] text-muted">Switching a gateway off hides it at checkout immediately (outage switch).</p>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
