"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function AdminNav({ items }: { items: { href: string; label: string; icon: ReactNode }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <nav aria-label="Admin" className="scroll-x flex gap-1 px-3 pb-3 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={active(i.href) ? "page" : undefined}
          className={cn(
            "flex h-10 shrink-0 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[0.9375rem] font-medium",
            active(i.href) ? "bg-espresso text-ivory" : "text-ink-soft hover:bg-linen hover:text-ink",
          )}
        >
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
