import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { Booking } from "./db/schema";

/**
 * Booking voucher and invoice PDFs (FR-4.6), generated on demand from the
 * stored booking so they always match what was paid.
 */
const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const F = {
  sans: path.join(FONT_DIR, "manrope-latin-400-normal.woff"),
  sansSemi: path.join(FONT_DIR, "manrope-latin-600-normal.woff"),
  sansBold: path.join(FONT_DIR, "manrope-latin-700-normal.woff"),
};
const C = { ink: "#18243b", soft: "#344054", muted: "#667085", line: "#e5e7eb", bronze: "#b8862f", dark: "#061338", gold: "#d9ad55", ivory: "#f6f7fa", green: "#127a4b" };
const LOGO_ON_DARK = path.join(process.cwd(), "assets", "brand", "logo-white.png");

function money(n: number, c: string) {
  return new Intl.NumberFormat(c === "NGN" ? "en-NG" : "en-US", { style: "currency", currency: c, minimumFractionDigits: c === "NGN" ? 0 : 2, maximumFractionDigits: c === "NGN" ? 0 : 2 }).format(n).replace("₦", "NGN ");
}
const longDate = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

function doc(title: string) {
  const d = new PDFDocument({ size: "A4", margin: 50, info: { Title: title, Author: "Casa Rerri Stays" } });
  d.registerFont("serif", F.sansBold);
  d.registerFont("sans", F.sans);
  d.registerFont("semi", F.sansSemi);
  d.registerFont("bold", F.sansBold);
  return d;
}

function header(d: PDFKit.PDFDocument, label: string, right: string[]) {
  d.rect(0, 0, d.page.width, 110).fill(C.dark);
  d.image(LOGO_ON_DARK, 50, 36, { width: 170 });
  d.fillColor(C.gold).font("semi").fontSize(10).text(label, 300, 40, { width: 245, align: "right" });
  d.fillColor(C.ivory).font("sans").fontSize(10);
  right.forEach((line, i) => d.text(line, 300, 58 + i * 14, { width: 245, align: "right" }));
  d.fillColor(C.ink);
  d.y = 140;
}

function section(d: PDFKit.PDFDocument, title: string) {
  d.moveDown(0.8);
  d.font("semi").fontSize(9).fillColor(C.bronze).text(title.toUpperCase(), 50, d.y, { characterSpacing: 1 });
  d.moveTo(50, d.y + 4).lineTo(545, d.y + 4).strokeColor(C.line).lineWidth(1).stroke();
  d.moveDown(0.8);
}

function rows(d: PDFKit.PDFDocument, items: [string, string][], col = 170) {
  for (const [k, v] of items) {
    const y = d.y;
    d.font("sans").fontSize(10).fillColor(C.muted).text(k, 50, y, { width: col - 10 });
    d.font("semi").fontSize(10).fillColor(C.ink).text(v || "—", 50 + col, y, { width: 495 - col });
    d.moveDown(0.45);
  }
}

function footer(d: PDFKit.PDFDocument, note: string) {
  d.font("sans").fontSize(8).fillColor(C.muted).text(note, 50, 770, { width: 495, align: "center" });
}

function toBuffer(d: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    d.on("data", (c: Buffer) => chunks.push(c));
    d.on("end", () => resolve(Buffer.concat(chunks)));
    d.on("error", reject);
    d.end();
  });
}

const BOARD: Record<string, string> = { "room-only": "Room only", breakfast: "Breakfast included", "half-board": "Half board", "full-board": "Full board", "all-inclusive": "All inclusive" };

export async function voucherPdf(b: Booking, payment: { gateway: string; reference: string } | null): Promise<Buffer> {
  const d = doc(`Voucher ${b.reference}`);
  header(d, "BOOKING VOUCHER", [b.reference, `Issued ${new Date().toISOString().slice(0, 10)}`]);
  const confirmed = b.status === "confirmed" || b.status === "completed";
  d.roundedRect(50, d.y, 495, 34, 4).fill(confirmed ? "#e3efe7" : "#f6ead2");
  d.fillColor(confirmed ? C.green : "#8a5a12").font("semi").fontSize(11).text(confirmed ? "Confirmed — present this voucher at check-in" : `Status: ${b.status.replace(/_/g, " ")}`, 64, d.y + 11);
  d.y += 46;
  d.fillColor(C.ink).font("serif").fontSize(22).text(b.propertySnapshot.name, 50, d.y);
  d.font("sans").fontSize(10).fillColor(C.soft).text(b.propertySnapshot.address);
  section(d, "Stay");
  rows(d, [
    ["Check-in", `${longDate(b.checkIn)}, from ${b.propertySnapshot.checkInFrom}`],
    ["Check-out", `${longDate(b.checkOut)}, until ${b.propertySnapshot.checkOutUntil}`],
    ["Nights", String(b.nights)],
    ["Room", `${b.rooms} × ${b.roomName}`],
    ["Beds", b.bed],
    ["Meal plan", BOARD[b.board] ?? b.board],
    ["Guests", `${b.adults} adult${b.adults === 1 ? "" : "s"}${b.children ? `, ${b.children} child${b.children === 1 ? "" : "ren"} (ages ${b.childAges.join(", ")})` : ""}`],
  ]);
  section(d, "Lead guest");
  rows(d, [
    ["Name", `${b.guestFirstName ?? ""} ${b.guestLastName ?? ""}`.trim()],
    ["Email", b.guestEmail ?? ""],
    ["Phone", b.guestPhone ?? ""],
    ...(b.additionalGuests.length ? ([["Other guests", b.additionalGuests.join(", ")]] as [string, string][]) : []),
    ...(b.specialRequests ? ([["Special requests", `${b.specialRequests} (not guaranteed)`]] as [string, string][]) : []),
  ]);
  section(d, "Confirmation");
  rows(d, [
    ["Casa Rerri reference", b.reference],
    ["Hotel confirmation", b.hotelConfirmation ?? "Pending"],
    ["Supplier reference", b.source === "casa-rerri" ? "Casa Rerri inventory" : (b.supplierRef ?? "Pending")],
    ["Payment", payment ? `Paid in full via ${payment.gateway === "paystack" ? "Paystack" : "Flutterwave"} (${payment.reference})` : "Not paid"],
  ]);
  section(d, "Cancellation policy");
  d.font("sans").fontSize(9.5).fillColor(C.soft);
  for (const r of b.cancellationPolicy) d.text(`•  ${r.text}`, 50, d.y, { width: 495 }).moveDown(0.3);
  if (b.isDemo) {
    d.moveDown(0.6).font("semi").fontSize(9).fillColor("#a23a2b").text("DEMONSTRATION BOOKING — test payment on demonstration inventory. Not valid for a real stay.", 50, d.y, { width: 495 });
  }
  footer(d, "Casa Rerri Stays · Present photo ID matching the lead guest name at check-in. Room types, bed types and special requests are subject to hotel availability.");
  return toBuffer(d);
}

export async function invoicePdf(b: Booking, payment: { gateway: string; reference: string; gatewayTransactionId: string | null; paidAt: Date | null } | null): Promise<Buffer> {
  const d = doc(`Invoice ${b.invoiceNumber ?? b.reference}`);
  header(d, "INVOICE / RECEIPT", [b.invoiceNumber ?? "—", `Booking ${b.reference}`, payment?.paidAt ? `Paid ${payment.paidAt.toISOString().slice(0, 10)}` : "Unpaid"]);
  section(d, "Billed to");
  rows(d, [
    ["Name", `${b.guestFirstName ?? ""} ${b.guestLastName ?? ""}`.trim()],
    ["Email", b.guestEmail ?? ""],
    ["Phone", b.guestPhone ?? ""],
  ]);
  section(d, "Accommodation");
  rows(d, [
    ["Property", b.propertySnapshot.name],
    ["Stay", `${longDate(b.checkIn)} – ${longDate(b.checkOut)} (${b.nights} night${b.nights === 1 ? "" : "s"})`],
    ["Room", `${b.rooms} × ${b.roomName}, ${BOARD[b.board] ?? b.board}`],
  ]);
  section(d, "Charges");
  const lines: [string, number][] = [
    [`Accommodation (${b.rooms} room${b.rooms === 1 ? "" : "s"} × ${b.nights} night${b.nights === 1 ? "" : "s"})`, b.roomTotal],
    ...(Number(b.discount) > 0 ? ([[`Member discount (${Number(b.discountPercent)}%)`, -Number(b.discount)]] as [string, number][]) : []),
    ["Taxes (VAT)", b.taxes],
    ["Service charge", b.serviceCharge],
  ];
  for (const [k, v] of lines) {
    const y = d.y;
    d.font("sans").fontSize(10.5).fillColor(C.soft).text(k, 50, y, { width: 330 });
    d.font("semi").fillColor(v < 0 ? C.green : C.ink).text(v < 0 ? `- ${money(-v, b.currency)}` : money(v, b.currency), 380, y, { width: 165, align: "right" });
    d.moveDown(0.6);
  }
  d.moveTo(50, d.y).lineTo(545, d.y).strokeColor(C.ink).lineWidth(1).stroke();
  d.moveDown(0.5);
  const y = d.y;
  d.font("bold").fontSize(13).fillColor(C.ink).text(payment ? "Total paid" : "Total due", 50, y);
  d.text(money(b.total, b.currency), 300, y, { width: 245, align: "right" });
  d.moveDown(0.4).font("sans").fontSize(9).fillColor(C.muted).text(`Currency: ${b.currency}${b.currency === "USD" ? ` (rate locked at checkout: NGN ${b.fxRate} per USD)` : ""}`, 50);
  section(d, "Payment");
  rows(d, [
    ["Gateway", payment ? (payment.gateway === "paystack" ? "Paystack" : "Flutterwave") : "—"],
    ["Transaction reference", payment?.reference ?? "—"],
    ["Gateway transaction ID", payment?.gatewayTransactionId ?? "—"],
  ]);
  if (b.isDemo) d.moveDown(0.6).font("semi").fontSize(9).fillColor("#a23a2b").text("DEMONSTRATION BOOKING — test-mode payment. Not a tax invoice.", 50, d.y, { width: 495 });
  footer(d, "Casa Rerri Stays · This receipt confirms payment for the accommodation above. Card details are processed by the payment gateway and never stored by Casa Rerri.");
  return toBuffer(d);
}
