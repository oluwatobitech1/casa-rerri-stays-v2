"""
LOCAL TEST DOUBLE for the Paystack and Flutterwave APIs — used only by the
end-to-end tests. It implements the endpoints the app calls (initialise,
verify, refund, list transactions), a fake "hosted checkout" page, and sends
correctly signed webhooks. It proves our integration logic; it does NOT prove
the live gateways accept our requests (that needs real test-mode keys).
"""
import hashlib, hmac, json, threading, time, urllib.request, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

APP = "http://localhost:3000"
PAYSTACK_KEY = "sk_test_stub_key"
FW_HASH = "stub-secret-hash"
TX = {}   # reference -> dict
NEXT_ID = [1000]
LOG = []

def next_id():
    NEXT_ID[0] += 1
    return NEXT_ID[0]

def send_webhook(gw, payload, bad_signature=False):
    body = json.dumps(payload).encode()
    headers = {"Content-Type": "application/json"}
    if gw == "paystack":
        sig = hmac.new(PAYSTACK_KEY.encode(), body, hashlib.sha512).hexdigest()
        headers["x-paystack-signature"] = "0" * 128 if bad_signature else sig
    else:
        headers["verif-hash"] = "wrong" if bad_signature else FW_HASH
    req = urllib.request.Request(f"{APP}/api/webhooks/{gw}", data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

def charge_payload(gw, t):
    if gw == "paystack":
        return {"event": "charge.success", "data": {"id": t["id"], "reference": t["ref"], "status": "success", "amount": t["amount_minor"], "currency": t["currency"]}}
    return {"event": "charge.completed", "data": {"id": t["id"], "tx_ref": t["ref"], "status": "successful", "amount": t["amount"], "currency": t["currency"]}}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def j(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")
    def authed(self, gw):
        a = self.headers.get("Authorization", "")
        return a == f"Bearer {PAYSTACK_KEY}" if gw == "paystack" else a.startswith("Bearer FLWSECK_TEST")

    def do_POST(self):
        u = urllib.parse.urlparse(self.path); p = u.path
        if p == "/paystack/transaction/initialize":
            if not self.authed("paystack"): return self.j(401, {"status": False, "message": "Invalid key"})
            b = self.body(); LOG.append(("ps.init", b))
            TX[b["reference"]] = {"gw": "paystack", "ref": b["reference"], "amount_minor": b["amount"], "amount": b["amount"] / 100, "currency": b["currency"], "callback": b["callback_url"], "status": "pending", "id": next_id()}
            return self.j(200, {"status": True, "data": {"authorization_url": f"http://localhost:4010/checkout/paystack/{b['reference']}", "reference": b["reference"]}})
        if p == "/paystack/refund":
            b = self.body(); t = TX.get(b["transaction"]); rid = next_id()
            if not t or t["status"] != "success": return self.j(400, {"status": False, "message": "Transaction not refundable"})
            LOG.append(("ps.refund", b))
            def later():
                time.sleep(0.8)
                send_webhook("paystack", {"event": "refund.processed", "data": {"id": rid, "transaction_reference": t["ref"], "amount": b["amount"]}})
            threading.Thread(target=later, daemon=True).start()
            return self.j(200, {"status": True, "data": {"id": rid, "status": "pending"}})
        if p == "/flutterwave/v3/payments":
            if not self.authed("fw"): return self.j(401, {"status": "error", "message": "Invalid key"})
            b = self.body(); LOG.append(("fw.init", b))
            TX[b["tx_ref"]] = {"gw": "flutterwave", "ref": b["tx_ref"], "amount": b["amount"], "amount_minor": round(b["amount"] * 100), "currency": b["currency"], "callback": b["redirect_url"], "status": "pending", "id": next_id()}
            return self.j(200, {"status": "success", "data": {"link": f"http://localhost:4010/checkout/flutterwave/{b['tx_ref']}"}})
        if p.startswith("/flutterwave/v3/transactions/") and p.endswith("/refund"):
            tid = int(p.split("/")[4]); t = next((x for x in TX.values() if x["id"] == tid), None)
            if not t: return self.j(404, {"status": "error", "message": "not found"})
            LOG.append(("fw.refund", self.body()))
            return self.j(200, {"status": "success", "data": {"id": next_id(), "status": "completed"}})
        self.j(404, {"message": "no route"})

    def do_GET(self):
        u = urllib.parse.urlparse(self.path); p = u.path; q = dict(urllib.parse.parse_qsl(u.query))
        if p.startswith("/paystack/transaction/verify/"):
            ref = urllib.parse.unquote(p.rsplit("/", 1)[1]); t = TX.get(ref)
            if not t: return self.j(400, {"status": False, "message": "Transaction reference not found"})
            paid_minor = t.get("paid_minor", t["amount_minor"])
            return self.j(200, {"status": True, "data": {"id": t["id"], "status": {"success": "success", "failed": "failed", "pending": "ongoing"}[t["status"]], "reference": ref, "amount": paid_minor, "currency": t.get("paid_currency", t["currency"]), "fees": round(paid_minor * 0.015), "paid_at": "2026-12-16T12:00:00Z"}})
        if p == "/paystack/transaction":
            data = [{"id": t["id"], "reference": t["ref"], "amount": t.get("paid_minor", t["amount_minor"]), "currency": t["currency"], "fees": round(t["amount_minor"] * 0.015), "status": "success", "paid_at": "2026-12-16T12:00:00Z"} for t in TX.values() if t["gw"] == "paystack" and t["status"] == "success"]
            return self.j(200, {"status": True, "data": data, "meta": {"pageCount": 1}})
        if p == "/flutterwave/v3/transactions/verify_by_reference":
            t = TX.get(q.get("tx_ref", ""))
            if not t: return self.j(400, {"status": "error", "message": "No transaction was found for this id"})
            return self.j(200, {"status": "success", "data": {"id": t["id"], "tx_ref": t["ref"], "status": {"success": "successful", "failed": "failed", "pending": "pending"}[t["status"]], "amount": t.get("paid", t["amount"]), "currency": t.get("paid_currency", t["currency"]), "app_fee": round(t["amount"] * 0.014, 2), "created_at": "2026-12-16T12:00:00Z"}})
        if p == "/flutterwave/v3/transactions":
            data = [{"id": t["id"], "tx_ref": t["ref"], "amount": t["amount"], "currency": t["currency"], "app_fee": round(t["amount"] * 0.014, 2), "status": "successful", "created_at": "2026-12-16T12:00:00Z"} for t in TX.values() if t["gw"] == "flutterwave" and t["status"] == "success"]
            return self.j(200, {"status": "success", "data": data, "meta": {"page_info": {"total_pages": 1}}})
        if p.startswith("/checkout/"):
            _, _, gw, ref = p.split("/", 3); ref = urllib.parse.unquote(ref); t = TX.get(ref)
            if not t: return self.j(404, {"message": "unknown"})
            if "outcome" not in q:
                html = f"<html><body><h1>Stub {gw} checkout</h1><p id=ref>{ref}</p><a id=pay href='?outcome=success&redirect=1'>Pay</a> <a id=decline href='?outcome=fail&redirect=1'>Decline</a></body></html>".encode()
                self.send_response(200); self.send_header("Content-Type", "text/html"); self.end_headers(); return self.wfile.write(html)
            o = q["outcome"]
            t["status"] = "failed" if o == "fail" else "success"
            if o == "underpay":
                t["paid_minor"] = t["amount_minor"] // 100; t["paid"] = t["amount"] / 100
            if o == "wrongcurrency":
                t["paid_currency"] = "USD" if t["currency"] == "NGN" else "NGN"
            if q.get("webhook") == "1" and t["status"] == "success":
                send_webhook(gw, charge_payload(gw, t))
            if q.get("redirect") == "1":
                cb = t["callback"]
                if gw == "flutterwave":
                    cb += ("&" if "?" in cb else "?") + urllib.parse.urlencode({"status": "successful" if t["status"] == "success" else "cancelled", "tx_ref": ref, "transaction_id": t["id"]})
                else:
                    cb += ("&" if "?" in cb else "?") + urllib.parse.urlencode({"trxref": ref})
                self.send_response(302); self.send_header("Location", cb); self.end_headers(); return
            return self.j(200, {"ok": True, "status": t["status"]})
        self.j(404, {"message": "no route"})

def start():
    s = ThreadingHTTPServer(("127.0.0.1", 4010), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s
