import { Quote } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";

/** Guest testimonial. Unverified entries always carry a visible placeholder label. */
export function TestimonialCard({ quote, author, context, verified }: { quote: string; author: string; context: string | null; verified: boolean }) {
  return (
    <figure className={cn("flex h-full flex-col gap-5 rounded-[var(--radius-md)] border bg-surface p-6", verified ? "border-line" : "border-dashed border-line-strong")}>
      <Quote size={26} className="text-bronze" aria-hidden />
      <blockquote className={cn("flex-1 text-[1.0625rem] font-medium leading-relaxed", verified ? "text-ink" : "text-muted")}>{quote}</blockquote>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <span>
          <span className="block font-semibold text-ink">{author}</span>
          {verified && context && <span className="text-[0.8125rem] text-muted">{context}</span>}
        </span>
        {!verified && <Badge tone="warning">Placeholder — not a real review</Badge>}
      </figcaption>
    </figure>
  );
}
