import type { Metadata } from "next";
import { AuthShell } from "../AuthShell";
import { ForgotForm } from "../Forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <AuthShell title="Reset your password" intro="Enter the email for your account and we’ll send a link to choose a new password. The link expires in 30 minutes.">
      <ForgotForm />
    </AuthShell>
  );
}
