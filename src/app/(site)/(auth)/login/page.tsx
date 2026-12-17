import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth/session";
import { AuthShell } from "../AuthShell";
import { LoginForm } from "../Forms";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(sp.next?.startsWith("/") ? sp.next : "/my-bookings");
  return (
    <AuthShell title="Welcome back" intro="Sign in to see your bookings, download vouchers and check out faster. You can always book without an account.">
      <LoginForm next={sp.next} notice={sp.reset ? "Your password has been changed. Please sign in." : undefined} />
    </AuthShell>
  );
}
