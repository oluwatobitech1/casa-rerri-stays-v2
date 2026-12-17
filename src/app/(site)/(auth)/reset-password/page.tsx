import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { AuthShell } from "../AuthShell";
import { ResetForm } from "../Forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Choose a new password" intro="For your security, you’ll be signed out of other devices.">
      {token ? <ResetForm token={token} /> : <ButtonLink href="/forgot-password">Request a reset link</ButtonLink>}
    </AuthShell>
  );
}
