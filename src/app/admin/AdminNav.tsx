"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function AdminNav({ items }: { items: { href: string; label: string; icon: ReactNode }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <nav aria-label="Admin" className="scroll-x flex gap-1 px-3 pb-3 lg:flex-col lg:overflow-y-auto lg:pb-3">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={active(i.href) ? "page" : undefined}
          className={cn(
            "relative flex h-10 shrink-0 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[0.9375rem] font-semibold transition-colors",
            active(i.href) ? "bg-white/12 text-white shadow-[inset_3px_0_0_var(--color-gold)]" : "text-white/70 hover:bg-white/6 hover:text-white",
          )}
        >
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
