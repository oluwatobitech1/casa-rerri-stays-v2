"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2, Mail } from "lucide-react";
import { subscribe, type NewsletterState } from "@/app/actions/newsletter";
import { Button } from "@/components/ui/Button";

export function NewsletterForm() {
  const [state, act, pending] = useActionState<NewsletterState, FormData>(subscribe, null);
  if (state?.ok)
    return (
      <p role="status" className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-white/10 px-4 py-3 text-[0.9375rem] font-semibold text-white">
        <CheckCircle2 size={18} className="text-gold" aria-hidden /> Thanks — you’re on the list.
      </p>
    );
  return (
    <form action={act} noValidate className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          Email address
        </label>
        <div className="relative flex-1">
          <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="newsletter-email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state?.email}
            placeholder="Your email address"
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={state?.error ? "newsletter-error" : undefined}
            className="h-12 w-full rounded-[var(--radius-sm)] border border-transparent bg-white pl-11 pr-4 text-[0.9375rem] text-ink placeholder:text-muted focus:border-gold focus:outline-none focus:shadow-[0_0_0_3px_rgb(217_173_85/0.35)]"
          />
        </div>
        <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <Button type="submit" variant="accent" size="lg" className="h-12" disabled={pending}>
          {pending ? "Subscribing…" : "Subscribe"}
        </Button>
      </div>
      <label className="flex items-start gap-2.5 text-[0.8125rem] leading-snug text-white/75">
        <input type="checkbox" name="newsletterConsent" className="mt-0.5 size-4 shrink-0 accent-[var(--color-gold)]" />
        <span>
          I agree to receive occasional emails about offers and new stays. I can unsubscribe at any time. See our{" "}
          <Link href="/legal/privacy" className="font-semibold text-white underline underline-offset-2">
            privacy policy
          </Link>
          .
        </span>
      </label>
      {state?.error && (
        <p id="newsletter-error" role="alert" className="text-[0.875rem] font-semibold text-gold-light">
          {state.error}
        </p>
      )}
    </form>
  );
}
