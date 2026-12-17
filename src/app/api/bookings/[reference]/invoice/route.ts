import { currentUser } from "@/server/auth/session";
import { canAccess } from "@/server/bookings/access";
import { getBookingByRef, successfulPaymentFull } from "@/server/bookings/service";
import { invoicePdf } from "@/server/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ reference: string }> }) {
  const b = await getBookingByRef((await params).reference);
  if (!b || !(await canAccess(b, await currentUser()))) return new Response("Not found", { status: 404 });
  const p = await successfulPaymentFull(b.id);
  if (!p || !b.invoiceNumber) return new Response("A receipt is available once payment is verified.", { status: 409 });
  const pdf = await invoicePdf(b, p);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Receipt-${b.invoiceNumber}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
