import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const controlClasses =
  "w-full h-12 rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3.5 text-base text-ink " +
  "placeholder:text-muted transition-[border-color,box-shadow] duration-150 " +
  "hover:border-muted focus:outline-none focus:border-bronze focus:shadow-[var(--shadow-focus)] " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:shadow-[0_0_0_3px_rgb(162_58_43/0.2)]";

interface FieldShellProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}

/** Label + control + hint/error. Every form field in the product uses this. */
export function FieldShell({ label, htmlFor, hint, error, optional, children, className }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="type-label">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-[0.8125rem] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-[0.8125rem] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string; optional?: boolean; leading?: ReactNode };

export const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField(
  { label, hint, error, optional, leading, id, className, ...rest },
  ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell label={label} htmlFor={fieldId} hint={hint} error={error} optional={optional} className={className}>
      <div className="relative">
        {leading && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{leading}</span>}
        <input
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
          className={cn(controlClasses, leading ? "pl-10" : undefined)}
          {...rest}
        />
      </div>
    </FieldShell>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; error?: string; optional?: boolean };

export function SelectField({ label, hint, error, optional, id, className, children, ...rest }: SelectProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell label={label} htmlFor={fieldId} hint={hint} error={error} optional={optional} className={className}>
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        className={cn(
          controlClasses,
          "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22><path d=%22M1 1l5 5 5-5%22 fill=%22none%22 stroke=%22%237a7066%22 stroke-width=%221.6%22/></svg>')] bg-[length:12px_8px] bg-[position:right_14px_center] bg-no-repeat pr-10",
        )}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string; optional?: boolean };

export function TextareaField({ label, hint, error, optional, id, className, ...rest }: TextareaProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldShell label={label} htmlFor={fieldId} hint={hint} error={error} optional={optional} className={className}>
      <textarea id={fieldId} aria-invalid={error ? true : undefined} className={cn(controlClasses, "h-auto min-h-28 py-3 leading-relaxed")} {...rest} />
    </FieldShell>
  );
}

export function Checkbox({ label, detail, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; detail?: ReactNode }) {
  return (
    <label className={cn("flex min-h-9 cursor-pointer items-center gap-3 text-[0.9375rem] text-ink-soft", className)}>
      <input type="checkbox" className="peer size-[18px] shrink-0 cursor-pointer appearance-none rounded-[3px] border border-line-strong bg-surface transition checked:border-espresso checked:bg-espresso checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><path d=%22M3.5 8.5l3 3 6-7%22 fill=%22none%22 stroke=%22white%22 stroke-width=%222%22/></svg>')] focus-visible:shadow-[var(--shadow-focus)] focus-visible:outline-none" {...rest} />
      <span className="flex-1">{label}</span>
      {detail && <span className="text-[0.8125rem] text-muted">{detail}</span>}
    </label>
  );
}
