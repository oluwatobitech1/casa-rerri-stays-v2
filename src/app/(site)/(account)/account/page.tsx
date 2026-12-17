import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { Notification } from "@/components/ui/States";
import { AccountNav } from "../AccountNav";
import { PasswordForm, ProfileForm, VerifyBanner } from "./Forms";

export const metadata: Metadata = { title: "Your profile", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser("/account");
  const { welcome } = await searchParams;
  return (
    <div className="container-page max-w-4xl py-12">
      <h1 className="type-h1">Hello, {user.firstName}</h1>
      <div className="mt-6">
        <AccountNav current="profile" />
      </div>
      <div className="mt-8 flex flex-col gap-8">
        {welcome && <Notification tone="success" title="Welcome to Casa Rerri Stays">Your account is ready. We’ve sent a link to confirm your email.</Notification>}
        {!user.emailVerified && <VerifyBanner email={user.email} />}
        <section className="rounded-[var(--radius-md)] border border-line bg-surface p-6 sm:p-8">
          <h2 className="type-h3">Profile</h2>
          <ProfileForm user={{ firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone ?? "", nationality: user.nationality ?? "", preferredCurrency: user.preferredCurrency }} />
        </section>
        <section className="rounded-[var(--radius-md)] border border-line bg-surface p-6 sm:p-8">
          <h2 className="type-h3">Change password</h2>
          <PasswordForm />
        </section>
        <p className="text-[0.875rem] text-muted">
          To delete your account and personal data, contact us from the Contact page. We’ll confirm and complete the request in line with the Nigeria Data Protection Act 2023.
        </p>
      </div>
    </div>
  );
}
