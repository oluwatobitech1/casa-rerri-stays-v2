import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/server/auth/session";
import { rateLimit } from "@/server/rate-limit";
import { aiEnabled, askAssistant, faqAnswer } from "@/server/assistant";

export const dynamic = "force-dynamic";

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1200) }))
    .min(1)
    .max(12),
  page: z.string().max(200).regex(/^\/[^\s]*$/).default("/"),
});

const FALLBACK =
  "I couldn’t find an answer to that in our help pages. You can [send us a message](/contact), check [Help and FAQs](/help), or chat with our team on WhatsApp from this window.";

/** Help chat. AI answers when ANTHROPIC_API_KEY is set; otherwise instant answers from the Help page. */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid message." }, { status: 400 });
  const { messages, page } = parsed.data;
  if (messages[messages.length - 1]!.role !== "user") return NextResponse.json({ error: "Invalid message." }, { status: 400 });
  if (!(await rateLimit(`chat:${await clientIp()}`, 40, 3600)))
    return NextResponse.json({ reply: "You’ve sent a lot of messages in a short time. Please try again a little later, or contact us directly.", mode: "limit" }, { status: 429 });

  const question = messages[messages.length - 1]!.content;
  if (aiEnabled()) {
    try {
      // the conversation must start with the guest
      const turns = messages.slice(messages.findIndex((m) => m.role === "user"));
      return NextResponse.json({ reply: await askAssistant(turns, page), mode: "ai" });
    } catch (e) {
      console.error("[chat]", (e as Error).message);
      const hit = faqAnswer(question);
      return NextResponse.json({ reply: hit ? hit.a : FALLBACK, mode: "faq", degraded: true });
    }
  }
  const hit = faqAnswer(question);
  return NextResponse.json({ reply: hit ? hit.a : FALLBACK, mode: "faq", matched: hit?.q ?? null });
}
