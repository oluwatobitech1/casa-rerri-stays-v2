import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "@/lib/cn";
import { DOCS } from "./content";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return Object.keys(DOCS).map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  const d = DOCS[doc];
  return d ? { title: d.title, description: d.description, alternates: { canonical: `/legal/${doc}` } } : { title: "Policy" };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const d = DOCS[doc];
  if (!d) notFound();
  const approved = process.env.LEGAL_TEXT_APPROVED === "true";
  return (
    <div className="container-page grid gap-10 py-14 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16">
      <nav aria-label="Policies" className="flex gap-2 overflow-x-auto lg:sticky lg:top-[144px] lg:flex-col lg:self-start">
        {Object.entries(DOCS).map(([k, v]) => (
          <Link key={k} href={`/legal/${k}`} aria-current={k === doc ? "page" : undefined} className={cn("shrink-0 rounded-[var(--radius-sm)] px-3 py-2.5 text-[0.9375rem]", k === doc ? "bg-espresso text-ivory" : "text-ink-soft hover:bg-linen")}>
            {v.title}
          </Link>
        ))}
      </nav>
      <article className="max-w-[70ch]">
        <h1 className="type-h1">{d.title}</h1>
        <p className="mt-3 text-[0.875rem] text-muted">Last updated 16 December 2026</p>
        {!approved && <p className="mt-4 rounded-[var(--radius-sm)] bg-warning-soft px-4 py-3 text-[0.875rem] text-warning">This policy is awaiting final review by Casa Rerri’s legal adviser.</p>}
        {d.sections.map((s) => (
          <section key={s.heading} className="mt-10">
            <h2 className="type-h3">{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p} className="mt-3 text-[1.0625rem] leading-relaxed text-ink-soft">
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
