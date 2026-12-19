import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { signOut } from "@/app/actions/session";
import { currentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Staff only", robots: { index: false, follow: false } };

/** Shown when a signed-in guest account opens /admin. */
export default async function StaffOnlyPage() {
  const user = await currentUser();
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16">
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)]">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-gold/15 text-bronze">
          <ShieldAlert size={24} aria-hidden />
        </span>
        <h1 className="mt-4 type-h3">The admin area is for Casa Rerri staff</h1>
        <p className="mt-2 text-[0.9375rem] text-ink-soft">
          {user ? (
            <>
              You’re signed in as <strong className="text-ink">{user.email}</strong>, which is a guest account. Sign out, then sign in with a staff account.
            </>
          ) : (
            "Sign in with a staff account to open the admin area."
          )}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {user ? (
            <form action={signOut}>
              <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] bg-navy px-5 text-[0.9375rem] font-bold text-white hover:bg-navy-2 sm:w-auto">
                Sign out
              </button>
            </form>
          ) : (
            <Link href="/login?next=/admin" className="inline-flex h-11 items-center justify-center rounded-[var(--radius-sm)] bg-navy px-5 text-[0.9375rem] font-bold text-white hover:bg-navy-2">
              Sign in
            </Link>
          )}
          <Link href="/" className="inline-flex h-11 items-center justify-center rounded-[var(--radius-sm)] border border-line-strong px-5 text-[0.9375rem] font-semibold text-ink hover:bg-ivory">
            Back to the homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
