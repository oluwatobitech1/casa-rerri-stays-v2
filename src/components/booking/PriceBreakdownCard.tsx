import type { BookingView } from "@/lib/booking-view";
import { formatMoney, plural } from "@/lib/format";

/** Price breakdown (FR-4.3) in the booking's locked charge currency. */
export function PriceBreakdownCard({ b, title = "Price breakdown", paid = false }: { b: BookingView; title?: string; paid?: boolean }) {
  const m = (n: number) => formatMoney(n, b.currency);
  const rows = [
    { k: `Room rate (${plural(b.rooms, "room")} × ${plural(b.nights, "night")})`, v: b.roomTotal },
    ...(b.discount > 0 ? [{ k: `Member discount (${b.discountPercent}%)`, v: -b.discount, discount: true }] : []),
    { k: "Taxes (VAT)", v: b.taxes },
    { k: "Service charge", v: b.serviceCharge },
  ];
  return (
    <section aria-label={title} className="rounded-[var(--radius-md)] border border-line bg-surface p-5">
      <h2 className="type-title">{title}</h2>
      <dl className="mt-4 space-y-2.5 text-[0.9375rem]">
        {rows.map((r) => (
          <div key={r.k} className="flex justify-between gap-4">
            <dt className="text-ink-soft">{r.k}</dt>
            <dd className={"discount" in r ? "font-semibold tabular-nums text-success" : "font-medium tabular-nums text-ink"}>{r.v < 0 ? `− ${m(-r.v)}` : m(r.v)}</dd>
          </div>
        ))}
        <div className="flex items-end justify-between gap-4 border-t border-line pt-4">
          <dt>
            <span className="block font-semibold text-ink">{paid ? "Total paid" : "Total to pay"}</span>
            <span className="text-[0.75rem] text-muted">{b.currency === "NGN" ? "Nigerian naira (NGN)" : "US dollars (USD), rate locked"}</span>
          </dt>
          <dd className="text-[1.625rem] font-bold leading-none tabular-nums text-ink">{m(b.total)}</dd>
        </div>
      </dl>
    </section>
  );
}
