import type { ReactNode } from "react";

export function AuthShell({ title, intro, children, aside }: { title: string; intro?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="container-page grid gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-20">
      <div className="lg:pt-6">
        <h1 className="type-h1">{title}</h1>
        {intro && <div className="mt-4 max-w-md text-[1.0625rem] text-ink-soft">{intro}</div>}
        {aside && <div className="mt-8">{aside}</div>}
      </div>
      <div className="rounded-[var(--radius-md)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">{children}</div>
    </div>
  );
}
