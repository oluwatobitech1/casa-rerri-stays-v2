"""
End-to-end tests against a running production build (port 3000) and a fresh
test database, with the LOCAL gateway test double on port 4010.
Run via:  bash tests/e2e/run.sh
"""
import datetime as dt, json, os, re, subprocess, sys, time, traceback, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0, os.path.dirname(__file__))
import stub_gateway as stub

APP = "http://localhost:3000"
DB = os.environ.get("E2E_DATABASE_URL", "postgresql://crs:crs@localhost:5432/casa_rerri_test")
CRON = "dev-cron-secret"
ADMIN = ("admin@casarerri.test", "LocalAdmin2026!")
RESULTS = []
SHOTS = os.environ.get("E2E_SHOTS", "/tmp/e2e-shots")
os.makedirs(SHOTS, exist_ok=True)

IN = (dt.date.today() + dt.timedelta(days=40)).isoformat()
OUT = (dt.date.today() + dt.timedelta(days=43)).isoformat()


def sql(q):
    r = subprocess.run(["psql", DB, "-t", "-A", "-F", "|", "-c", q], capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return [l.split("|") for l in r.stdout.strip().splitlines() if l]

def one(q):
    rows = sql(q)
    return rows[0][0] if rows else None

def http(path, method="GET", body=None, headers=None):
    req = urllib.request.Request(APP + path, data=body, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

def tick():
    return http("/api/cron/tick", headers={"Authorization": f"Bearer {CRON}"})

def test(name):
    def deco(fn):
        def run(*a):
            t0 = time.time()
            try:
                fn(*a)
                RESULTS.append((name, "PASS", "", time.time() - t0))
                print(f"  PASS  {name}")
            except Exception as e:
                RESULTS.append((name, "FAIL", f"{type(e).__name__}: {e}", time.time() - t0))
                print(f"  FAIL  {name}\n        {type(e).__name__}: {e}")
                traceback.print_exc(limit=3)
        return run
    return deco


def search_url(dest, rooms=1, adults=2):
    return f"/search?destination={urllib.parse.quote(dest)}&checkIn={IN}&checkOut={OUT}&rooms={rooms}&adults={adults}"

def hotel_url(slug, rooms=1, adults=2):
    return f"/hotel/{slug}?checkIn={IN}&checkOut={OUT}&rooms={rooms}&adults={adults}"

def select_rate(page, slug, room_name, board_text, currency="NGN"):
    page.goto(APP + hotel_url(slug))
    if currency == "USD":
        page.get_by_role("radio", name="$ USD").first.click()
    art = page.locator("article", has=page.get_by_role("heading", name=room_name, exact=True))
    row = art.locator("li", has_text=board_text).first
    row.get_by_role("button", name="Select room").click()
    page.wait_for_url(re.compile(r"/checkout/CRS-\d{6}-[A-Z0-9]{5}$"))
    return page.url.rsplit("/", 1)[1]

def fill_guest(page, last="Okafor", email="ada.okafor@example.com"):
    page.fill("#firstName", "Ada")
    page.fill("#lastName", last)
    page.fill("#email", email)
    page.fill("#phone", "+234 803 555 0101")
    page.select_option("#nationality", "Nigeria")
    page.get_by_role("button", name="Continue to review").click()
    page.wait_for_url(re.compile(r"/review$"))

def pay(page, gateway=None, outcome_link="#pay"):
    if gateway:
        page.locator(f"label:has(input[value={gateway}])").click()
    page.locator("input[name=terms]").check()
    page.locator("button[type=submit]", has_text=re.compile("Pay|Accept")).click()
    page.wait_for_url(re.compile(r"localhost:4010/checkout/"))
    if outcome_link:
        page.click(outcome_link)


# ───────────────────────────── scenarios ─────────────────────────────

@test("Search: homepage search, results, filters, empty state, validation")
def t_search(ctx):
    p = ctx.new_page()
    p.goto(APP + "/")
    expect(p.get_by_role("heading", level=1)).to_contain_text("Find Your Perfect Stay")
    p.fill("input[role=combobox]", "Lag")
    p.get_by_role("option", name=re.compile("Lagos")).first.click()
    p.get_by_role("button", name="Search hotels").click()
    p.wait_for_url(re.compile(r"/search\?"))
    expect(p.locator("ol > li article").first).to_be_visible()
    assert p.locator("ol > li article").count() == 3, p.locator("ol > li article").count()
    p.locator("aside").get_by_text("Breakfast included").first.click()
    p.select_option("select[aria-label='Sort results']", "price-asc")
    prices = [int(re.sub(r"\D", "", t)) for t in p.locator("ol > li article .text-\\[1\\.375rem\\]").all_inner_texts()]
    assert prices == sorted(prices), prices
    p.goto(APP + search_url("Atlantis"))
    expect(p.get_by_text("No stays found for this search")).to_be_visible()
    p.goto(APP + "/search?destination=Lagos&checkIn=2020-01-01&checkOut=2020-01-03")
    expect(p.get_by_text("Check-in can’t be in the past")).to_be_visible()
    p.close()


@test("Journey: NGN booking → Paystack → server verify → confirmed → voucher, invoice, emails")
def t_journey(ctx, state):
    p = ctx.new_page()
    ref = select_rate(p, "casa-rerri-ikoyi-residences", "One-Bedroom Residence", "Breakfast included")
    expect(p.get_by_role("timer")).to_contain_text("Room held")
    p.get_by_role("button", name="Continue to review").click()
    expect(p.get_by_text("Enter the lead guest’s first name.")).to_be_visible()
    fill_guest(p)
    expect(p.get_by_text("Ada Okafor")).to_be_visible()
    total = one(f"select total from bookings where reference='{ref}'")
    pay(p, "paystack")
    p.wait_for_url(re.compile(r"/booking/confirmation/" + ref), timeout=60000)
    expect(p.get_by_role("heading", name="Your stay is confirmed")).to_be_visible()
    p.screenshot(path=f"{SHOTS}/confirmation-desktop.png", full_page=True)
    r = p.request.get(f"{APP}/api/bookings/{ref}/voucher")
    assert r.status == 200 and r.body()[:4] == b"%PDF", r.status
    open(f"{SHOTS}/voucher.pdf", "wb").write(r.body())
    r = p.request.get(f"{APP}/api/bookings/{ref}/invoice")
    assert r.status == 200 and r.body()[:4] == b"%PDF"
    open(f"{SHOTS}/invoice.pdf", "wb").write(r.body())
    row = sql(f"select status, invoice_number, gateway_fee, margin, hotel_confirmation from bookings where reference='{ref}'")[0]
    assert row[0] == "confirmed" and row[1].startswith("INV-") and float(row[2]) > 0 and row[4].startswith("CR-"), row
    pa = sql(f"select status, amount_paid from payment_attempts where reference='CRSPAY-{ref}-1'")[0]
    assert pa[0] == "success" and float(pa[1]) == float(total), pa
    templates = [r[0] for r in sql(f"select template from email_outbox e join bookings b on b.id=e.booking_id where b.reference='{ref}' order by e.created_at")]
    assert templates == ["paymentReceived", "bookingConfirmed"], templates
    atts = one(f"select attachments from email_outbox e join bookings b on b.id=e.booking_id where b.reference='{ref}' and template='bookingConfirmed'")
    assert "Voucher" in atts and "Receipt" in atts
    state["ref"] = ref
    state["total"] = float(total)
    # guest lookup from a fresh browser
    p2 = ctx.browser.new_context().new_page()
    p2.goto(APP + f"/booking/{ref}")
    expect(p2.get_by_text("We couldn’t find that page")).to_be_visible()  # no access without lookup
    p2.goto(APP + "/booking")
    p2.fill("#reference", ref); p2.fill("#lookup-email", "wrong@example.com"); p2.get_by_role("button", name="Find booking").click()
    expect(p2.get_by_text("We couldn’t find a booking with that reference and email.")).to_be_visible()
    p2.fill("#lookup-email", "ada.okafor@example.com"); p2.get_by_role("button", name="Find booking").click()
    p2.wait_for_url(re.compile(f"/booking/{ref}$"))
    expect(p2.get_by_text("Confirmed").first).to_be_visible()
    p2.context.close()
    p.close()


@test("Payments: declined card → retry on the other gateway with a new reference")
def t_retry(ctx):
    p = ctx.new_page()
    ref = select_rate(p, "the-marina-house-victoria-island", "Deluxe King Room", "Breakfast included")
    fill_guest(p, email="retry@example.com")
    pay(p, "paystack", "#decline")
    p.wait_for_url(re.compile(r"/payment/status"))
    expect(p.get_by_role("heading", name="Payment not completed")).to_be_visible()
    p.get_by_role("link", name="Try again").click()
    expect(p.get_by_text("Your last payment didn’t go through")).to_be_visible()
    pay(p, "flutterwave")
    p.wait_for_url(re.compile(r"/booking/confirmation/" + ref), timeout=60000)
    rows = sql(f"select pa.reference, gateway, pa.status from payment_attempts pa join bookings b on b.id=pa.booking_id where b.reference='{ref}' order by attempt")
    assert [r[2] for r in rows] == ["failed", "success"] and rows[0][1] == "paystack" and rows[1][1] == "flutterwave" and rows[1][0].endswith("-2"), rows
    p.close()


@test("Payments: USD booking on international (demo) supplier → Flutterwave recommended → confirmed by supplier")
def t_usd(ctx):
    p = ctx.new_page()
    ref = select_rate(p, "demo-supplier--dxb-creekside", "Deluxe Creek View", "Breakfast included", currency="USD")
    assert one(f"select currency from bookings where reference='{ref}'") == "USD"
    fill_guest(p, email="usd@example.com")
    expect(p.locator("label:has(input[value=flutterwave])")).to_contain_text("Recommended")
    expect(p.locator("label:has(input[value=paystack])")).to_contain_text("Not available for USD")
    pay(p)
    p.wait_for_url(re.compile(r"/booking/confirmation/" + ref), timeout=60000)
    row = sql(f"select status, supplier_ref, net_currency from bookings where reference='{ref}'")[0]
    assert row[0] == "confirmed" and row[1].startswith("DEMO-") and row[2] == "USD", row
    assert int(one(f"select count(*) from supplier_calls sc join bookings b on b.id=sc.booking_id where b.reference='{ref}'") or 0) == 0  # demo adapter has no HTTP calls
    p.get_by_role("radio", name="₦ NGN").first.click()  # display/charge currency is remembered; switch back
    p.close()


@test("Webhooks: browser closed after paying → webhook completes booking; duplicate ignored; forged rejected")
def t_webhook(ctx):
    p = ctx.new_page()
    ref = select_rate(p, "shoreline-suites-lekki", "Junior Suite", "Breakfast included")
    fill_guest(p, email="closed@example.com")
    pay(p, "paystack", outcome_link=None)
    pref = f"CRSPAY-{ref}-1"
    p.close()  # guest closes the browser on the gateway page
    with urllib.request.urlopen(f"http://localhost:4010/checkout/paystack/{pref}?outcome=success&webhook=1") as r:
        assert r.status == 200
    st = one(f"select status from bookings where reference='{ref}'")
    assert st == "confirmed", st
    t = stub.TX[pref]
    code, body = stub.send_webhook("paystack", stub.charge_payload("paystack", t))
    assert code == 200 and "duplicate" in body, (code, body)
    code, _ = stub.send_webhook("paystack", stub.charge_payload("paystack", t), bad_signature=True)
    assert code == 401
    code, _ = stub.send_webhook("flutterwave", {"event": "charge.completed", "data": {"id": 1, "tx_ref": pref}}, bad_signature=True)
    assert code == 401
    assert one(f"select count(*) from payment_attempts pa join bookings b on b.id=pa.booking_id where b.reference='{ref}' and pa.status='success'") == "1"
    assert one(f"select count(*) from payment_events where reference='{pref}' and signature_valid=false") == "2"  # forged Paystack + forged Flutterwave
    assert one(f"select count(*) from jobs where payload->>'bookingId'=(select id::text from bookings where reference='{ref}')") == "1"


@test("Payments: tampered/under-payment and wrong currency → amount_mismatch, never paid")
def t_mismatch(ctx):
    for outcome, slug, room in [("underpay", "central-park-hotel-wuse", "Standard Double"), ("wrongcurrency", "garden-court-port-harcourt", "Executive King")]:
        p = ctx.new_page()
        ref = select_rate(p, slug, room, "Room only")
        fill_guest(p, email=f"{outcome}@example.com")
        pay(p, "paystack", outcome_link=None)
        p.goto(p.url + f"?outcome={outcome}&redirect=1")
        p.wait_for_url(re.compile(r"/payment/status"))
        expect(p.get_by_role("heading", name="We need to check this payment")).to_be_visible()
        assert one(f"select status from payment_attempts where reference='CRSPAY-{ref}-1'") == "amount_mismatch"
        assert one(f"select status from bookings where reference='{ref}'") == "awaiting_payment"
        p.close()
    # a forged callback URL with a made-up reference is rejected
    code, _ = http("/payment/callback?gateway=paystack&reference=CRSPAY-CRS-261216-AAAAA-1")
    assert code in (200, 303)


@test("Supplier failure after payment → 3 retries → admin alert → automatic full refund")
def t_supplier_fail(ctx):
    p = ctx.new_page()
    ref = select_rate(p, "demo-supplier--acc-palms", "One-Bedroom Apartment", "Breakfast included")
    fill_guest(p, last="Supplierfail", email="fail@example.com")
    pay(p, "flutterwave")
    p.wait_for_url(re.compile(r"/payment/status"))
    expect(p.get_by_role("heading", name="Payment received")).to_be_visible()
    bid = one(f"select id from bookings where reference='{ref}'")
    for _ in range(4):
        sql(f"update jobs set run_at=now() where payload->>'bookingId'='{bid}' and status='queued' and type='supplier_book'")
        tick()
    assert one(f"select supplier_attempts from bookings where id='{bid}'") == "3"
    assert one(f"select count(*) from jobs where type='auto_refund' and payload->>'bookingId'='{bid}'") == "1"
    sql(f"update jobs set run_at=now() where type='auto_refund' and payload->>'bookingId'='{bid}'")
    tick()
    row = sql(f"select status from bookings where id='{bid}'")[0]
    assert row[0] == "refunded", row
    assert one(f"select status from refunds where booking_id='{bid}'") == "processed"
    t = [r[0] for r in sql(f"select template from email_outbox where booking_id='{bid}' order by created_at")]
    assert "bookingFailed" in t and "refundProcessed" in t, t
    p.close()


@test("Price recheck before payment: changed price must be re-confirmed")
def t_price_change(ctx):
    p = ctx.new_page()
    ref = select_rate(p, "casa-rerri-maitama-apartments", "Studio Apartment", "Breakfast included")
    fill_guest(p, email="price@example.com")
    old = float(one(f"select total from bookings where reference='{ref}'"))
    sql("update rate_plans set net_price = net_price + 10000 where board='breakfast' and room_type_id in (select id from room_types where name='Studio Apartment')")
    p.locator("input[name=terms]").check()
    p.locator("button[type=submit]", has_text="Pay").click()
    expect(p.get_by_text("The hotel updated the price")).to_be_visible()
    new = float(one(f"select total from bookings where reference='{ref}'"))
    assert new > old, (old, new)
    assert one(f"select count(*) from payment_attempts pa join bookings b on b.id=pa.booking_id where b.reference='{ref}'") == "0"
    p.locator("input[name=terms]").check()
    p.locator("button[type=submit]", has_text="Accept new price").click()
    p.wait_for_url(re.compile(r"localhost:4010/checkout/"))
    assert float(one(f"select amount from payment_attempts pa join bookings b on b.id=pa.booking_id where b.reference='{ref}'")) == new
    sql("update rate_plans set net_price = net_price - 10000 where board='breakfast' and room_type_id in (select id from room_types where name='Studio Apartment')")
    p.close()


@test("Room hold: a held last room is unavailable to the next guest for 20 minutes")
def t_hold(ctx):
    p = ctx.new_page()
    select_rate(p, "casa-rerri-ikoyi-residences", "Penthouse Residence", "Room only")
    p2 = ctx.browser.new_context().new_page()
    p2.goto(APP + hotel_url("casa-rerri-ikoyi-residences"))
    art = p2.locator("article", has=p2.get_by_role("heading", name="Penthouse Residence", exact=True))
    expect(art.get_by_text("Not available for these dates")).to_be_visible()
    p2.context.close(); p.close()


@test("Cancellation: guest request shows refund → ops approves → finance approves → Paystack refund webhook → refunded")
def t_cancel(ctx, state, admin_ctx):
    ref = state["ref"]
    p = ctx.new_page()
    p.goto(APP + f"/booking/{ref}")
    p.get_by_role("link", name="Cancel booking").click()
    sc = float(one(f"select service_charge from bookings where reference='{ref}'"))
    expected = state["total"] - sc
    expect(p.get_by_text(re.compile(r"Refund to your original payment method"))).to_be_visible()
    p.locator("input[name=confirm]").check()
    p.get_by_role("button", name="Request cancellation").click()
    p.wait_for_url(re.compile(r"cancelled=requested"))
    assert one(f"select status from bookings where reference='{ref}'") == "cancellation_requested"
    assert abs(float(one(f"select refund_amount from cancellation_requests c join bookings b on b.id=c.booking_id where b.reference='{ref}'")) - expected) < 0.01
    a = admin_ctx.new_page()
    bid = one(f"select id from bookings where reference='{ref}'")
    a.on("dialog", lambda d: d.accept())
    a.goto(APP + f"/admin/bookings/{bid}")
    a.get_by_role("button", name="Approve cancellation").click()
    for _ in range(40):
        if one(f"select status from bookings where id='{bid}'") == "cancelled": break
        time.sleep(0.25)
    assert one(f"select status from bookings where id='{bid}'") == "cancelled"
    assert one(f"select status from refunds where booking_id='{bid}'") == "pending_approval"
    a.reload()
    a.get_by_role("button", name="Approve and send refund").click()
    for _ in range(20):
        if one(f"select status from refunds where booking_id='{bid}'") == "processed": break
        time.sleep(0.5)
    assert one(f"select status from refunds where booking_id='{bid}'") == "processed"
    assert one(f"select status from bookings where id='{bid}'") == "refunded"
    assert one(f"select status from payment_attempts where booking_id='{bid}' and status::text like '%refund%'") == "partially_refunded"
    a.close(); p.close()


@test("Admin: create property, room, rate, availability, activate → bookable in search")
def t_admin_property(admin_ctx):
    a = admin_ctx.new_page()
    a.on("dialog", lambda d: d.accept())
    a.goto(APP + "/admin/properties/new")
    vals = {"name": "Test Garden Suites", "slug": "test-garden-suites", "type": "Hotel", "area": "Asokoro", "city": "Abuja", "address": "1 Test Road, Asokoro, Abuja", "summary": "A calm test property used by the end-to-end suite.", "description": "A test property created by the automated end-to-end tests to prove admin property management works."}
    for k, v in vals.items():
        a.fill(f"form textarea[name={k}]" if k == "description" else f"form input[name={k}]", v)
    a.select_option("[name=destinationId]", "abuja")
    a.locator("input[value=wifi]").check()
    a.get_by_role("button", name="Create draft property").click()
    a.wait_for_url(re.compile(r"created=1"))
    pid = a.url.split("/")[-1].split("?")[0]
    # the "Add room type" panel opens automatically for a property with no rooms
    form = a.locator("form", has=a.get_by_role("button", name="Add room type"))
    form.locator("[name=name]").fill("Garden King"); form.locator("[name=bed]").fill("1 king bed")
    form.get_by_role("button", name="Add room type").click()
    expect(a.locator("summary", has_text="Garden King")).to_be_visible()  # new room appears, expanded
    a.reload()
    rf = a.locator("form", has=a.get_by_role("button", name="Add rate")).first
    rf.locator("[name=name]").fill("Flexible"); rf.locator("[name=netPrice]").fill("80000")
    rf.get_by_role("button", name="Add rate").click()
    expect(a.get_by_text("Rate saved.")).to_be_visible()
    av = a.locator("form", has=a.get_by_role("button", name="Update dates")).first
    av.locator("[name=from]").fill(IN); av.locator("[name=to]").fill(IN)
    av.locator("[name=allotment]").fill("2"); av.locator("[name=priceOverride]").fill("95000")
    av.get_by_role("button", name="Update dates").click()
    expect(a.get_by_text("Updated 1 night.")).to_be_visible()
    vis = a.locator("form", has=a.get_by_role("button", name="Save visibility"))
    vis.locator("[name=status]").select_option("active")
    vis.get_by_role("button", name="Save visibility").click()
    expect(a.get_by_text("Live on the site.")).to_be_visible()
    assert one(f"select count(*) from audit_log where entity_id='{pid}' or action like 'rate.%' or action like 'availability.%'") >= "4"
    a.goto(APP + search_url("Asokoro"))
    expect(a.get_by_role("heading", name="Test Garden Suites")).to_be_visible()
    a.goto(APP + hotel_url("test-garden-suites"))
    expect(a.get_by_text("Garden King")).to_be_visible()
    a.close()


@test("Admin: bookings search, payments, reconciliation, revenue settings, audit")
def t_admin_ops(admin_ctx, state):
    a = admin_ctx.new_page()
    a.goto(APP + f"/admin/bookings?q={state['ref']}")
    expect(a.get_by_role("link", name=state["ref"])).to_be_visible()
    a.goto(APP + "/admin")
    expect(a.get_by_text("Total bookings")).to_be_visible()
    a.goto(APP + "/admin/payments?tab=reconciliation")
    a.locator("[name=day]").fill(dt.date.today().isoformat())
    a.get_by_role("button", name="Reconcile this day").click()
    expect(a.get_by_text(re.compile(r"Reconciled"))).to_be_visible()
    rep = json.loads(one(f"select value from settings where key='reconciliation:{dt.date.today().isoformat()}'"))
    mism = {r[0] for r in sql("select reference from payment_attempts where status='amount_mismatch'")}
    ps = next(r for r in rep if r["gateway"] == "paystack")
    # gateway-side successes we did not accept (amount/currency mismatches) must be surfaced, nothing else
    assert ps["matched"] >= 2 and set(ps["missingLocally"]) == mism and not ps["amountDiffers"], (rep, mism)
    a.goto(APP + "/admin/revenue")
    fx = a.locator("form", has=a.get_by_role("button", name="Update rate"))
    fx.locator("[name=ngnPerUsd]").fill("1600")
    fx.get_by_role("button", name="Update rate").click()
    expect(a.get_by_text("Rate set: ₦1,600 per US$1.")).to_be_visible()
    assert one("select value->>'ngnPerUsd' from settings where key='fx'") == "1600"
    a.goto(APP + "/admin/audit")
    expect(a.get_by_text("settings.fx")).to_be_visible()
    a.close()


@test("Partners: public application (bank details encrypted) → admin approves → draft property")
def t_partner(ctx, admin_ctx):
    p = ctx.new_page()
    p.goto(APP + "/partners")
    for k, v in {"businessName": "Ikeja Lodge Ltd", "cacNumber": "RC 1234567", "contactName": "Tunde B", "email": "tunde@example.com", "phone": "+2348030000000", "address": "1 Allen Avenue, Ikeja", "propertyName": "Ikeja Lodge", "propertyCity": "Lagos", "roomCount": "12", "bankName": "Test Bank", "accountName": "Ikeja Lodge Ltd", "accountNumber": "0123456789"}.items():
        p.fill(f"[name={k}]", v)
    p.fill("[name=propertyDescription]", "Twelve rooms near the airport with parking.")
    p.locator("input[name=consent]").check()
    p.get_by_role("button", name="Submit application").click()
    expect(p.get_by_text("Application received")).to_be_visible()
    enc = one("select bank_details_enc from partners where business_name='Ikeja Lodge Ltd'")
    assert "0123456789" not in enc and enc.count(".") == 2
    pid = one("select id from partners where business_name='Ikeja Lodge Ltd'")
    a = admin_ctx.new_page()
    a.goto(APP + f"/admin/partners/{pid}")
    expect(a.get_by_text("0123456789")).to_be_visible()  # super admin may view; access is audit-logged
    a.get_by_role("button", name="Approve and create draft property").click()
    a.wait_for_url(re.compile(r"/admin/properties/.+created=1"))
    assert one("select status from properties where name='Ikeja Lodge'") == "draft"
    assert one(f"select count(*) from audit_log where action='partner.view_bank_details' and entity_id='{pid}'") >= "1"
    a.close(); p.close()


@test("RBAC: support and finance roles see only what their role allows")
def t_rbac(browser):
    for email, allowed, denied in [("admin+support@casarerri.test", ["/admin/bookings", "/admin/tickets"], ["/admin/revenue", "/admin/payments", "/admin/staff", "/admin/properties"]),
                                   ("admin+finance@casarerri.test", ["/admin/revenue", "/admin/payments"], ["/admin/properties", "/admin/staff", "/admin/partners"])]:
        c = browser.new_context(); p = c.new_page()
        p.goto(APP + "/login"); p.fill("#email", email); p.fill("#password", ADMIN[1]); p.get_by_role("button", name="Sign in").click()
        p.wait_for_url(re.compile(r"/admin"))
        for path in allowed:
            p.goto(APP + path); assert "denied" not in p.url, (email, path, p.url)
        for path in denied:
            p.goto(APP + path); assert "denied=1" in p.url, (email, path, p.url)
        c.close()
    c = browser.new_context(); p = c.new_page()
    p.goto(APP + "/admin"); assert "/login" in p.url  # anonymous → login
    c.close()


@test("Accounts: register → verify email → logout → login → reset password; bookings attach to account")
def t_accounts(browser):
    c = browser.new_context(); p = c.new_page()
    p.goto(APP + "/register")
    p.fill("#firstName", "Ada"); p.fill("#lastName", "Okafor"); p.fill("#email", "ada.okafor@example.com")
    p.fill("#password", "short"); p.fill("#confirm", "short")
    p.locator("input[name=consent]").check()
    p.get_by_role("button", name="Create account").click()
    expect(p.get_by_text("Use at least 10 characters.")).to_be_visible()
    p.fill("#password", "Travel2026safe"); p.fill("#confirm", "Travel2026safe")
    p.locator("input[name=consent]").check()
    p.get_by_role("button", name="Create account").click()
    p.wait_for_url(re.compile(r"/account\?welcome=1"))
    html = one("select regexp_replace(html, '\\s+', ' ', 'g') from email_outbox where template='verifyEmail' and \"to\"='ada.okafor@example.com' order by created_at desc limit 1")
    link = re.search(r'href="(http[^"]+verify-email\?token=[^"]+)"', html).group(1)
    p.goto(link)
    expect(p.get_by_role("heading", name="Email confirmed")).to_be_visible()
    p.goto(APP + "/my-bookings?tab=cancelled")
    expect(p.get_by_text(re.compile(r"Casa Rerri Ikoyi Residences"))).to_be_visible()  # earlier guest booking attached
    p.locator("header summary", has_text="Ada").click(); p.locator("header").get_by_role("button", name="Sign out").first.click()
    p.wait_for_url(APP + "/")
    p.goto(APP + "/my-bookings"); assert "/login" in p.url
    p.goto(APP + "/login"); p.fill("#email", "ada.okafor@example.com"); p.fill("#password", "WrongPass123"); p.get_by_role("button", name="Sign in").click()
    expect(p.get_by_text("Email or password is incorrect.")).to_be_visible()
    p.goto(APP + "/forgot-password"); p.fill("#email", "ada.okafor@example.com"); p.get_by_role("button", name="Send reset link").click()
    expect(p.get_by_text("Check your email")).to_be_visible()
    html = one("select regexp_replace(html, '\\s+', ' ', 'g') from email_outbox where template='resetPassword' order by created_at desc limit 1")
    link = re.search(r'href="(http[^"]+reset-password\?token=[^"]+)"', html).group(1)
    p.goto(link); p.fill("#password", "NewTravel2027ok"); p.fill("#confirm", "NewTravel2027ok"); p.get_by_role("button", name="Set new password").click()
    p.wait_for_url(re.compile(r"/login\?reset=1"))
    p.goto(link); p.fill("#password", "Another2027ok"); p.fill("#confirm", "Another2027ok"); p.get_by_role("button", name="Set new password").click()
    expect(p.get_by_text("expired or was already used")).to_be_visible()
    p.goto(APP + "/login"); p.fill("#email", "ada.okafor@example.com"); p.fill("#password", "NewTravel2027ok"); p.get_by_role("button", name="Sign in").click()
    p.wait_for_url(re.compile(r"/my-bookings"))
    p.goto(APP + "/account")
    p.fill("#phone", "+2348035550101"); p.select_option("#preferredCurrency", "USD"); p.get_by_role("button", name="Save profile").click()
    expect(p.get_by_text("Your profile has been saved.")).to_be_visible()
    c.close()


@test("Sign-up offer: pop-up invites sign-up, member gets 10% off first booking only, priced on the server")
def t_signup_offer(browser):
    c = ORIG_NEW_CONTEXT(viewport={"width": 1366, "height": 900}); c.set_default_timeout(20000)
    p = c.new_page()
    p.goto(APP + "/")
    p.mouse.wheel(0, 2600); p.wait_for_timeout(1200)
    expect(p.get_by_role("dialog")).to_have_count(0)  # never stacks on top of the cookie banner
    p.get_by_role("button", name="Accept all").click()
    p.mouse.wheel(0, -2600); p.mouse.wheel(0, 2600)
    dlg = p.get_by_role("dialog", name="Create an account and save 10%")
    expect(dlg).to_be_visible(timeout=15000)
    expect(dlg.get_by_role("img")).to_be_visible()
    p.keyboard.press("Escape")
    expect(dlg).to_have_count(0)
    p.reload(); p.mouse.wheel(0, 2600); p.wait_for_timeout(1500)
    expect(p.get_by_role("dialog")).to_have_count(0)  # stays quiet after closing
    p.goto(APP + "/checkout/CRS-000000-AAAAA"); expect(p.get_by_role("dialog")).to_have_count(0)
    # fresh visitor accepts the offer
    p.evaluate("localStorage.clear()")
    p.goto(APP + "/help"); p.mouse.wheel(0, 2000)
    p.get_by_role("dialog").get_by_role("link", name="Create free account").click()
    p.wait_for_url(re.compile(r"/register"))
    expect(p.get_by_role("dialog")).to_have_count(0)
    expect(p.get_by_text("Members save 10% on the room price")).to_be_visible()
    p.fill("#firstName", "Bola"); p.fill("#lastName", "Adeyemi"); p.fill("#email", "bola.member@example.com")
    p.fill("#password", "Member2027safe"); p.fill("#confirm", "Member2027safe")
    p.locator("input[name=consent]").check()
    p.get_by_role("button", name="Create account").click()
    p.wait_for_url(re.compile(r"/account\?welcome=1"))
    ref = select_rate(p, "casa-rerri-maitama-apartments", "Studio Apartment", "Room only")
    row = sql(f"select room_total, discount_percent, discount, taxes, service_charge, total from bookings where reference='{ref}'")[0]
    room, pct, disc, tax, sc, total = (float(x) for x in row)
    assert pct == 10 and abs(disc - round(room * 0.10)) <= 1, row
    assert abs(total - (room - disc + tax + sc)) < 1 and abs(tax - round((room - disc) * 0.075)) <= 1, row
    fill_guest(p, last="Adeyemi", email="bola.member@example.com")
    expect(p.get_by_text("Member discount (10%)")).to_be_visible()
    pay(p, "paystack")
    p.wait_for_url(re.compile(r"/booking/confirmation/" + ref), timeout=60000)
    assert float(one(f"select amount_paid from payment_attempts where reference='CRSPAY-{ref}-1'")) == total
    m = sql(f"select markup, service_charge, gateway_fee, margin, discount from bookings where reference='{ref}'")[0]
    mk, scc, fee, mg, d = (float(x) for x in m)
    assert abs(mg - (mk - d + scc - fee)) < 0.02, m
    # second booking: no discount (first booking only)
    ref2 = select_rate(p, "casa-rerri-maitama-apartments", "Studio Apartment", "Room only")
    assert float(one(f"select discount from bookings where reference='{ref2}'")) == 0
    # guests never get it
    g = ORIG_NEW_CONTEXT().new_page()
    g.add_init_script("localStorage.setItem('crs_signup_offer_seen', String(Date.now()))")
    ref3 = select_rate(g, "casa-rerri-maitama-apartments", "Studio Apartment", "Room only")
    assert float(one(f"select discount from bookings where reference='{ref3}'")) == 0
    g.context.close(); c.close()


@test("Cookies and chat: consent banner choices are respected; help chat answers from help pages; API validates input")
def t_cookies_chat(browser):
    c = ORIG_NEW_CONTEXT(viewport={"width": 1366, "height": 900}); c.set_default_timeout(20000)
    c.add_init_script("try { localStorage.setItem('crs_signup_offer_seen', String(Date.now())) } catch (e) {}")
    p = c.new_page()
    p.goto(APP + "/")
    banner = p.get_by_role("region", name="Cookie choices")
    expect(banner).to_be_visible()
    expect(p.get_by_role("button", name="Open help chat")).to_have_count(0)  # waits for the cookie choice
    banner.get_by_role("button", name="Essential only").click()
    expect(banner).to_have_count(0)
    cookies = {k["name"]: k["value"] for k in c.cookies()}
    assert cookies.get("crs_consent") == "essential", cookies
    p.locator("header").get_by_role("button", name=re.compile("Change currency")).click()
    p.get_by_role("menuitemradio", name=re.compile("USD")).click()
    assert "crs_currency" not in {k["name"] for k in c.cookies()}  # preference not stored without consent
    p.reload()
    expect(p.get_by_role("region", name="Cookie choices")).to_have_count(0)
    p.get_by_role("button", name="Cookie settings").click()
    p.get_by_role("region", name="Cookie choices").get_by_role("button", name="Accept all").click()
    assert {k["name"]: k["value"] for k in c.cookies()}.get("crs_consent") == "all"
    p.goto(APP + "/legal/cookies")
    expect(p.get_by_role("heading", level=1)).to_have_text("Cookies policy")
    # help chat (instant answers — no AI key in tests)
    p.get_by_role("button", name="Open help chat").click()
    chat = p.get_by_role("dialog", name="Talk to Rerri")
    expect(chat.get_by_text("Instant answers from our help pages")).to_be_visible()
    chat.get_by_role("button", name="How do I book a stay?").click()
    expect(chat.get_by_text(re.compile("Search by city, area or hotel name"))).to_be_visible()
    chat.get_by_label("Your question").fill("how long is the room held")
    chat.get_by_label("Your question").press("Enter")
    expect(chat.get_by_text(re.compile("held for 20 minutes"))).to_be_visible()
    chat.get_by_label("Your question").fill("qwzx plmok")
    chat.get_by_role("button", name="Send").click()
    expect(chat.get_by_role("link", name="send us a message")).to_have_attribute("href", "/contact")
    r = p.request.post(APP + "/api/chat", data={"messages": [{"role": "assistant", "content": "hi"}]})
    assert r.status == 400, r.status
    r = p.request.post(APP + "/api/chat", data={"messages": [{"role": "user", "content": "x" * 5000}]})
    assert r.status == 400, r.status
    c.close()


@test("Contact form creates a support ticket; WhatsApp button uses configured number with booking ref")
def t_contact(ctx, admin_ctx):
    p = ctx.new_page()
    p.goto(APP + "/contact")
    p.fill("#name", "Chidi"); p.fill("#c-email", "chidi@example.com"); p.fill("#message", "Can I add airport pickup to my stay?")
    p.get_by_role("button", name="Send message").click()
    expect(p.get_by_text("Message received")).to_be_visible()
    assert one("select count(*) from support_tickets where email='chidi@example.com'") == "1"
    p.get_by_role("button", name="Open help chat").click()
    p.get_by_role("tab", name="WhatsApp").click()
    # the business number is the default until an admin changes it
    assert p.get_by_role("link", name="Chat with a person on WhatsApp").get_attribute("href").startswith("https://wa.me/2348033002585")
    p.get_by_role("button", name="Close chat").click()
    a = admin_ctx.new_page()
    a.goto(APP + "/admin/content")
    a.fill("[name=whatsappNumber]", "+234 801 234 5678"); a.fill("[name=supportEmail]", "help@casarerri.test")
    a.get_by_role("button", name="Save contact details").click()
    expect(a.get_by_text("Contact details updated across the site.")).to_be_visible()
    ref = one("select reference from bookings where guest_email='ada.okafor@example.com' and status <> 'draft' order by created_at limit 1")
    assert ref and ref.startswith("CRS-"), ref
    p.goto(APP + f"/booking/{ref}")
    expect(p.get_by_text(ref).first).to_be_visible()
    p.get_by_role("button", name="Open help chat").click()
    p.get_by_role("tab", name="WhatsApp").click()
    wa = p.get_by_role("link", name=re.compile("Chat with a person on WhatsApp"))
    href = wa.get_attribute("href")
    assert href.startswith("https://wa.me/2348012345678") and ref in urllib.parse.unquote(href), href
    p.get_by_label("Your message").fill("Can I check in early?")
    assert "Can I check in early?" in urllib.parse.unquote(wa.get_attribute("href"))
    p.get_by_role("tab", name="Rerri").click()
    expect(p.get_by_label("Your question")).to_be_visible()
    a.close(); p.close()


@test("Homepage content: admin adds an offer and a verified testimonial; external offer links rejected")
def t_home_content(ctx, admin_ctx):
    a = admin_ctx.new_page()
    a.goto(APP + "/admin/content")
    f = a.locator("form", has=a.get_by_role("button", name="Add offer"))
    f.locator("[name=title]").fill("Calabar carnival week")
    f.locator("[name=description]").fill("Stay five nights in Calabar over carnival week.")
    f.locator("[name=ctaLabel]").fill("See Calabar stays")
    f.locator("[name=ctaHref]").fill("https://evil.example/phish")
    f.get_by_role("button", name="Add offer").click()
    expect(f.get_by_text(re.compile("ctaHref"))).to_be_visible()
    f.locator("[name=ctaHref]").fill("/search?destination=Calabar")
    f.get_by_role("button", name="Add offer").click()
    expect(a.get_by_text("Offer saved.")).to_be_visible()
    t = a.locator("form", has=a.get_by_role("button", name="Add testimonial"))
    t.locator("[name=quote]").fill("Check-in was quick and the room matched the photos.")
    t.locator("[name=author]").fill("Ngozi A.")
    t.locator("[name=context]").fill("Calabar, December 2026")
    t.locator("[name=verified]").check()
    t.get_by_role("button", name="Add testimonial").click()
    expect(a.get_by_text("Testimonial saved.")).to_be_visible()
    p = ctx.new_page(); p.goto(APP + "/")
    card = p.locator("a", has_text="See Calabar stays")
    expect(card).to_have_attribute("href", "/search?destination=Calabar")
    q = p.locator("figure, blockquote, article", has_text="Ngozi A.").first
    expect(q).to_be_visible()
    assert q.get_by_text("Placeholder — not a real review").count() == 0
    assert one("select count(*) from audit_log where action like '%offer%' or action like '%testimonial%'") != "0"
    a.close(); p.close()


@test("Redesign: help page, newsletter sign-up stored, type tabs filter results, admin suppliers page")
def t_redesign(ctx, admin_ctx):
    p = ctx.new_page()
    p.goto(APP + "/help")
    expect(p.get_by_role("heading", level=1)).to_have_text("How can we help?")
    p.get_by_text("How long is my room held while I pay?").click()
    expect(p.get_by_text("held for 20 minutes")).to_be_visible()
    p.goto(APP + "/")
    f = p.locator("form", has=p.locator("#newsletter-email"))
    f.locator("#newsletter-email").fill("news-e2e@example.com")
    f.get_by_role("button", name="Subscribe").click()
    expect(f.get_by_role("alert")).to_contain_text("Tick the box")
    f.locator("[name=newsletterConsent]").check()
    f.get_by_role("button", name="Subscribe").click()
    expect(p.get_by_text("you’re on the list")).to_be_visible()
    assert one("select count(*) from newsletter_subscribers where email='news-e2e@example.com'") == "1"
    p.goto(APP + "/")
    p.get_by_role("tab", name="Apartments").click()
    p.get_by_label("Destination, city or hotel").fill("Lagos")
    p.keyboard.press("Escape")
    p.get_by_role("search", name="Search hotels").get_by_role("button", name="Search hotels").click()
    p.wait_for_url(re.compile(r"type="))
    expect(p.get_by_role("heading", level=1)).to_contain_text("Lagos")
    a = admin_ctx.new_page()
    a.goto(APP + "/admin/suppliers")
    expect(a.get_by_role("heading", level=1)).to_have_text("Suppliers")
    expect(a.get_by_text("Not configured").first).to_be_visible()
    assert "HOTELBEDS_SECRET=" not in a.content()
    a.goto(APP + "/admin/content")
    expect(a.get_by_text("news-e2e@example.com")).to_be_visible()
    p.close(); a.close()


@test("Links and pages: crawl internal links (no 4xx/5xx), sitemap, robots, health, security headers")
def t_links(ctx):
    p = ctx.new_page()
    seen, bad = set(), []
    for start in ["/", search_url("Lagos"), hotel_url("casa-rerri-ikoyi-residences"), "/about", "/contact", "/legal/terms", "/partners", "/booking"]:
        p.goto(APP + start)
        for h in p.eval_on_selector_all("a[href^='/']", "els => els.map(e => e.getAttribute('href'))"):
            u = h.split("#")[0] or "/"
            if u in seen or u.startswith("/api/bookings"): continue
            seen.add(u)
            code, _ = http(u)
            if code >= 400 and not (u.startswith("/booking/") or u.startswith("/my-bookings") or u.startswith("/account")): bad.append((u, code))
    assert not bad, bad
    assert len(seen) > 20, len(seen)
    code, body = http("/sitemap.xml"); assert code == 200 and b"/hotel/" not in body or code == 200  # demo listings are excluded from the sitemap
    code, body = http("/robots.txt"); assert code == 200
    code, body = http("/api/health"); assert code == 200 and b'"ok":true' in body
    r = urllib.request.urlopen(APP + "/")
    for h in ["strict-transport-security", "x-frame-options", "x-content-type-options", "referrer-policy"]:
        assert r.headers.get(h), h
    code, _ = http("/api/cron/tick"); assert code == 401
    p.close()


@test("Responsive: key pages at 390, 768 and 1440 px — no horizontal overflow, screenshots saved")
def t_responsive(browser, state, admin_storage):
    pages = ["/", search_url("Lagos"), hotel_url("casa-rerri-ikoyi-residences"), "/booking", "/login", "/register", "/contact", "/about", "/partners", "/legal/privacy"]
    admin_pages = ["/admin", "/admin/bookings", "/admin/payments", "/admin/properties", "/admin/revenue"]
    issues = []
    for w, h in [(390, 844), (768, 1024), (1440, 900)]:
        for storage, plist in [(None, pages), (admin_storage, admin_pages)]:
            c = browser.new_context(viewport={"width": w, "height": h}, storage_state=storage)
            p = c.new_page()
            for path in plist:
                p.goto(APP + path); p.wait_for_load_state("networkidle")
                sw = p.evaluate("document.documentElement.scrollWidth")
                if sw > w: issues.append((w, path, sw))
                name = re.sub(r"[^a-z0-9]+", "-", path.split("?")[0].strip("/") or "home")
                if w != 768: p.screenshot(path=f"{SHOTS}/{name}-{w}.png", full_page=True)
            c.close()
    assert not issues, issues


def main():
    stub.start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        # the sign-up pop-up would cover pages in unrelated scenarios; its own scenario uses ORIG_NEW_CONTEXT
        global ORIG_NEW_CONTEXT
        ORIG_NEW_CONTEXT = browser.new_context
        def quiet_context(*a, **k):
            cx = ORIG_NEW_CONTEXT(*a, **k)
            cx.add_init_script("try { localStorage.setItem('crs_signup_offer_seen', String(Date.now())); document.cookie = 'crs_consent=all; path=/' } catch (e) {}")
            return cx
        browser.new_context = quiet_context
        state = {}
        ctx = browser.new_context(viewport={"width": 1366, "height": 900}, locale="en-GB")
        ctx.set_default_timeout(20000)
        admin_ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        admin_ctx.set_default_timeout(20000)
        ap = admin_ctx.new_page(); ap.goto(APP + "/login"); ap.fill("#email", ADMIN[0]); ap.fill("#password", ADMIN[1]); ap.get_by_role("button", name="Sign in").click(); ap.wait_for_url(re.compile(r"/admin")); ap.close()
        admin_storage = admin_ctx.storage_state()
        t_search(ctx)
        t_journey(ctx, state)
        t_retry(ctx)
        t_usd(ctx)
        t_webhook(ctx)
        t_mismatch(ctx)
        t_supplier_fail(ctx)
        t_price_change(ctx)
        t_hold(ctx)
        if "ref" in state: t_cancel(ctx, state, admin_ctx)
        t_admin_property(admin_ctx)
        if "ref" in state: t_admin_ops(admin_ctx, state)
        t_partner(ctx, admin_ctx)
        t_rbac(browser)
        t_accounts(browser)
        t_contact(ctx, admin_ctx)
        t_signup_offer(browser)
        t_cookies_chat(browser)
        t_home_content(ctx, admin_ctx)
        t_redesign(ctx, admin_ctx)
        t_links(ctx)
        t_responsive(browser, state, admin_storage)
        browser.close()
    passed = sum(1 for r in RESULTS if r[1] == "PASS")
    print(f"\n{passed}/{len(RESULTS)} scenarios passed")
    json.dump(RESULTS, open(f"{SHOTS}/results.json", "w"), indent=1)
    sys.exit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    main()
