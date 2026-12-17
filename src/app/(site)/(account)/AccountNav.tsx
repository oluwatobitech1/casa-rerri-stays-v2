import Link from "next/link";
import { cn } from "@/lib/cn";

export function AccountNav({ current }: { current: "bookings" | "profile" }) {
  const items = [
    { k: "bookings", href: "/my-bookings", label: "My bookings" },
    { k: "profile", href: "/account", label: "Profile" },
  ] as const;
  return (
    <nav aria-label="Account" className="flex gap-1 border-b border-line">
      {items.map((i) => (
        <Link
          key={i.k}
          href={i.href}
          aria-current={current === i.k ? "page" : undefined}
          className={cn("-mb-px inline-flex h-12 items-center border-b-2 px-4 text-[0.9375rem] font-semibold", current === i.k ? "border-bronze text-ink" : "border-transparent text-muted hover:text-ink")}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
