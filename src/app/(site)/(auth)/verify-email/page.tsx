import type { Metadata } from "next";
import { CircleAlert, CircleCheck } from "lucide-react";
import { verifyEmail } from "@/server/auth/accounts";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const user = token ? await verifyEmail(token) : null;
  return (
    <div className="container-page flex justify-center py-20">
      <div className="flex max-w-lg flex-col items-center gap-5 rounded-[var(--radius-lg)] border border-line bg-surface p-10 text-center shadow-[var(--shadow-card)]">
        {user ? (
          <>
            <span className="grid size-16 place-items-center rounded-full bg-success-soft text-success">
              <CircleCheck size={30} aria-hidden />
            </span>
            <h1 className="type-h2">Email confirmed</h1>
            <p className="text-ink-soft">Thanks, {user.firstName}. Your account is ready, and any earlier bookings made with {user.email} are now in your account.</p>
            <ButtonLink href="/my-bookings">Go to my bookings</ButtonLink>
          </>
        ) : (
          <>
            <span className="grid size-16 place-items-center rounded-full bg-danger-soft text-danger">
              <CircleAlert size={30} aria-hidden />
            </span>
            <h1 className="type-h2">This link has expired</h1>
            <p className="text-ink-soft">Confirmation links work once and expire after 24 hours. Sign in and request a new one from your profile.</p>
            <ButtonLink href="/account">Go to my profile</ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}
