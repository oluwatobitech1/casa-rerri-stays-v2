import { AlertCircle, CheckCircle2, Info, Loader2, SearchX, TriangleAlert, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cn("animate-spin text-bronze", className)} aria-hidden />;
}

/** Full-block loading state with an honest message. */
export function LoadingState({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex items-center justify-center gap-3 py-16 text-ink-soft", className)}>
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[var(--radius-sm)] bg-linen", className)} aria-hidden />;
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[var(--radius-md)] border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-linen text-bronze-deep">{icon ?? <SearchX size={22} aria-hidden />}</span>
      <div className="max-w-md">
        <h3 className="type-h3">{title}</h3>
        {body && <p className="mt-2 text-ink-soft">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorMessage({ title = "Something went wrong", children, action }: { title?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex gap-3 rounded-[var(--radius-md)] border border-danger/25 bg-danger-soft p-4 text-danger">
      <AlertCircle size={20} className="mt-0.5 shrink-0" aria-hidden />
      <div className="flex-1">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-1 text-[0.9375rem] text-ink-soft">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

type NoticeTone = "info" | "success" | "warning" | "danger";
const noticeStyles: Record<NoticeTone, { box: string; icon: ReactNode }> = {
  info: { box: "border-info/20 bg-info-soft text-info", icon: <Info size={18} aria-hidden /> },
  success: { box: "border-success/20 bg-success-soft text-success", icon: <CheckCircle2 size={18} aria-hidden /> },
  warning: { box: "border-warning/25 bg-warning-soft text-warning", icon: <TriangleAlert size={18} aria-hidden /> },
  danger: { box: "border-danger/25 bg-danger-soft text-danger", icon: <AlertCircle size={18} aria-hidden /> },
};

/** Inline notification banner. Used for system messages, toasts reuse its styling. */
export function Notification({
  tone = "info",
  title,
  children,
  onDismiss,
  className,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  const s = noticeStyles[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3", s.box, className)}>
      <span className="mt-0.5 shrink-0">{s.icon}</span>
      <div className="flex-1 text-[0.9375rem]">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-ink-soft">{children}</div>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="-m-1 grid size-8 place-items-center rounded text-current hover:bg-black/5" aria-label="Dismiss">
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Persistent marker that the content shown is sample data, not live availability. */
export function SampleDataNotice({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <p className={cn("inline-flex items-center gap-2 text-[0.8125rem] text-muted", className)}>
      <span className="inline-block size-1.5 rounded-full bg-bronze" aria-hidden />
      {children ?? "Sample properties and prices for design review — not live availability."}
    </p>
  );
}
