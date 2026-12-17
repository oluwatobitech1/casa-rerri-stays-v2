"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { NATIONALITIES } from "@/lib/nationalities";
import { Button } from "@/components/ui/Button";
import { Checkbox, SelectField, TextField } from "@/components/ui/Field";
import { ErrorMessage, Notification } from "@/components/ui/States";
import { forgotAction, loginAction, registerAction, resetAction, type FormState } from "./actions";

function Submit({ children, pendingText }: { children: string; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" fullWidth disabled={pending} aria-busy={pending}>
      {pending ? pendingText : children}
    </Button>
  );
}

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [s, a] = useActionState<FormState, FormData>(loginAction, null);
  return (
    <form action={a} className="flex flex-col gap-5">
      {notice && <Notification tone="success">{notice}</Notification>}
      {s?.error && <ErrorMessage title="Couldn’t sign in">{s.error}</ErrorMessage>}
      <input type="hidden" name="next" value={next ?? ""} />
      <TextField id="email" name="email" type="email" label="Email address" autoComplete="email" defaultValue={s?.values?.email} required />
      <TextField id="password" name="password" type="password" label="Password" autoComplete="current-password" required />
      <Link href="/forgot-password" className="-mt-2 w-fit text-[0.875rem] font-semibold text-bronze-deep hover:underline">
        Forgot your password?
      </Link>
      <Submit pendingText="Signing in…">Sign in</Submit>
      <p className="text-center text-[0.9375rem] text-ink-soft">
        New to Casa Rerri Stays?{" "}
        <Link href="/register" className="font-semibold text-ink underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [s, a] = useActionState<FormState, FormData>(registerAction, null);
  const v = s?.values ?? {};
  return (
    <form action={a} className="flex flex-col gap-5">
      {s?.error && <ErrorMessage title="Couldn’t create your account">{s.error}</ErrorMessage>}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField id="firstName" name="firstName" label="First name" autoComplete="given-name" defaultValue={v.firstName} required maxLength={80} />
        <TextField id="lastName" name="lastName" label="Last name" autoComplete="family-name" defaultValue={v.lastName} required maxLength={80} />
      </div>
      <TextField id="email" name="email" type="email" label="Email address" autoComplete="email" defaultValue={v.email} required />
      <TextField id="phone" name="phone" type="tel" label="Phone number" autoComplete="tel" optional defaultValue={v.phone} />
      <SelectField id="nationality" name="nationality" label="Nationality" optional defaultValue={v.nationality ?? ""}>
        <option value="">Select nationality</option>
        {NATIONALITIES.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </SelectField>
      <TextField id="password" name="password" type="password" label="Password" autoComplete="new-password" hint="At least 10 characters, with letters and numbers." required />
      <TextField id="confirm" name="confirm" type="password" label="Confirm password" autoComplete="new-password" required />
      <Checkbox
        name="consent"
        label={
          <>
            I agree to the{" "}
            <Link href="/legal/privacy" target="_blank" className="font-semibold text-ink underline underline-offset-2">
              privacy policy
            </Link>{" "}
            and{" "}
            <Link href="/legal/terms" target="_blank" className="font-semibold text-ink underline underline-offset-2">
              terms
            </Link>
            .
          </>
        }
      />
      <Submit pendingText="Creating account…">Create account</Submit>
      <p className="text-center text-[0.9375rem] text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [s, a] = useActionState<FormState, FormData>(forgotAction, null);
  if (s?.ok) return <Notification tone="success" title="Check your email">{s.ok}</Notification>;
  return (
    <form action={a} className="flex flex-col gap-5">
      {s?.error && <ErrorMessage title="Check your email">{s.error}</ErrorMessage>}
      <TextField id="email" name="email" type="email" label="Email address" autoComplete="email" defaultValue={s?.values?.email} required />
      <Submit pendingText="Sending…">Send reset link</Submit>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [s, a] = useActionState<FormState, FormData>(resetAction, null);
  return (
    <form action={a} className="flex flex-col gap-5">
      {s?.error && <ErrorMessage title="Couldn’t reset password">{s.error}</ErrorMessage>}
      <input type="hidden" name="token" value={token} />
      <TextField id="password" name="password" type="password" label="New password" autoComplete="new-password" hint="At least 10 characters, with letters and numbers." required />
      <TextField id="confirm" name="confirm" type="password" label="Confirm new password" autoComplete="new-password" required />
      <Submit pendingText="Saving…">Set new password</Submit>
    </form>
  );
}
