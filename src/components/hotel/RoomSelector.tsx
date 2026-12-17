"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { BadgeCheck, BedDouble, ChevronDown, Maximize2, ShieldAlert, Users, UtensilsCrossed } from "lucide-react";
import type { PricedRate, PricedRoom, SearchCriteria } from "@/lib/types";
import { BOARD_LABELS } from "@/lib/facilities";
import { criteriaToQuery } from "@/lib/search-params";
import { formatDateTime, plural } from "@/lib/format";
import { cn } from "@/lib/cn";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Money, PriceDisplay } from "@/components/ui/Price";
import { ErrorMessage } from "@/components/ui/States";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { selectRoom, type SelectRoomState } from "@/app/(site)/hotel/[slug]/actions";

const shortDate = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="accent" disabled={disabled || pending} aria-busy={pending}>
      {pending ? "Holding room…" : "Select room"}
    </Button>
  );
}

function RateRow({ slug, rate, criteria, disabled }: { slug: string; rate: PricedRate; criteria: SearchCriteria; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const { currency } = useCurrency();
  const [state, action] = useActionState<SelectRoomState, FormData>(selectRoom, null);
  const panelId = `policy-${rate.rateKey.replace(/[^a-zA-Z0-9]/g, "")}`.slice(0, 60);
  return (
    <li className="grid gap-4 border-t border-line p-5 first:border-t-0 sm:grid-cols-[1fr_auto] sm:items-start">
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <UtensilsCrossed size={16} className="text-bronze" aria-hidden />
          {BOARD_LABELS[rate.board]}
        </p>
        {rate.refundable ? (
          <p className="flex items-start gap-2 text-[0.875rem] text-success">
            <BadgeCheck size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold">Free cancellation</strong>
              {rate.freeCancellationUntil ? ` until ${formatDateTime(rate.freeCancellationUntil)}` : ""}
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2 text-[0.875rem] text-danger">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold">Non-refundable</strong> — lower price, no refund if you cancel
            </span>
          </p>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={panelId}
          className="inline-flex min-h-9 w-fit items-center gap-1 text-[0.8125rem] font-semibold text-bronze-deep underline-offset-4 hover:underline"
        >
          Cancellation policy and price breakdown
          <ChevronDown size={14} className={cn("transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        {open && (
          <div id={panelId} className="mt-1 grid gap-4 rounded-[var(--radius-sm)] bg-ivory p-4 text-[0.875rem] md:grid-cols-2">
            <div>
              <p className="type-label mb-2">Cancellation policy (as provided)</p>
              <ul className="space-y-1.5 text-ink-soft">
                {rate.cancellationPolicy.map((r, i) => (
                  <li key={i}>{r.text}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="type-label mb-2">Nightly breakdown ({plural(criteria.rooms, "room")})</p>
              <ul className="space-y-1 text-ink-soft">
                {rate.nightly.map((n) => (
                  <li key={n.date} className="flex justify-between gap-4">
                    <span>{shortDate(n.date)}</span>
                    <Money ngn={n.amount} />
                  </li>
                ))}
                <li className="flex justify-between gap-4 border-t border-line pt-1">
                  <span>Taxes (VAT)</span>
                  <Money ngn={rate.taxes} />
                </li>
                <li className="flex justify-between gap-4">
                  <span>Service charge</span>
                  <Money ngn={rate.serviceCharge} />
                </li>
                <li className="flex justify-between gap-4 border-t border-line pt-1 font-semibold text-ink">
                  <span>Total</span>
                  <Money ngn={rate.total} />
                </li>
              </ul>
            </div>
          </div>
        )}
        {state?.error && <ErrorMessage title="Couldn’t hold this room">{state.error}</ErrorMessage>}
      </div>
      <form action={action} className="flex items-end justify-between gap-4 sm:flex-col sm:items-end">
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="rateKey" value={rate.rateKey} />
        <input type="hidden" name="criteria" value={criteriaToQuery(criteria)} />
        <input type="hidden" name="currency" value={currency} />
        <PriceDisplay ngn={rate.total} label={`${plural(rate.nightly.length, "night")} · ${plural(criteria.rooms, "room")}`} note="Incl. taxes and charges" />
        <SubmitButton disabled={disabled} />
      </form>
    </li>
  );
}

export function RoomSelector({ slug, rooms, criteria }: { slug: string; rooms: PricedRoom[]; criteria: SearchCriteria }) {
  return (
    <div className="flex flex-col gap-6">
      {rooms.map((room) => {
        const soldOut = room.available !== null && room.available < criteria.rooms;
        const blocked = !room.fitsParty;
        return (
          <article key={room.id} className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)]">
            <div className="grid gap-0 md:grid-cols-[16rem_1fr]">
              <PhotoSlot photo={room.photo} className="aspect-[16/10] md:aspect-auto md:min-h-48" sizes="(min-width:768px) 256px, 100vw" />
              <div className="flex flex-col gap-3 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="type-h3">{room.name}</h3>
                  {soldOut ? (
                    <Badge tone="danger">Not available for these dates</Badge>
                  ) : blocked ? (
                    <Badge tone="warning">Doesn’t fit your party — choose more rooms</Badge>
                  ) : room.available !== null && room.available <= 2 ? (
                    <Badge tone="warning">{plural(room.available, "room")} left</Badge>
                  ) : null}
                </div>
                <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[0.875rem] text-ink-soft">
                  {room.bed && (
                    <li className="flex items-center gap-1.5">
                      <BedDouble size={16} className="text-bronze" aria-hidden /> {room.bed}
                    </li>
                  )}
                  <li className="flex items-center gap-1.5">
                    <Users size={16} className="text-bronze" aria-hidden /> Sleeps {plural(room.maxAdults, "adult")}
                    {room.maxChildren ? ` + ${plural(room.maxChildren, "child", "children")}` : ""}
                  </li>
                  {room.sizeSqm && (
                    <li className="flex items-center gap-1.5">
                      <Maximize2 size={15} className="text-bronze" aria-hidden /> {room.sizeSqm} m²
                    </li>
                  )}
                </ul>
                {room.highlights.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {room.highlights.map((h) => (
                      <li key={h}>
                        <Badge>{h}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <ul className={cn("border-t border-line bg-surface", (blocked || soldOut) && "opacity-60")}>
              {room.rates.map((rate) => (
                <RateRow key={rate.rateKey} slug={slug} rate={rate} criteria={criteria} disabled={blocked || soldOut} />
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
