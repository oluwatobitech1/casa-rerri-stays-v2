import { SmartImage } from "@/components/media/SmartImage";
import { Reveal } from "@/components/ui/Reveal";

/** Each point describes something the site actually does today. */
const POINTS = [
  { title: "Carefully selected places", body: "Our team chooses the hotels and apartments we feature, and every listing shows its photos, facilities and policies before you book." },
  { title: "Honest, clear prices", body: "Room price, VAT and service charge shown before you pay. No surprises." },
  { title: "Safe, easy payment", body: "Pay with Paystack or Flutterwave. Card details never touch our servers." },
  { title: "Help when you need it", body: "Ask Rerri, our assistant, any time, or reach our team by phone, email or WhatsApp." },
];

const PHOTOS = {
  left: { src: "https://images.unsplash.com/photo-1621293954908-907159247fc8", alt: "Hotel lounge with warm lighting and plants" },
  right: { src: "https://images.unsplash.com/photo-1611892440504-42a792e24d32", alt: "Hotel bedroom with soft evening light" },
};

/** Circular "seal" with the brand name set around the edge and a gold star in the middle. */
function Seal() {
  return (
    <div className="absolute -bottom-4 -left-3 z-10 size-[118px] sm:-left-6 sm:size-[132px]" aria-hidden>
      <div className="absolute inset-0 rounded-full border border-gold/60 bg-navy/85 backdrop-blur-sm" />
      <svg viewBox="0 0 120 120" className="absolute inset-0 motion-safe:animate-[spin_28s_linear_infinite]">
        <defs>
          <path id="seal-circle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text className="fill-gold" style={{ fontSize: 10.5, fontWeight: 700 }}>
          <textPath href="#seal-circle" textLength="270" lengthAdjust="spacing">CASA RERRI STAYS · NIGERIA ·</textPath>
        </text>
      </svg>
      <svg viewBox="0 0 24 24" className="absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 fill-gold">
        <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
      </svg>
    </div>
  );
}

function Arch({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-t-full bg-navy-2 ${className ?? ""}`}>
      <SmartImage src={src} alt={alt} sizes="(min-width: 1024px) 22vw, 44vw" className="object-cover text-transparent" />
      {/* fine inset outline, as in the design */}
      <span className="pointer-events-none absolute inset-2.5 rounded-t-full border border-white/45" aria-hidden />
    </div>
  );
}

export function WhyBookSection() {
  return (
    <section className="relative isolate overflow-hidden border-b border-gold/25 bg-navy py-16 text-white sm:py-24" aria-labelledby="why-title">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_85%_10%,rgb(11_52_122/0.55),transparent_70%)]" aria-hidden />
      <div className="container-page grid items-center gap-14 lg:grid-cols-2 lg:gap-16">
        <Reveal className="relative order-2 mx-auto grid w-full max-w-[520px] grid-cols-2 items-end gap-4 pb-4 sm:gap-5 lg:order-1">
          <Arch {...PHOTOS.left} className="aspect-[3/4.4]" />
          <Arch {...PHOTOS.right} className="mb-8 aspect-[3/4] sm:mb-10" />
          <Seal />
        </Reveal>

        <div className="order-1 lg:order-2">
          <Reveal>
            <p className="flex items-center gap-3 text-[0.75rem] font-bold uppercase tracking-[0.2em] text-gold">
              <span className="h-px w-10 bg-gold" aria-hidden /> Why book with Casa Rerri?
            </p>
            <h2 id="why-title" className="mt-4 font-[family-name:var(--font-display)] text-[2.5rem] font-medium leading-[1.08] tracking-[-0.01em] text-white sm:text-[3.25rem]">
              We look after you <em className="text-gold italic">before you even arrive</em>
            </h2>
            <p className="mt-5 max-w-[34rem] text-[1.0625rem] leading-relaxed text-white/75">
              No more ringing around hotels. Search, compare and confirm your room in minutes, with a friendly Nigerian team behind every booking.
            </p>
          </Reveal>
          <ol className="mt-8 border-t border-white/15">
            {POINTS.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 70} className="grid grid-cols-[3.25rem_1fr] gap-x-4 border-b border-white/15 py-5 sm:grid-cols-[4rem_1fr]">
                <span className="font-[family-name:var(--font-display)] text-[1.5rem] italic leading-none text-gold" aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-[1.0625rem] font-bold text-white">{p.title}</h3>
                  <p className="mt-1 text-[0.9375rem] text-white/70">{p.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
