"use client";

import { Minus, Plus } from "lucide-react";

export function Stepper({
  label,
  detail,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  detail?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const btn =
    "grid size-10 place-items-center rounded-full border border-line-strong text-ink transition hover:border-ink disabled:opacity-35 disabled:hover:border-line-strong";
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div>
        <p className="font-semibold text-ink">{label}</p>
        {detail && <p className="text-[0.8125rem] text-muted">{detail}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>
          <Minus size={16} aria-hidden />
        </button>
        <output className="w-6 text-center font-semibold tabular-nums text-ink" aria-live="polite" aria-label={`${label}: ${value}`}>
          {value}
        </output>
        <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>
          <Plus size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
