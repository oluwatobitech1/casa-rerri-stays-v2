import { Logo } from "@/components/layout/Logo";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="container-page flex h-[72px] items-center">
          <Logo />
        </div>
      </header>
      <div className="container-page flex flex-1 flex-col items-start justify-center gap-5 py-24">
        <p className="type-eyebrow">Page not found</p>
        <h1 className="type-h1">We couldn’t find that page.</h1>
        <p className="max-w-lg text-ink-soft">The link may be out of date, or the stay may no longer be listed.</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/search">Explore hotels</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
