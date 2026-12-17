import { count, and, eq } from "drizzle-orm";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { currentUser } from "@/server/auth/session";
import { getSetting } from "@/server/settings";
import { db, schema } from "@/server/db/client";
import { STAFF_ROLES } from "@/server/auth/permissions";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [user, contact, demo] = await Promise.all([
    currentUser(),
    getSetting("contact"),
    db.select({ n: count() }).from(schema.properties).where(and(eq(schema.properties.isDemo, true), eq(schema.properties.status, "active"))),
  ]);
  const hasDemo = (demo[0]?.n ?? 0) > 0 || process.env.MOCK_SUPPLIER_ENABLED === "true";
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-espresso focus:px-4 focus:py-2 focus:text-ivory">
        Skip to content
      </a>
      {hasDemo && (
        <div className="bg-espresso-deep text-center text-[0.75rem] font-medium text-ivory/80">
          <p className="container-page py-1.5">Listings marked “Demonstration” are sample properties and can only be booked with test payments.</p>
        </div>
      )}
      <Header user={user ? { firstName: user.firstName, isStaff: STAFF_ROLES.includes(user.role) } : null} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer contact={contact} />
      <WhatsAppButton number={contact.whatsappNumber} />
    </div>
  );
}
