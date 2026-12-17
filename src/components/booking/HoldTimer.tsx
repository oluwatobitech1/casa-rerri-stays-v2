"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/cn";

/** Shows how long the room is held (FR-3.4). */
export function HoldTimer({ until }: { until: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(until).getTime() - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until]);
  if (left === null) return null;
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const expired = left === 0;
  return (
    <p role="timer" aria-live="off" className={cn("inline-flex items-center gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-[0.8125rem] font-semibold", expired ? "bg-warning-soft text-warning" : "bg-bronze-soft text-bronze-deep")}>
      <Timer size={15} aria-hidden />
      {expired ? "Hold expired — we’ll recheck availability when you continue" : `Room held for ${m}:${String(s).padStart(2, "0")}`}
    </p>
  );
}
