import type { Property } from "@/server/db/schema";
import { FACILITY_LABELS } from "@/lib/facilities";
import { inputCls, labelCls } from "@/components/admin/ui";

export function PropertyFields({ p, destinations }: { p?: Property; destinations: { id: string; name: string }[] }) {
  const t = (name: keyof Property, label: string, extra: Record<string, unknown> = {}) => (
    <label className={labelCls}>
      {label}
      <input name={name} defaultValue={(p?.[name] as string | number | undefined) ?? (extra.def as string) ?? ""} className={inputCls} required {...extra} />
    </label>
  );
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {t("name", "Property name")}
      {t("slug", "URL slug", { pattern: "[a-z0-9]+(-[a-z0-9]+)*", title: "lowercase-with-hyphens" })}
      {t("type", "Type (e.g. Serviced apartment, Hotel)")}
      <label className={labelCls}>
        Inventory
        <select name="source" defaultValue={p?.source ?? "casa-rerri"} className={inputCls}>
          <option value="casa-rerri">Casa Rerri own property</option>
          <option value="partner">Partner property</option>
        </select>
      </label>
      <label className={labelCls}>
        Star rating
        <select name="stars" defaultValue={p?.stars ?? 4} className={inputCls}>
          {[0, 1, 2, 3, 4, 5].map((s) => (
            <option key={s} value={s}>
              {s === 0 ? "Unrated" : `${s} stars`}
            </option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Destination
        <select name="destinationId" defaultValue={p?.destinationId ?? ""} className={inputCls} required>
          <option value="" disabled>
            Choose
          </option>
          {destinations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      {t("area", "Area / neighbourhood")}
      {t("city", "City")}
      {t("country", "Country", { def: "Nigeria" })}
      {t("address", "Street address")}
      {t("checkInFrom", "Check-in from (HH:MM)", { def: "14:00", pattern: "\\d{2}:\\d{2}" })}
      {t("checkOutUntil", "Check-out until (HH:MM)", { def: "12:00", pattern: "\\d{2}:\\d{2}" })}
      <label className={`${labelCls} md:col-span-2`}>
        Summary (one sentence, shown in search)
        <input name="summary" defaultValue={p?.summary ?? ""} maxLength={300} className={inputCls} required />
      </label>
      <label className={`${labelCls} md:col-span-2`}>
        Description (blank line between paragraphs)
        <textarea name="description" defaultValue={p?.description ?? ""} rows={6} className={`${inputCls} h-auto py-2`} required />
      </label>
      <fieldset className="md:col-span-2">
        <legend className="text-[0.8125rem] font-semibold text-ink">Facilities</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {Object.entries(FACILITY_LABELS).map(([k, label]) => (
            <label key={k} className="flex min-h-9 items-center gap-2 text-[0.875rem]">
              <input type="checkbox" name="facilities" value={k} defaultChecked={p?.facilities.includes(k)} className="size-4 accent-[var(--color-espresso)]" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
