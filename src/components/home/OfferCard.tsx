import { ArrowRight } from "lucide-react";
import type { OfferView } from "@/server/catalog";
import { PhotoSlot } from "@/components/media/PhotoSlot";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";

/** Promotional card managed in Admin → Site content → Special offers. */
export function OfferCard({ offer }: { offer: OfferView }) {
  return (
    <article className="group grid overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)] sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
      <PhotoSlot photo={offer.photo} className="aspect-[16/10] sm:aspect-auto sm:min-h-64" sizes="(min-width:1024px) 280px, (min-width:640px) 45vw, 100vw">
        {offer.isDemo && (
          <div className="absolute left-3 top-3">
            <Badge tone="warning">Demonstration offer</Badge>
          </div>
        )}
      </PhotoSlot>
      <div className="flex flex-col gap-3 p-6">
        <h3 className="type-h3">{offer.title}</h3>
        <p className="text-[0.9375rem] text-ink-soft">{offer.description}</p>
        <ButtonLink href={offer.ctaHref} variant="secondary" className="mt-auto w-fit" icon={<ArrowRight size={16} aria-hidden className="order-last transition-transform group-hover:translate-x-0.5" />}>
          {offer.ctaLabel}
        </ButtonLink>
      </div>
    </article>
  );
}
