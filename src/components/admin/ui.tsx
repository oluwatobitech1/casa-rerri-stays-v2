import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function PageHeader({ title, intro, actions, back }: { title: string; intro?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {back && (
          <Link href={back.href} className="mb-2 inline-flex min-h-9 items-center text-[0.875rem] font-semibold text-bronze-deep hover:underline">
            ← {back.label}
          </Link>
        )}
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
        {intro && <div className="mt-1 text-ink-soft">{intro}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn("rounded-[var(--radius-md)] border border-line bg-surface p-5 sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="type-title">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note, tone = "neutral", href }: { label: string; value: ReactNode; note?: ReactNode; tone?: "neutral" | "warning" | "danger" | "success"; href?: string }) {
  const body = (
    <>
      <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
      <p className={cn("mt-1 text-[1.75rem] font-bold leading-tight tabular-nums", tone === "warning" ? "text-warning" : tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-ink")}>{value}</p>
      {note && <p className="mt-1 text-[0.8125rem] text-muted">{note}</p>}
    </>
  );
  const cls = "block rounded-[var(--radius-md)] border border-line bg-surface p-5";
  return href ? (
    <Link href={href} className={cn(cls, "transition hover:border-bronze")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Responsive table: real table on desktop, labelled rows on phones. */
export function Table({ head, rows, empty = "Nothing here yet." }: { head: string[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="rounded-[var(--radius-md)] border border-dashed border-line-strong bg-surface px-5 py-10 text-center text-ink-soft">{empty}</p>;
  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
      <table className="w-full border-collapse text-left text-[0.875rem]">
        <thead className="hidden bg-linen/60 md:table-header-group">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 text-[0.75rem] font-semibold text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="grid gap-1 border-t border-line px-4 py-3 first:border-t-0 md:table-row md:p-0">
              {r.map((c, j) => (
                <td key={j} className="block align-top md:table-cell md:px-4 md:py-3">
                  <span className="mr-2 text-[0.75rem] font-semibold text-muted md:hidden">{head[j]}:</span>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pages, base }: { page: number; pages: number; base: string }) {
  if (pages <= 1) return null;
  const href = (p: number) => `${base}${base.includes("?") ? "&" : "?"}page=${p}`;
  return (
    <nav aria-label="Pagination" className="mt-5 flex items-center justify-between text-[0.875rem]">
      {page > 1 ? <Link className="inline-flex min-h-10 items-center font-semibold text-bronze-deep" href={href(page - 1)}>← Previous</Link> : <span />}
      <span className="text-muted">
        Page {page} of {pages}
      </span>
      {page < pages ? <Link className="inline-flex min-h-10 items-center font-semibold text-bronze-deep" href={href(page + 1)}>Next →</Link> : <span />}
    </nav>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" | "info" | "bronze" }) {
  const t = { neutral: "bg-linen text-ink-soft", success: "bg-success-soft text-success", warning: "bg-warning-soft text-warning", danger: "bg-danger-soft text-danger", info: "bg-info-soft text-info", bronze: "bg-bronze-soft text-bronze-deep" }[tone];
  return <span className={cn("inline-flex rounded-[var(--radius-xs)] px-2 py-1 text-[0.75rem] font-semibold leading-none", t)}>{children}</span>;
}

export const inputCls =
  "h-11 w-full rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3 text-[0.9375rem] text-ink focus:border-bronze focus:outline-none focus:shadow-[var(--shadow-focus)]";
export const labelCls = "flex flex-col gap-1.5 text-[0.8125rem] font-semibold text-ink";
