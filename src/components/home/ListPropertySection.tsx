import Link from "next/link";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { SmartImage } from "@/components/media/SmartImage";
import { Reveal } from "@/components/ui/Reveal";

const BENEFITS = ["Reach guests searching for stays across Nigeria", "Secure online payments through trusted gateways", "A dedicated partner team in Abuja"];

/** Mirrors the real partner application at /partners: apply → review → set-up → live. */
const STEPS = [
  { label: "Step 1 · Business & contact details", side: "2 min" },
  { label: "Step 2 · Property & payout details", side: "5 min" },
  { label: "Review by our Abuja team", icon: ShieldCheck },
  { label: "We set up your rooms and rates, then you go live", icon: Sparkles },
] as const;

export function ListPropertySection() {
  return (
    <section className="bg-ivory py-14 sm:py-20" aria-labelledby="partner-title">
      <div className="container-page">
        <Reveal className="relative isolate overflow-hidden rounded-[28px] bg-navy text-white">
          <SmartImage
            src="https://images.unsplash.com/photo-1551882547-ff40c63fe5fa"
            alt=""
            sizes="(min-width: 1280px) 1200px, 100vw"
            className="-z-20 object-cover text-transparent"
          />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(6_19_56/0.95)_0%,rgb(6_19_56/0.85)_45%,rgb(6_19_56/0.55)_100%)] max-lg:bg-[rgb(6_19_56/0.88)]" aria-hidden />

          <div className="grid items-center gap-10 px-6 py-12 sm:px-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:px-[72px] lg:py-20">
            <div>
              <p className="flex items-center gap-3 text-[0.75rem] font-bold uppercase tracking-[0.2em] text-gold">
                <span className="h-px w-10 bg-gold" aria-hidden /> List your property
              </p>
              <h2 id="partner-title" className="mt-4 font-[family-name:var(--font-display)] text-[2.5rem] font-medium leading-[1.08] text-white sm:text-[3.25rem]">
                Your property deserves <em className="text-gold italic">more visibility.</em>
              </h2>
              <p className="mt-5 max-w-[30rem] text-[1.0625rem] leading-relaxed text-white/80">Partner with Casa Rerri and make your accommodation available to more travellers.</p>
              <ul className="mt-6 grid gap-3">
                {BENEFITS.map((b) => (
                  <li key={b} className="flex items-center gap-3 text-[1rem] text-white/90">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-gold text-navy">
                      <Check size={14} strokeWidth={3} aria-hidden />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
              <Link
                href="/partners"
                className="mt-8 inline-flex h-14 items-center gap-2.5 rounded-full bg-gradient-to-r from-gold-light to-gold px-7 text-[1rem] font-bold text-navy shadow-[0_10px_30px_-10px_rgb(217_173_85/0.7)] transition hover:brightness-105 focus-visible:shadow-[var(--shadow-focus)] focus-visible:outline-none"
              >
                List your property <ArrowRight size={18} aria-hidden />
              </Link>
            </div>

            <div className="rounded-[22px] border border-white/20 bg-white/[0.08] p-6 backdrop-blur-md sm:p-7">
              <p className="flex items-center gap-3 text-[0.75rem] font-bold uppercase tracking-[0.2em] text-gold">
                <span className="h-px w-8 bg-gold" aria-hidden /> How partnering works
              </p>
              <ol className="mt-3">
                {STEPS.map((s) => (
                  <li key={s.label} className="flex items-center justify-between gap-4 border-b border-white/12 py-3.5 text-[0.9375rem] text-white/90 last:border-b-0">
                    <span>{s.label}</span>
                    {"side" in s ? (
                      <span className="shrink-0 font-bold text-gold">{s.side}</span>
                    ) : (
                      <s.icon size={18} className="shrink-0 text-gold" aria-hidden />
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
