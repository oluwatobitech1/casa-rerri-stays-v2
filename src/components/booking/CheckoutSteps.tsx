import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

const STEPS = ["Room", "Guest details", "Review and pay", "Confirmation"];

export function CheckoutSteps({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 text-[0.8125rem] sm:gap-3" aria-label="Booking progress">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2 sm:gap-3" aria-current={i === current ? "step" : undefined}>
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[0.75rem] font-bold", i < current ? "bg-success text-white" : i === current ? "bg-espresso text-ivory" : "border border-line-strong text-muted")}>
            {i < current ? <Check size={14} aria-hidden /> : i + 1}
          </span>
          <span className={cn("hidden font-semibold md:inline", i === current ? "text-ink" : "text-muted")}>{s}</span>
          {i < STEPS.length - 1 && <span className="h-px w-4 bg-line-strong sm:w-8" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}
