import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "accent" | "ghost" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-[0.005em] rounded-[var(--radius-sm)] " +
  "transition-[background-color,border-color,color,box-shadow] duration-200 ease-[var(--ease-out-soft)] " +
  "focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] disabled:opacity-45 disabled:pointer-events-none select-none";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-espresso text-ivory hover:bg-espresso-deep border border-espresso",
  accent: "bg-bronze text-white hover:bg-bronze-deep border border-bronze hover:border-bronze-deep",
  secondary: "bg-surface text-ink border border-line-strong hover:border-ink",
  ghost: "bg-transparent text-ink hover:bg-linen border border-transparent",
  inverse: "bg-ivory text-ink hover:bg-white border border-ivory",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[0.8125rem]",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-13 px-7 text-base",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) {
  return cn(base, variants[variant], sizes[size], extra);
}

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({ variant, size, icon, fullWidth, className, children, type = "button", ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClasses(variant, size, cn(fullWidth && "w-full", className))} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, fullWidth, className, children, ...rest }: Common & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClasses(variant, size, cn(fullWidth && "w-full", className))} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
