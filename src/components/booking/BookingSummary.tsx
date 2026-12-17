import { CalendarDays, MapPin, Moon, Users } from "lucide-react";
import type { BookingView } from "@/lib/booking-view";
import { BOARD_LABELS } from "@/lib/facilities";
import { formatStayDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import type { BoardType, PhotoTone } from "@/lib/types";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { StarRating } from "@/components/ui/Rating";
import { Badge } from "@/components/ui/Badge";

export function BookingSummary({ b }: { b: BookingView }) {
  const guests = [plural(b.rooms, "room"), plural(b.adults, "adult"), b.children ? plural(b.children, "child", "children") : null].filter(Boolean).join(" · ");
  return (
    <section aria-labelledby="summary-title" className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
      <div className="flex gap-4 p-5">
        <PhotoSlot photo={{ src: b.property.imageUrl, alt: b.property.name, tone: (b.property.tone as PhotoTone) ?? "linen" }} className="size-24 shrink-0 rounded-[var(--radius-sm)]" sizes="96px" />
        <div className="flex flex-col gap-1">
          <StarRating stars={b.property.stars} size={12} />
          <h2 id="summary-title" className="font-serif text-[1.375rem] font-semibold leading-tight text-ink">
            {b.property.name}
          </h2>
          {b.property.city && (
            <p className="flex items-center gap-1 text-[0.8125rem] text-muted">
              <MapPin size={13} aria-hidden /> {b.property.city}
            </p>
          )}
          {b.isDemo && <Badge tone="warning" className="mt-1 w-fit">Demonstration listing</Badge>}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t border-line bg-line text-[0.875rem]">
        {[
          { icon: CalendarDays, k: "Check-in", v: formatStayDate(b.checkIn), sub: `From ${b.property.checkInFrom}` },
          { icon: CalendarDays, k: "Check-out", v: formatStayDate(b.checkOut), sub: `Until ${b.property.checkOutUntil}` },
          { icon: Moon, k: "Length of stay", v: plural(b.nights, "night") },
          { icon: Users, k: "Guests", v: guests },
        ].map((row) => (
          <div key={row.k} className="bg-surface p-4">
            <dt className="flex items-center gap-1.5 text-[0.75rem] font-medium text-muted">
              <row.icon size={13} aria-hidden /> {row.k}
            </dt>
            <dd className="mt-1 font-semibold text-ink">{row.v}</dd>
            {row.sub && <dd className="text-[0.75rem] text-muted">{row.sub}</dd>}
          </div>
        ))}
      </dl>
      <div className="border-t border-line p-5">
        <p className="text-[0.75rem] font-medium text-muted">Selected room</p>
        <p className="mt-1 font-semibold text-ink">
          {b.rooms > 1 ? `${b.rooms} × ` : ""}
          {b.roomName}
        </p>
        <p className="text-[0.875rem] text-ink-soft">{[b.bed, BOARD_LABELS[b.board as BoardType] ?? b.board].filter(Boolean).join(" · ")}</p>
      </div>
    </section>
  );
}
