import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "./globals.css";
import { CurrencyProvider } from "@/components/providers/CurrencyProvider";
import { getSetting } from "@/server/settings";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const isProd = process.env.NEXT_PUBLIC_APP_ENV === "production";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Casa Rerri Stays — Hotels, apartments and stays", template: "%s · Casa Rerri Stays" },
  description: "Search and book hotels, serviced apartments and Casa Rerri residences in Lagos, Abuja and beyond. Pay securely in naira or US dollars with Paystack or Flutterwave.",
  applicationName: "Casa Rerri Stays",
  openGraph: { type: "website", siteName: "Casa Rerri Stays", locale: "en_NG", url: site },
  twitter: { card: "summary_large_image" },
  robots: isProd ? { index: true, follow: true } : { index: false, follow: false },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#f7f3ea", width: "device-width", initialScale: 1 };

/** Pages read live settings and inventory from the database, so nothing is prerendered at build time
 *  (the build must not need DATABASE_URL or other secrets). */
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const fx = await getSetting("fx");
  const saved = (await cookies()).get("crs_currency")?.value;
  return (
    <html lang="en-GB">
      <head>
        {/* connect early to the photo CDN so the first images start sooner */}
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
      </head>
      <body className="min-h-dvh">
        <CurrencyProvider ngnPerUsd={fx.ngnPerUsd} initial={saved === "USD" ? "USD" : "NGN"}>
          {children}
        </CurrencyProvider>
      </body>
    </html>
  );
}
