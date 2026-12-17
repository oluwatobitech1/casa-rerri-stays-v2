import { Star } from "lucide-react";
import { ratingWord } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Official star classification (hotel category). */
export function StarRating({ stars, size = 14, className }: { stars: number; size?: number; className?: string }) {
  if (!stars) return null;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-bronze", className)} role="img" aria-label={`${stars}-star property`}>
      {Array.from({ length: stars }, (_, i) => (
        <Star key={i} size={size} fill="currentColor" strokeWidth={0} aria-hidden />
      ))}
    </span>
  );
}

/** Guest review score out of 10, with its source. */
export function GuestRating({
  score,
  count,
  provider,
  compact = false,
  inverse = false,
}: {
  score: number;
  count?: number;
  provider?: string;
  compact?: boolean;
  inverse?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          "inline-grid h-8 min-w-10 place-items-center rounded-[var(--radius-sm)] px-1.5 text-[0.875rem] font-bold tabular-nums",
          inverse ? "bg-ivory text-ink" : "bg-espresso text-ivory",
        )}
        aria-label={`Guest rating ${score.toFixed(1)} out of 10`}
      >
        {score.toFixed(1)}
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className={cn("text-[0.875rem] font-semibold", inverse ? "text-ivory" : "text-ink")}>{ratingWord(score)}</span>
          {count !== undefined && (
            <span className={cn("text-[0.75rem]", inverse ? "text-ivory/75" : "text-muted")}>
              {count.toLocaleString("en-GB")} reviews{provider ? ` · ${provider}` : ""}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
