import { asc, desc, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { requireStaff } from "@/server/auth/session";
import { getSetting } from "@/server/settings";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader, inputCls, labelCls } from "@/components/admin/ui";
import { addDestination, saveContact, saveDestination } from "./actions";
import { saveHero, saveOffer, saveTestimonial } from "./homepage-actions";

export const metadata = { title: "Site content" };

export default async function Content() {
  await requireStaff("content.manage");
  const [c, hero, subs, subCount, dests, offers, quotes] = await Promise.all([
    getSetting("contact"),
    getSetting("homepage"),
    db.select().from(schema.newsletterSubscribers).where(isNull(schema.newsletterSubscribers.unsubscribedAt)).orderBy(desc(schema.newsletterSubscribers.createdAt)).limit(25),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.newsletterSubscribers).where(isNull(schema.newsletterSubscribers.unsubscribedAt)),
    db.select().from(schema.destinations).orderBy(asc(schema.destinations.sort)),
    db.select().from(schema.offers).orderBy(asc(schema.offers.sort)),
    db.select().from(schema.testimonials).orderBy(asc(schema.testimonials.sort)),
  ]);
  const field = (name: string, label: string, value: string, extra: Record<string, unknown> = {}) => (
    <label className={labelCls}>
      {label}
      <input name={name} defaultValue={value} className={inputCls} {...extra} />
    </label>
  );
  return (
    <>
      <PageHeader title="Site content" intro="Business contact details, WhatsApp, social links, destinations, homepage offers and testimonials. Featured hotels are set on each property." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Homepage hero photo">
          <ActionForm action={saveHero} submit="Save hero photo">
            {hero.heroImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={hero.heroImageUrl} alt={hero.heroImageAlt} className="aspect-[4/3] w-full max-w-sm rounded-[var(--radius-md)] object-cover" />
            ) : (
              <p className="text-[0.875rem] text-muted">No photo yet — the homepage shows the navy hero without an image. Upload a real, professionally taken photo of a Casa Rerri property (landscape, at least 1600px wide).</p>
            )}
            <label className={labelCls}>
              Photo (JPG, PNG or WebP)
              <input type="file" name="file" accept="image/jpeg,image/png,image/webp" className={inputCls} />
            </label>
            {field("heroImageAlt", "Describe the photo (alt text)", hero.heroImageAlt, { placeholder: "Living room of a serviced apartment in Ikoyi" })}
            {hero.heroImageUrl && (
              <label className="flex items-center gap-2 text-[0.875rem]">
                <input type="checkbox" name="remove" /> Remove the current photo
              </label>
            )}
          </ActionForm>
        </Card>
        <Card title={`Newsletter subscribers (${subCount[0]?.n ?? 0})`}>
          {subs.length ? (
            <ul className="divide-y divide-line text-[0.875rem]">
              {subs.map((s) => (
                <li key={s.id} className="flex justify-between gap-4 py-2">
                  <span className="break-all">{s.email}</span>
                  <span className="shrink-0 text-muted">{s.createdAt.toISOString().slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[0.875rem] text-muted">No subscribers yet. Sign-ups from the homepage appear here with their consent date. Emails are not sent automatically.</p>
          )}
        </Card>
        <Card title="Contact details and WhatsApp">
          <ActionForm action={saveContact} submit="Save contact details">
            <div className="grid gap-3 sm:grid-cols-2">
              {field("supportEmail", "Support email", c.supportEmail, { type: "email" })}
              {field("supportPhone", "Support phone", c.supportPhone)}
              {field("whatsappNumber", "WhatsApp number (with country code)", c.whatsappNumber, { placeholder: "2348012345678", inputMode: "numeric" })}
              {field("supportHours", "Support hours", c.supportHours, { placeholder: "Mon–Sun, 8am–10pm WAT" })}
              <div className="sm:col-span-2">{field("address", "Office address", c.address)}</div>
              {field("instagram", "Instagram URL", c.socials.instagram, { type: "url" })}
              {field("facebook", "Facebook URL", c.socials.facebook, { type: "url" })}
              {field("x", "X URL", c.socials.x, { type: "url" })}
              {field("linkedin", "LinkedIn URL", c.socials.linkedin, { type: "url" })}
            </div>
            <p className="text-[0.8125rem] text-muted">Blank items are hidden on the site. The WhatsApp button appears on every page once a number is saved.</p>
          </ActionForm>
        </Card>
        <Card title="Destinations">
          <div className="flex flex-col gap-3">
            {dests.map((d) => (
              <ActionForm key={d.id} action={saveDestination} submit="Save" variant="secondary" inline className="rounded-[var(--radius-sm)] bg-ivory p-3">
                <input type="hidden" name="destId" value={d.id} />
                <span className="min-h-11 min-w-28 pt-3 font-semibold">{d.name}</span>
                <label className={`${labelCls} flex-1`}>
                  Blurb
                  <input name="blurb" defaultValue={d.blurb} className={inputCls} maxLength={140} />
                </label>
                <label className={labelCls}>
                  Order
                  <input name="sort" type="number" defaultValue={d.sort} className={`${inputCls} w-20`} />
                </label>
                <label className={labelCls}>
                  Photo
                  <input type="file" name="file" accept="image/jpeg,image/png,image/webp" className="max-w-52 text-[0.8125rem]" />
                </label>
                <label className="flex min-h-11 items-center gap-2 text-[0.875rem]">
                  <input type="checkbox" name="featured" defaultChecked={d.featured} className="size-4" /> Featured
                </label>
              </ActionForm>
            ))}
            <ActionForm action={addDestination} submit="Add destination" variant="ghost" inline className="rounded-[var(--radius-sm)] border border-dashed border-line-strong p-3">
              <label className={labelCls}>
                Name
                <input name="name" className={inputCls} required />
              </label>
              <label className={labelCls}>
                Country
                <input name="country" className={inputCls} required />
              </label>
            </ActionForm>
          </div>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Special offers (homepage)">
          <div className="flex flex-col gap-3">
            {[...offers, null].map((o) => (
              <ActionForm key={o?.id ?? "new"} action={saveOffer} submit={o ? "Save offer" : "Add offer"} variant={o ? "secondary" : "ghost"} className={o ? "rounded-[var(--radius-sm)] bg-ivory p-3" : "rounded-[var(--radius-sm)] border border-dashed border-line-strong p-3"}>
                <input type="hidden" name="offerId" value={o?.id ?? ""} />
                <div className="grid gap-3 sm:grid-cols-2">
                  {field("title", "Title", o?.title ?? "", { required: true, maxLength: 80 })}
                  {field("ctaLabel", "Button label", o?.ctaLabel ?? "Explore stays", { required: true, maxLength: 40 })}
                  <div className="sm:col-span-2">{field("description", "Description", o?.description ?? "", { required: true, maxLength: 240 })}</div>
                  {field("ctaHref", "Button link (page on this site)", o?.ctaHref ?? "/search", { required: true })}
                  {field("sort", "Order", String(o?.sort ?? 0), { type: "number", min: 0 })}
                  <label className={labelCls}>
                    Image
                    <input type="file" name="file" accept="image/jpeg,image/png,image/webp" className="text-[0.8125rem]" />
                  </label>
                </div>
                <div className="flex flex-wrap gap-4 text-[0.875rem]">
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={o?.active ?? true} className="size-4" /> Show on homepage</label>
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="isDemo" defaultChecked={o?.isDemo ?? false} className="size-4" /> Demonstration (shows a label)</label>
                  {o && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="delete" className="size-4" /> Delete</label>}
                </div>
              </ActionForm>
            ))}
          </div>
        </Card>
        <Card title="Testimonials (homepage)">
          <p className="mb-4 text-[0.875rem] text-ink-soft">Only tick “Verified” for real feedback from a guest who stayed. Unverified entries are shown with a “Placeholder — not a real review” label.</p>
          <div className="flex flex-col gap-3">
            {[...quotes, null].map((t) => (
              <ActionForm key={t?.id ?? "new"} action={saveTestimonial} submit={t ? "Save" : "Add testimonial"} variant={t ? "secondary" : "ghost"} className={t ? "rounded-[var(--radius-sm)] bg-ivory p-3" : "rounded-[var(--radius-sm)] border border-dashed border-line-strong p-3"}>
                <input type="hidden" name="testimonialId" value={t?.id ?? ""} />
                <label className={labelCls}>
                  Quote
                  <textarea name="quote" defaultValue={t?.quote ?? ""} rows={2} maxLength={400} className={`${inputCls} h-auto py-2`} required />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {field("author", "Guest name", t?.author ?? "", { required: true })}
                  {field("context", "Stay details", t?.context ?? "", { placeholder: "Lagos, March 2027" })}
                  {field("sort", "Order", String(t?.sort ?? 0), { type: "number", min: 0 })}
                </div>
                <div className="flex flex-wrap gap-4 text-[0.875rem]">
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={t?.active ?? true} className="size-4" /> Show</label>
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="verified" defaultChecked={t?.verified ?? false} className="size-4" /> Verified guest</label>
                  {t && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="delete" className="size-4" /> Delete</label>}
                </div>
              </ActionForm>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
