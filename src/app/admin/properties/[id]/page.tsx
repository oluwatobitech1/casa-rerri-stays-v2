import Image from "next/image";
import { notFound } from "next/navigation";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { addDaysISO, todayLagos, eachNight } from "@/server/dates";
import { formatMoney } from "@/lib/format";
import { BOARD_LABELS } from "@/lib/facilities";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, Pill, inputCls, labelCls } from "@/components/admin/ui";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { Notification } from "@/components/ui/States";
import type { PhotoTone } from "@/lib/types";
import { deleteImage, makeCover, saveAvailability, saveRate, saveRoom, setPropertyStatus, updateProperty, uploadImage } from "../actions";
import { PropertyFields } from "../PropertyFields";

export const metadata = { title: "Edit property" };

export default async function EditProperty({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireStaff("properties.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await db.query.properties.findFirst({ where: eq(schema.properties.id, id) });
  if (!p) notFound();
  const today = todayLagos();
  const days = eachNight(today, addDaysISO(today, 21));
  const [dests, images, rooms] = await Promise.all([
    db.select({ id: schema.destinations.id, name: schema.destinations.name }).from(schema.destinations).orderBy(asc(schema.destinations.sort)),
    db.select().from(schema.propertyImages).where(eq(schema.propertyImages.propertyId, id)).orderBy(asc(schema.propertyImages.sort)),
    db.select().from(schema.roomTypes).where(eq(schema.roomTypes.propertyId, id)).orderBy(asc(schema.roomTypes.sort)),
  ]);
  const roomIds = rooms.map((r) => r.id);
  const [plans, cal] = roomIds.length
    ? await Promise.all([
        db.select().from(schema.ratePlans).where(inArray(schema.ratePlans.roomTypeId, roomIds)),
        db.select().from(schema.availability).where(and(inArray(schema.availability.roomTypeId, roomIds), gte(schema.availability.date, today), lt(schema.availability.date, addDaysISO(today, 21)))),
      ])
    : [[], []];
  const hidden = <input type="hidden" name="id" value={p.id} />;
  const { created } = await searchParams;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/properties", label: "Properties" }}
        title={p.name}
        intro={
          <span className="flex flex-wrap items-center gap-2">
            <Pill tone={p.status === "active" ? "success" : p.status === "inactive" ? "danger" : "neutral"}>{p.status}</Pill>
            {p.isDemo && <Pill tone="warning">Demonstration listing</Pill>}
            <a href={`/hotel/${p.slug}`} target="_blank" className="text-[0.875rem] font-semibold text-bronze-deep hover:underline">
              View on site ↗
            </a>
          </span>
        }
      />
      {created && <Notification tone="success" className="mb-6" title="Draft created">Add photos, at least one room type and a rate, then make it live.</Notification>}
      <div className="flex flex-col gap-6">
        <Card title="Visibility">
          <ActionForm action={setPropertyStatus} submit="Save visibility" inline>
            {hidden}
            <label className={labelCls}>
              Status
              <select name="status" defaultValue={p.status} className={inputCls}>
                <option value="draft">Draft (hidden)</option>
                <option value="active">Active (bookable)</option>
                <option value="inactive">Inactive (hidden)</option>
              </select>
            </label>
            <label className="flex min-h-11 items-center gap-2 text-[0.9375rem]">
              <input type="checkbox" name="featured" defaultChecked={p.featured} className="size-4 accent-[var(--color-espresso)]" /> Feature on homepage
            </label>
          </ActionForm>
        </Card>

        <Card title="Photos">
          <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {images.map((img, i) => (
              <li key={img.id} className="overflow-hidden rounded-[var(--radius-sm)] border border-line">
                {img.url ? (
                  <div className="relative aspect-[4/3]">
                    <Image src={img.url} alt={img.alt} fill sizes="240px" className="object-cover" />
                  </div>
                ) : (
                  <PhotoSlot photo={{ alt: img.alt, tone: img.tone as PhotoTone }} caption className="aspect-[4/3]" />
                )}
                <div className="flex flex-col gap-2 p-2">
                  <p className="truncate text-[0.75rem] text-ink-soft" title={img.alt}>
                    {i === 0 ? "★ Cover · " : ""}
                    {img.alt}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {i > 0 && (
                      <ActionForm action={makeCover} submit="Make cover" variant="ghost">
                        {hidden}
                        <input type="hidden" name="imageId" value={img.id} />
                      </ActionForm>
                    )}
                    <ActionForm action={deleteImage} submit="Remove" variant="ghost" confirm="Remove this photo?">
                      {hidden}
                      <input type="hidden" name="imageId" value={img.id} />
                    </ActionForm>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <ActionForm action={uploadImage} submit="Upload photo" inline>
            {hidden}
            <label className={labelCls}>
              Image (JPEG, PNG or WebP, max 5 MB)
              <input type="file" name="file" accept="image/jpeg,image/png,image/webp" className="text-[0.875rem]" required />
            </label>
            <label className={labelCls}>
              Description (alt text)
              <input name="alt" className={inputCls} placeholder="e.g. Living room with lagoon view" required />
            </label>
          </ActionForm>
        </Card>

        <Card title="Rooms, rates and availability">
          <div className="flex flex-col gap-6">
            {rooms.map((r) => {
              const rp = plans.filter((x) => x.roomTypeId === r.id);
              return (
                <details key={r.id} className="rounded-[var(--radius-sm)] border border-line" open={rooms.length <= 2}>
                  <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2">
                    <span className="font-semibold text-ink">{r.name}</span>
                    <span className="flex gap-2">
                      {!r.active && <Pill tone="danger">inactive</Pill>}
                      <Pill>{rp.length} rates</Pill>
                    </span>
                  </summary>
                  <div className="flex flex-col gap-6 border-t border-line p-4">
                    <ActionForm action={saveRoom} submit="Save room">
                      {hidden}
                      <input type="hidden" name="roomId" value={r.id} />
                      <RoomFields r={r} />
                    </ActionForm>

                    <div>
                      <h3 className="mb-3 text-[0.9375rem] font-semibold">Rates (net price per room per night, before markup)</h3>
                      <div className="flex flex-col gap-3">
                        {rp.map((rate) => (
                          <ActionForm key={rate.id} action={saveRate} submit="Save rate" variant="secondary" inline className="rounded-[var(--radius-sm)] bg-ivory p-3">
                            {hidden}
                            <input type="hidden" name="roomTypeId" value={r.id} />
                            <input type="hidden" name="rateId" value={rate.id} />
                            <RateFields rate={rate} />
                          </ActionForm>
                        ))}
                        <ActionForm action={saveRate} submit="Add rate" variant="ghost" inline className="rounded-[var(--radius-sm)] border border-dashed border-line-strong p-3">
                          {hidden}
                          <input type="hidden" name="roomTypeId" value={r.id} />
                          <RateFields />
                        </ActionForm>
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 text-[0.9375rem] font-semibold">Availability — next 3 weeks (rooms available · price override)</h3>
                      <div className="scroll-x mb-4 flex gap-1 pb-1">
                        {days.map((d) => {
                          const c = cal.find((a) => a.roomTypeId === r.id && a.date === d);
                          return (
                            <div key={d} className={`flex w-16 shrink-0 flex-col items-center rounded-[var(--radius-xs)] border p-1.5 text-center text-[0.6875rem] ${c?.closed ? "border-danger/40 bg-danger-soft" : c ? "border-bronze/40 bg-bronze-soft" : "border-line bg-surface"}`}>
                              <span className="text-muted">{d.slice(5)}</span>
                              <span className="text-[0.9375rem] font-bold text-ink">{c?.closed ? "×" : (c?.allotment ?? r.defaultAllotment)}</span>
                              <span className="truncate">{c?.priceOverride ? formatMoney(c.priceOverride, "NGN") : ""}</span>
                            </div>
                          );
                        })}
                      </div>
                      <ActionForm action={saveAvailability} submit="Update dates" variant="secondary" inline>
                        {hidden}
                        <input type="hidden" name="roomTypeId" value={r.id} />
                        <label className={labelCls}>
                          From
                          <input type="date" name="from" defaultValue={today} className={inputCls} required />
                        </label>
                        <label className={labelCls}>
                          To (inclusive)
                          <input type="date" name="to" defaultValue={addDaysISO(today, 6)} className={inputCls} required />
                        </label>
                        <label className={labelCls}>
                          Rooms available
                          <input type="number" name="allotment" min={0} placeholder={String(r.defaultAllotment)} className={inputCls} />
                        </label>
                        <label className={labelCls}>
                          Net price override (NGN)
                          <input type="number" name="priceOverride" min={1} placeholder="Blank = rate price" className={inputCls} />
                        </label>
                        <label className="flex min-h-11 items-center gap-2 text-[0.875rem]">
                          <input type="checkbox" name="closed" className="size-4" /> Closed
                        </label>
                        <label className="flex min-h-11 items-center gap-2 text-[0.875rem]">
                          <input type="checkbox" name="clear" className="size-4" /> Reset to defaults
                        </label>
                      </ActionForm>
                    </div>
                  </div>
                </details>
              );
            })}
            <details className="rounded-[var(--radius-sm)] border border-dashed border-line-strong" open={!rooms.length}>
              <summary className="min-h-12 cursor-pointer px-4 py-3 font-semibold text-bronze-deep">+ Add room type</summary>
              <div className="border-t border-line p-4">
                <ActionForm action={saveRoom} submit="Add room type" variant="accent">
                  {hidden}
                  <RoomFields />
                </ActionForm>
              </div>
            </details>
          </div>
        </Card>

        <Card title="Details">
          <ActionForm action={updateProperty} submit="Save details">
            {hidden}
            <PropertyFields p={p} destinations={dests} />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}

function RoomFields({ r }: { r?: typeof schema.roomTypes.$inferSelect }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className={labelCls}>
        Room name
        <input name="name" defaultValue={r?.name} className={inputCls} required />
      </label>
      <label className={labelCls}>
        Beds
        <input name="bed" defaultValue={r?.bed} placeholder="1 king bed" className={inputCls} required />
      </label>
      <label className={labelCls}>
        Size (m²)
        <input name="sizeSqm" type="number" min={0} defaultValue={r?.sizeSqm ?? ""} className={inputCls} />
      </label>
      <label className={labelCls}>
        Default rooms per night
        <input name="defaultAllotment" type="number" min={0} defaultValue={r?.defaultAllotment ?? 3} className={inputCls} required />
      </label>
      <label className={labelCls}>
        Max adults
        <input name="maxAdults" type="number" min={1} defaultValue={r?.maxAdults ?? 2} className={inputCls} required />
      </label>
      <label className={labelCls}>
        Max children
        <input name="maxChildren" type="number" min={0} defaultValue={r?.maxChildren ?? 0} className={inputCls} required />
      </label>
      <label className={`${labelCls} sm:col-span-2`}>
        Highlights (comma-separated)
        <input name="highlights" defaultValue={r?.highlights.join(", ")} className={inputCls} />
      </label>
      {r && (
        <label className={labelCls}>
          Status
          <select name="active" defaultValue={r.active ? "on" : "off"} className={inputCls}>
            <option value="on">Active</option>
            <option value="off">Inactive</option>
          </select>
        </label>
      )}
    </div>
  );
}

function RateFields({ rate }: { rate?: typeof schema.ratePlans.$inferSelect }) {
  return (
    <>
      <label className={labelCls}>
        Rate name
        <input name="name" defaultValue={rate?.name ?? ""} placeholder="Flexible — breakfast" className={inputCls} required />
      </label>
      <label className={labelCls}>
        Meal plan
        <select name="board" defaultValue={rate?.board ?? "breakfast"} className={inputCls}>
          {Object.entries(BOARD_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Refundable
        <select name="refundable" defaultValue={rate ? (rate.refundable ? "yes" : "no") : "yes"} className={inputCls}>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>
      <label className={labelCls}>
        Free cancel (days before)
        <input name="freeCancelDays" type="number" min={0} defaultValue={rate?.freeCancelDays ?? 3} className={`${inputCls} w-24`} />
      </label>
      <label className={labelCls}>
        Net price
        <input name="netPrice" type="number" min={1} step="0.01" defaultValue={rate?.netPrice ?? ""} className={`${inputCls} w-36`} required />
      </label>
      <label className={labelCls}>
        Currency
        <select name="currency" defaultValue={rate?.currency ?? "NGN"} className={inputCls}>
          <option>NGN</option>
          <option>USD</option>
        </select>
      </label>
      {rate && (
        <label className={labelCls}>
          Status
          <select name="active" defaultValue={rate.active ? "on" : "off"} className={inputCls}>
            <option value="on">Active</option>
            <option value="off">Inactive</option>
          </select>
        </label>
      )}
    </>
  );
}
