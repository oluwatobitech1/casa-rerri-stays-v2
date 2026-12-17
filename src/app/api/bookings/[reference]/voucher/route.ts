import { currentUser } from "@/server/auth/session";
import { canAccess } from "@/server/bookings/access";
import { getBookingByRef, successfulPayment } from "@/server/bookings/service";
import { voucherPdf } from "@/server/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ reference: string }> }) {
  const b = await getBookingByRef((await params).reference);
  if (!b || !(await canAccess(b, await currentUser()))) return new Response("Not found", { status: 404 });
  if (!["confirmed", "completed", "paid", "cancellation_requested"].includes(b.status)) return new Response("Voucher is available once the booking is paid.", { status: 409 });
  const pdf = await voucherPdf(b, await successfulPayment(b.id));
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Voucher-${b.reference}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
