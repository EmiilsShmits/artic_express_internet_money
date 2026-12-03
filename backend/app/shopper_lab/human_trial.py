"""Standalone, opt-in storefront for one exported Simplefix human A/B trial."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from html import escape
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse


def _required(name):
    value = os.environ.get("TRIAL_" + name, "").strip()
    if not value:
        raise RuntimeError(f"Set TRIAL_{name} for this trial.")
    return value


def _match_product(live, expected, product_id):
    fields = dict(id=product_id, mode="prod", status="active", name=expected["name"],
                  price=expected["price_cents"], currency="EUR", billing_type=expected["billing_type"])
    for key, value in fields.items():
        if live.get(key) != value:
            raise RuntimeError(f"The live CREEM product has a different {key}.")
    period = live.get("billing_period")
    if expected["currency"] != "EUR" or expected["billing_type"] not in ("onetime", "recurring"):
        raise RuntimeError("Unsupported trial currency or billing type.")
    interval = live.get("recurring_interval")
    count = live.get("recurring_interval_count")
    if expected["billing_type"] == "recurring" and (
        period not in ("every-month", "custom")
        or interval not in (None, "month") or count not in (None, 1)
        or (period == "custom" and (interval != "month" or count != 1))
    ):
        raise RuntimeError("The trial requires a monthly billing period.")
    if expected["billing_type"] == "onetime" and (
        period not in ("once", None) or interval is not None or count not in (None, 0)
    ):
        raise RuntimeError("The trial requires a one-time payment.")
    if live.get("pay_what_you_want") or live.get("trial_period_days") or live.get("meters") or live.get("usage_prices"):
        raise RuntimeError("Choose a fixed-price product without a trial or usage fees.")


def _human_traffic(request):
    agent = request.headers.get("user-agent", "").lower()
    if (not agent or re.search(r"bot|crawler|spider|headless|lighthouse|simplefix|playwright", agent)
            or request.headers.get("x-simplefix-simulation")
            or "prefetch" in request.headers.get("sec-purpose", "").lower()):
        raise HTTPException(403, "This experiment accepts human visitors.")


def create_app(*, directory=None, transport=None):
    if os.environ.get("TRIAL_ENABLE_LIVE") != "YES":
        raise RuntimeError("Explicit owner opt-in requires TRIAL_ENABLE_LIVE=YES.")
    product_id = _required("PRODUCT_ID")
    key = _required("CREEM_KEY")
    webhook_secret = _required("WEBHOOK_SECRET").encode()
    metrics_token = _required("METRICS_TOKEN")
    if not re.fullmatch(r"prod_[\w-]+", product_id) or not key.startswith("creem_") or key.startswith("creem_test_"):
        raise RuntimeError("Supply a live CREEM product and a dedicated live API key.")
    directory = Path(directory) if directory else Path(__file__).resolve().parent
    study = json.loads((directory / "experiment.json").read_text())
    expected = study["product"]
    variants = study["variants"]
    identity = json.dumps([product_id, expected, variants], sort_keys=True).encode()
    revision = hashlib.sha256(identity).hexdigest()
    cookie = "__Host-trial-" + revision[:12]
    db_path = Path(os.environ.get("TRIAL_DB") or directory / "trial.sqlite3")

    @contextmanager
    def db():
        connection = sqlite3.connect(db_path, timeout=10)
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    @asynccontextmanager
    async def lifespan(app):
        async with httpx.AsyncClient(base_url="https://api.creem.io/v1/", timeout=15.0,
                                     headers={"x-api-key": key}, transport=transport, trust_env=False) as client:
            app.state.creem = client
            response = await client.get(f"products/{product_id}")
            response.raise_for_status()
            _match_product(response.json(), expected, product_id)
            with db() as conn:
                conn.executescript("""
                    CREATE TABLE IF NOT EXISTS trial (id INTEGER PRIMARY KEY CHECK(id=1), revision TEXT NOT NULL);
                    CREATE TABLE IF NOT EXISTS visitors (
                        id TEXT PRIMARY KEY, arm TEXT NOT NULL, converted INTEGER NOT NULL DEFAULT 0
                    );
                    CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, visitor TEXT NOT NULL);
                """)
                conn.execute("INSERT OR IGNORE INTO trial VALUES(1, ?)", (revision,))
                if conn.execute("SELECT revision FROM trial").fetchone()[0] != revision:
                    raise RuntimeError("This database belongs to another trial revision. Use a new TRIAL_DB.")
            yield

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/", response_class=HTMLResponse)
    def visit(request: Request):
        _human_traffic(request)
        visitor = request.cookies.get(cookie, "")
        with db() as conn:
            row = conn.execute("SELECT arm FROM visitors WHERE id=?", (visitor,)).fetchone()
            if row:
                arm = row[0]
            else:
                visitor, arm = secrets.token_urlsafe(24), secrets.choice(("A", "B"))
                conn.execute("INSERT INTO visitors(id,arm) VALUES(?,?)", (visitor, arm))
        page = {k: escape(v) for k, v in variants[arm].items()}
        response = HTMLResponse(f"""<!doctype html><html lang="en"><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1"><title>{page['headline']}</title>
            <style>body{{background:#f2efe7;color:#202820;font:17px/1.5 system-ui}}
            main{{max-width:42rem;margin:3rem auto;padding:2rem;background:#fffdf5}}
            h1{{font:2.4rem Georgia,serif}} strong{{font-size:1.5rem}}
            button{{background:#24352d;color:white;border:0;border-radius:.4rem;padding:.8rem 1.2rem;font:inherit}}
            details{{margin-top:1.5rem}}</style><main><h1>{page['headline']}</h1><p>{page['offer']}</p>
            <p><strong>{page['price']}</strong></p><form action="/checkout" method="post">
            <button>Continue to checkout</button></form><details><summary>Frequently asked questions</summary>
            <p>{page['faq']}</p></details></main></html>""",
            headers={"Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow"})
        response.set_cookie(cookie, visitor, max_age=60*60*24*90, secure=True, httponly=True, samesite="lax")
        return response

    @app.post("/checkout")
    async def checkout(request: Request):
        _human_traffic(request)
        visitor = request.cookies.get(cookie, "")
        reference = secrets.token_urlsafe(24)
        with db() as conn:
            if not conn.execute("SELECT 1 FROM visitors WHERE id=?", (visitor,)).fetchone():
                raise HTTPException(403, "Open the offer with cookies enabled first.")
            conn.execute("INSERT INTO attempts VALUES(?, ?)", (reference, visitor))
        try:
            # Recheck the offer at purchase time in case the merchant edited it after startup.
            product = await app.state.creem.get(f"products/{product_id}")
            product.raise_for_status()
            _match_product(product.json(), expected, product_id)
            result = await app.state.creem.post("checkouts", json={
                "product_id": product_id, "request_id": reference, "units": 1,
            })
            result.raise_for_status()
            url = result.json().get("checkout_url", "")
            if not re.fullmatch(
                r"https://(?:(?:www\.)?creem\.io/(?:payment|checkout)/[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_-]+)*"
                r"|checkout\.creem\.io/ch_[a-zA-Z0-9_-]+)/?", url
            ):
                raise ValueError("Unexpected checkout URL")
        except (httpx.HTTPError, ValueError, RuntimeError):
            raise HTTPException(503, "Checkout is temporarily unavailable.") from None
        return RedirectResponse(url, status_code=303)

    @app.post("/creem-webhook")
    async def webhook(request: Request):
        raw = await request.body()
        signature = hmac.new(webhook_secret, raw, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, request.headers.get("creem-signature", "")):
            raise HTTPException(401, "Invalid CREEM signature.")
        event = json.loads(raw)
        if event.get("eventType") == "checkout.completed":
            session = event.get("object", {})
            order = session.get("order") or {}
            modes = [obj["mode"] for obj in (session, order) if "mode" in obj]
            amount = order.get("amount_paid", order.get("amount"))
            product_ids = []
            for obj in (session, order):
                if "product" in obj:
                    product = obj["product"]
                    product_ids.append(product.get("id") if isinstance(product, dict) else product)
            if (session.get("status") == "completed" and modes and all(mode == "prod" for mode in modes)
                    and product_ids and all(pid == product_id for pid in product_ids)
                    and order.get("currency") == "EUR" and order.get("status") == "paid"
                    and type(amount) is int and amount > 0):
                # Setting a flag collapses provider retries and multiple orders from one visitor.
                with db() as conn:
                    conn.execute("""UPDATE visitors SET converted=1 WHERE id=(
                        SELECT visitor FROM attempts WHERE id=?)""", (session.get("request_id"),))
        return {"received": True}

    @app.get("/metrics")
    def metrics(request: Request):
        if not secrets.compare_digest(request.headers.get("authorization", ""), "Bearer " + metrics_token):
            raise HTTPException(401, "Metrics credentials required.")
        with db() as conn:
            rows = dict((arm, (assigned, paid)) for arm, assigned, paid in conn.execute(
                "SELECT arm, COUNT(*), SUM(converted) FROM visitors GROUP BY arm"))
        counts = {}
        for arm in ("A", "B"):
            assigned, paid = rows.get(arm, (0, 0))
            counts[arm] = {"assigned_visitors": assigned, "paying_visitors": paid,
                           "purchase_rate": paid / assigned if assigned else None}
        return JSONResponse(counts, headers={"Cache-Control": "no-store"})

    return app
