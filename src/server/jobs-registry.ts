import "server-only";
import { registerJob } from "./jobs";
import { autoRefund, bookWithSupplier, pollSupplier, processRefund } from "./bookings/service";

let done = false;
/** Register job handlers once per process. */
export function registerJobHandlers() {
  if (done) return;
  done = true;
  registerJob("supplier_book", (p) => bookWithSupplier(String(p.bookingId)));
  registerJob("supplier_poll", (p) => pollSupplier(String(p.bookingId)));
  registerJob("auto_refund", (p) => autoRefund(String(p.bookingId)));
  registerJob("refund_status", (p) => processRefund(String(p.refundId)));
}
