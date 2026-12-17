"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { buttonClasses, type ButtonVariant } from "@/components/ui/Button";

export type ActionState = { ok?: string; error?: string } | null;

function Submit({ label, variant, confirm, pending }: { label: string; variant: ButtonVariant; confirm?: string; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={buttonClasses(variant, "md")}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? "Working…" : label}
    </button>
  );
}

/** A server-action form with inline success/error feedback. */
export function ActionForm({
  action,
  children,
  submit,
  variant = "primary",
  confirm,
  className,
  inline,
}: {
  action: (prev: ActionState, f: FormData) => Promise<ActionState>;
  children?: ReactNode;
  submit: string;
  variant?: ButtonVariant;
  confirm?: string;
  className?: string;
  inline?: boolean;
}) {
  const [state, act, pending] = useActionState<ActionState, FormData>(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  // Submitting through onSubmit (not the form `action` prop) stops React from clearing
  // the fields when the server rejects them; the form is reset only after a save.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(e.currentTarget, submitter instanceof HTMLButtonElement ? submitter : undefined);
    startTransition(() => act(data));
  };
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} onSubmit={onSubmit} className={cn(inline ? "flex flex-wrap items-end gap-3" : "flex flex-col gap-4", className)}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Submit label={submit} variant={variant} confirm={confirm} pending={pending} />
        {state?.ok && <span role="status" className="text-[0.875rem] font-semibold text-success">{state.ok}</span>}
        {state?.error && <span role="alert" className="text-[0.875rem] font-semibold text-danger">{state.error}</span>}
      </div>
    </form>
  );
}
