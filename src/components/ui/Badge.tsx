import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "bronze" | "success" | "info" | "warning" | "danger" | "dark";

const tones: Record<Tone, string> = {
  neutral: "bg-linen text-ink-soft",
  bronze: "bg-bronze-soft text-bronze-deep",
  success: "bg-success-soft text-success",
  info: "bg-info-soft text-info",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  dark: "bg-espresso/85 text-ivory backdrop-blur-sm",
};

export function Badge({ tone = "neutral", icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] px-2 py-1 text-[0.75rem] font-semibold leading-none", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
