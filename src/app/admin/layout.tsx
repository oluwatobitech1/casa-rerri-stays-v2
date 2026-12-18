import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Building2, CreditCard, FileClock, Handshake, Inbox, LayoutDashboard, Mail, Megaphone, Percent, Users, PlugZap } from "lucide-react";
import { requireStaff } from "@/server/auth/session";
import { can, ROLE_LABELS, type Permission } from "@/server/auth/permissions";
import { signOut } from "@/app/actions/session";
import { Logo } from "@/components/layout/Logo";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · Casa Rerri Stays" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const NAV: { href: string; label: string; perm: Permission; icon: React.ReactNode }[] = [
  { href: "/admin", label: "Dashboard", perm: "dashboard.view", icon: <LayoutDashboard size={18} aria-hidden /> },
  { href: "/admin/bookings", label: "Bookings", perm: "bookings.view", icon: <BookOpen size={18} aria-hidden /> },
  { href: "/admin/payments", label: "Payments", perm: "payments.view", icon: <CreditCard size={18} aria-hidden /> },
  { href: "/admin/suppliers", label: "Suppliers", perm: "bookings.view", icon: <PlugZap size={18} aria-hidden /> },
  { href: "/admin/properties", label: "Properties", perm: "properties.manage", icon: <Building2 size={18} aria-hidden /> },
  { href: "/admin/revenue", label: "Revenue", perm: "revenue.manage", icon: <Percent size={18} aria-hidden /> },
  { href: "/admin/content", label: "Site content", perm: "content.manage", icon: <Megaphone size={18} aria-hidden /> },
  { href: "/admin/partners", label: "Partners", perm: "partners.review", icon: <Handshake size={18} aria-hidden /> },
  { href: "/admin/tickets", label: "Support", perm: "tickets.manage", icon: <Inbox size={18} aria-hidden /> },
  { href: "/admin/emails", label: "Emails", perm: "emails.view", icon: <Mail size={18} aria-hidden /> },
  { href: "/admin/staff", label: "Staff", perm: "staff.manage", icon: <Users size={18} aria-hidden /> },
  { href: "/admin/audit", label: "Audit log", perm: "audit.view", icon: <FileClock size={18} aria-hidden /> },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff("dashboard.view");
  const items = NAV.filter((n) => can(user.role, n.perm)).map((n) => ({ href: n.href, label: n.label, icon: n.icon }));
  return (
    <div className="min-h-dvh bg-ivory lg:grid lg:grid-cols-[15.5rem_1fr]">
      <aside className="bg-navy lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex h-16 items-center justify-between px-5 lg:h-20">
          <Logo inverse />
          <span className="rounded-[var(--radius-xs)] bg-white/10 px-2 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-gold">Admin</span>
        </div>
        <AdminNav items={items} />
        <div className="mt-auto hidden border-t border-white/10 p-5 lg:block">
          <p className="text-[0.875rem] font-semibold text-white">
            {user.firstName} {user.lastName}
          </p>
          <p className="text-[0.75rem] text-white/60">{ROLE_LABELS[user.role]}</p>
          <div className="mt-3 flex gap-3 text-[0.8125rem]">
            <Link href="/" className="font-semibold text-gold hover:underline">
              View site
            </Link>
            <form action={signOut}>
              <button className="font-semibold text-white/75 hover:underline">Sign out</button>
            </form>
          </div>
        </div>
      </aside>
      <main id="main" className="min-w-0 px-4 py-8 sm:px-8 lg:px-10">
        {children}
      </main>
    </div>
  );
}
