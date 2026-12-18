import { count, and, eq } from "drizzle-orm";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/layout/ChatWidget";
import { CookieBanner } from "@/components/layout/CookieBanner";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { aiEnabled } from "@/server/assistant";
import { SignupOfferPopup } from "@/components/layout/SignupOfferPopup";
import { currentUser } from "@/server/auth/session";
import { getSetting } from "@/server/settings";
import { db, schema } from "@/server/db/client";
import { STAFF_ROLES } from "@/server/auth/permissions";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [user, contact, offer, demo] = await Promise.all([
    currentUser(),
    getSetting("contact"),
    getSetting("memberDiscount"),
    db.select({ n: count() }).from(schema.properties).where(and(eq(schema.properties.isDemo, true), eq(schema.properties.status, "active"))),
  ]);
  const hasDemo = (demo[0]?.n ?? 0) > 0 || process.env.MOCK_SUPPLIER_ENABLED === "true";
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0">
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
      <ChatWidget
        ai={aiEnabled()}
        whatsappNumber={contact.whatsappNumber}
        suggestions={["How do I book a stay?", "Can I cancel my booking?", "Is there a discount for creating an account?", "Which payment methods can I use?"]}
      />
      <MobileTabBar signedIn={!!user} />
      <CookieBanner />
      {!user && offer.enabled && offer.percent > 0 && <SignupOfferPopup percent={offer.percent} firstBookingOnly={offer.firstBookingOnly} />}
    </div>
  );
}
