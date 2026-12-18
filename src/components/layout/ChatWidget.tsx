"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle, MessagesSquare, Send, Sparkles, X } from "lucide-react";
import { CONSENT_EVENT, preferencesAllowed, readConsent } from "@/lib/consent";
import { cn } from "@/lib/cn";

type Msg = { role: "user" | "assistant"; content: string };
const STORE = "crs_chat";
const REF = /CRS-\d{6}-[A-Z0-9]{5}/;

/** Renders assistant text: line breaks and [text](/internal-path) links only — nothing else is interpreted. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line.split(/(\[[^\]]{1,80}\]\([^)\s]{1,200}\))/g).map((part, j) => {
            const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
            if (m && /^\/(?!\/)/.test(m[2]!)) {
              return (
                <Link key={j} href={m[2]!} className="font-semibold text-deep-blue underline underline-offset-2">
                  {m[1]}
                </Link>
              );
            }
            return <Fragment key={j}>{m ? m[1] : part.replace(/\*\*/g, "")}</Fragment>;
          })}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Help chat + WhatsApp hand-off in one floating button. AI answers when the server has an
 * Anthropic key; otherwise instant answers from the Help page. WhatsApp is click-to-chat
 * (opens WhatsApp with a pre-filled message, including the booking reference on booking pages).
 */
export function ChatWidget({ ai, whatsappNumber, suggestions }: { ai: boolean; whatsappNumber: string; suggestions: string[] }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"rerri" | "whatsapp">("rerri");
  const [waMsg, setWaMsg] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Wait for the cookie choice so the button never sits under the cookie bar; restore saved chat if allowed.
  useEffect(() => {
    const init = () => {
      if (!readConsent()) return;
      setReady(true);
      if (preferencesAllowed()) {
        try {
          const saved = JSON.parse(localStorage.getItem(STORE) ?? "[]") as Msg[];
          if (Array.isArray(saved)) setMsgs(saved.slice(-20));
        } catch {
          /* ignore */
        }
      }
    };
    init();
    window.addEventListener(CONSENT_EVENT, init);
    return () => window.removeEventListener(CONSENT_EVENT, init);
  }, []);

  useEffect(() => {
    if (!preferencesAllowed()) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(msgs.slice(-20)));
    } catch {
      /* ignore */
    }
  }, [msgs]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, pending, open]);

  useEffect(() => {
    if (!open) return;
    if (mode === "rerri") inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, mode]);

  const digits = whatsappNumber.replace(/\D/g, "");
  const ref = pathname.match(REF)?.[0];
  const waText = ref ? `Hello Casa Rerri Stays, I need help with booking ${ref}.` : "Hello Casa Rerri Stays, I have a question about a stay.";
  const waReady = digits.length >= 8;
  // The WhatsApp message starts from a ready-made line (with the booking reference on booking pages) and stays editable.
  useEffect(() => setWaMsg(waText), [waText]);
  const waHref = waReady ? `https://wa.me/${digits}?text=${encodeURIComponent((waMsg.trim() || waText).slice(0, 1000))}` : null;

  const send = async (text: string) => {
    const content = text.trim().slice(0, 1200);
    if (!content || pending) return;
    const next = [...msgs, { role: "user" as const, content }];
    setMsgs(next);
    setInput("");
    setPending(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next.slice(-12), page: pathname }) });
      const data = (await res.json()) as { reply?: string; error?: string };
      setMsgs([...next, { role: "assistant", content: data.reply ?? data.error ?? "Sorry, something went wrong. Please try again." }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "I couldn’t connect just now. Please try again, or [contact us](/contact)." }]);
    } finally {
      setPending(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  if (!ready || pathname.startsWith("/admin")) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open help chat"
          className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 md:bottom-5 md:right-5 items-center gap-2 rounded-full bg-navy px-5 text-[0.9375rem] font-semibold text-white shadow-[var(--shadow-raised)] transition hover:bg-navy-2 focus-visible:shadow-[var(--shadow-focus)] focus-visible:outline-none max-sm:size-14 max-sm:justify-center max-sm:px-0"
        >
          <MessagesSquare size={22} className="text-gold" aria-hidden />
          <span className="max-sm:sr-only">Chat with us</span>
        </button>
      )}
      {open && (
        <section
          role="dialog"
          aria-label="Talk to Rerri"
          className="fixed inset-x-0 bottom-0 z-[58] flex h-[min(85dvh,620px)] flex-col overflow-hidden rounded-t-[var(--radius-lg)] border border-line bg-surface shadow-[var(--shadow-raised)] motion-safe:animate-[rise-in_220ms_var(--ease-out-soft)] sm:bottom-5 sm:left-auto sm:right-5 sm:w-[390px] sm:rounded-[var(--radius-lg)]"
        >
          <header className="bg-navy px-4 pb-3 pt-3.5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[1rem] font-bold text-white">Talk to Rerri</h2>
                <p className="text-[0.75rem] text-white/70">
                  {mode === "whatsapp"
                    ? "Message a member of our team on WhatsApp"
                    : ai
                      ? "AI assistant · may make mistakes — check important details"
                      : "Instant answers from our help pages"}
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/10">
                <X size={20} aria-hidden />
              </button>
            </div>
            <div role="tablist" aria-label="Chat with" className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-white/10 p-1">
              {(
                [
                  { id: "rerri", label: "Rerri", icon: <Sparkles size={15} aria-hidden /> },
                  { id: "whatsapp", label: "WhatsApp", icon: <MessageCircle size={15} aria-hidden /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`chat-tab-${t.id}`}
                  aria-selected={mode === t.id}
                  aria-controls={`chat-panel-${t.id}`}
                  onClick={() => setMode(t.id)}
                  className={cn(
                    "inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-[0.8125rem] font-semibold transition",
                    mode === t.id ? (t.id === "whatsapp" ? "bg-[#25d366] text-[#073b22]" : "bg-gold text-navy") : "text-white/80 hover:text-white",
                  )}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </header>

          {mode === "whatsapp" ? (
            <div id="chat-panel-whatsapp" role="tabpanel" aria-labelledby="chat-tab-whatsapp" className="flex flex-1 flex-col overflow-y-auto bg-ivory px-5 py-6">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#25d366] text-white">
                <MessageCircle size={28} aria-hidden />
              </span>
              <h3 className="mt-3 text-center text-[1.0625rem] font-bold text-ink">Chat with our team on WhatsApp</h3>
              {waHref ? (
                <>
                  <p className="mt-1 text-center text-[0.875rem] text-muted">
                    We’ll open WhatsApp with your message ready to send{ref ? `, including booking ${ref}` : ""}.
                  </p>
                  <label htmlFor="wa-message" className="mt-5 text-[0.8125rem] font-semibold text-ink">
                    Your message
                  </label>
                  <textarea
                    id="wa-message"
                    rows={3}
                    maxLength={1000}
                    value={waMsg}
                    onChange={(e) => setWaMsg(e.target.value)}
                    className="mt-1.5 resize-none rounded-[var(--radius-sm)] border border-line-strong bg-surface px-3 py-2.5 text-[0.9375rem] text-ink focus:border-deep-blue focus:outline-none focus:shadow-[var(--shadow-focus)]"
                  />
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={ref ? `Chat with a person on WhatsApp about booking ${ref}` : "Chat with a person on WhatsApp"}
                    className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[#25d366] text-[0.9375rem] font-bold text-[#073b22] transition hover:bg-[#20bd5a]"
                  >
                    <MessageCircle size={18} aria-hidden /> Open WhatsApp
                  </a>
                </>
              ) : (
                <p className="mt-2 text-center text-[0.875rem] text-muted">
                  WhatsApp chat isn’t available right now. You can{" "}
                  <Link href="/contact" className="font-semibold text-deep-blue underline underline-offset-2">
                    send us a message
                  </Link>{" "}
                  or ask Rerri.
                </p>
              )}
              <button type="button" onClick={() => setMode("rerri")} className="mt-auto pt-6 text-center text-[0.8125rem] font-semibold text-deep-blue hover:underline">
                Back to Rerri
              </button>
            </div>
          ) : (
            <>
          <div ref={listRef} id="chat-panel-rerri" role="tabpanel" aria-labelledby="chat-tab-rerri" className="flex-1 space-y-3 overflow-y-auto bg-ivory px-4 py-4" aria-live="polite">
            <div className="max-w-[88%] rounded-[14px] rounded-tl-[4px] bg-surface px-3.5 py-2.5 text-[0.9375rem] text-ink shadow-[var(--shadow-card)]">
              Hi! I can help with booking, payment, cancellations and our stays.{ref ? ` I can see you’re on booking ${ref}.` : ""} What would you like to know?
            </div>
            {msgs.length === 0 && (
              <div className="flex flex-wrap gap-2" aria-label="Suggested questions">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => void send(s)} className="rounded-full border border-line-strong bg-surface px-3 py-1.5 text-left text-[0.8125rem] font-medium text-ink hover:border-navy">
                    {s}
                  </button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[88%] whitespace-pre-wrap break-words px-3.5 py-2.5 text-[0.9375rem] leading-relaxed",
                  m.role === "user" ? "ml-auto rounded-[14px] rounded-tr-[4px] bg-navy text-white" : "rounded-[14px] rounded-tl-[4px] bg-surface text-ink shadow-[var(--shadow-card)]",
                )}
              >
                {m.role === "assistant" ? <RichText text={m.content} /> : m.content}
              </div>
            ))}
            {pending && (
              <div className="w-fit rounded-[14px] rounded-tl-[4px] bg-surface px-4 py-3 shadow-[var(--shadow-card)]" role="status" aria-label="Assistant is typing">
                <span className="flex gap-1">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="size-1.5 animate-pulse rounded-full bg-muted" style={{ animationDelay: `${d * 150}ms` }} />
                  ))}
                </span>
              </div>
            )}
          </div>

          <form onSubmit={submit} className="flex items-end gap-2 border-t border-line bg-surface p-3">
            <label htmlFor="chat-input" className="sr-only">
              Your question
            </label>
            <textarea
              ref={inputRef}
              id="chat-input"
              rows={1}
              value={input}
              maxLength={1200}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              placeholder="Ask a question…"
              className="max-h-28 min-h-11 flex-1 resize-none rounded-[var(--radius-sm)] border border-line-strong px-3 py-2.5 text-[0.9375rem] text-ink placeholder:text-muted focus:border-deep-blue focus:outline-none focus:shadow-[var(--shadow-focus)]"
            />
            <button type="submit" disabled={pending || !input.trim()} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-gold text-navy transition hover:bg-gold-light disabled:opacity-40">
              <Send size={18} aria-hidden />
            </button>
          </form>
          <p className="bg-surface px-3 pb-2 text-center text-[0.6875rem] text-muted">Don’t share card details or passwords in chat.</p>
            </>
          )}
        </section>
      )}
    </>
  );
}
