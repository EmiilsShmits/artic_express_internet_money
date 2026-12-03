"""Prepare an evidence-linked billing-copy experiment and a disposable test checkout."""
from __future__ import annotations

import math
import re
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.models import FullAuditReport, ImprovementCard
from app.services.creem_client import _infer_smb_starter_offer


_BILLING_LANGUAGE = re.compile(
    r"checkout|billing|payment|pric(?:e|ing)|offer|subscri|membership|bundle|prepaid|"
    r"one.time|recurr|monthly|annual|book(?:ing)?|tariff|[€£$]|\b(?:EUR|USD)\b",
    re.IGNORECASE,
)
_TEST_CHECKOUT = re.compile(
    r"https://(?:www\.)?creem\.io/test/(?:checkout|payment)/[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/?"
)
_TEST_API = "https://test-api.creem.io/v1"


def _evidence(report: FullAuditReport, card: ImprovementCard) -> tuple[str, str, str]:
    # LLM-supplied citation URLs can lack excerpts. Only recover the same URL
    # from the original search batch, never substitute a different finding's text.
    originals = {item.url: item for item in report.all_citations if item.snippet.strip()}
    for item in card.citations:
        source = item if item.snippet.strip() else originals.get(item.url)
        if source is None or not _BILLING_LANGUAGE.search(source.snippet):
            continue
        try:
            url = urlsplit(source.url)
            if url.scheme in ("https", "http") and url.hostname and not url.username and not url.password:
                return source.url, source.snippet.strip()[:600], source.source_type
        except ValueError:
            continue

    # Existing reports can have only search result titles. An observed site
    # scan gives checkout-specific evidence without manufacturing a quotation.
    signals = report.profile.tech_signals
    if signals and signals.reachable:
        url = httpx.URL(signals.url)
        if url.scheme in ("https", "http") and url.host and not url.userinfo:
            checkout = "detected" if signals.has_online_checkout else "not detected"
            pricing = "detected" if signals.has_pricing_page else "not detected"
            return signals.url, f"Site scan: online checkout {checkout}; pricing page {pricing}.", "site_xray"
    raise ValueError("This finding needs a billing-related source excerpt or a reachable site scan.")


def build_study(report: FullAuditReport, rank: int) -> dict[str, Any]:
    """Create two labeled prototype pages. Neither page claims to be the original site."""
    card = next((item for item in report.improvements if item.rank == rank), None)
    if card is None:
        raise ValueError("The selected finding does not exist.")
    if not _BILLING_LANGUAGE.search(f"{card.category} {card.title}"):
        raise ValueError("Choose a pricing, offer, or checkout finding to test billing clarity.")

    source_url, source_text, source_type = _evidence(report, card)
    offer = _infer_smb_starter_offer(report)
    cents = offer["price_cents"]
    amount = f"€{cents // 100}" if cents % 100 == 0 else f"€{cents // 100}.{cents % 100:02d}"
    recurring = offer["billing_type"] == "recurring"
    billing = " per month. Renews monthly." if recurring else " once. No subscription."
    faq = (
        f"The {offer['name']} costs {amount} per month and renews monthly."
        if recurring else f"The {offer['name']} costs {amount} in one payment. It does not renew."
    )
    baseline = {
        "headline": offer["name"],
        "offer": "View the offer at checkout.",
        "price": amount,
        "faq": faq,
    }
    budget = 10 * math.ceil((cents / 100 + 1) / 10)
    return {
        "source_url": source_url,
        "source_text": source_text,
        "source_type": source_type,
        "finding_title": card.title,
        "hypothesis": "Showing billing frequency beside the price may help shoppers decide whether to continue.",
        "product": {
            "name": offer["name"],
            "price_cents": cents,
            "currency": "EUR",
            "billing_type": offer["billing_type"],
        },
        "variants": {"A": baseline, "B": {**baseline, "price": amount + billing}},
        "profiles": [
            {"id": "budget", "name": "Budget planner",
             "goal": f"Evaluate the offer with a €{budget} spending limit this month. You prefer predictable costs."},
            {"id": "buyer", "name": "Team buyer",
             "goal": "Evaluate the offer for your team. You need enough detail to justify the expense to a colleague."},
            {"id": "returning", "name": "Returning customer",
             "goal": "You know the business already and are short on time. See if this offer fits your next purchase."},
        ],
    }


async def get_test_checkout(study: dict[str, Any], *, transport: httpx.AsyncBaseTransport | None = None) -> str:
    """Mint a sandbox-only checkout. No configured credentials, claim tokens or buyer details leave this function."""
    product = study["product"]
    payload = {
        "name": product["name"],
        "description": "Preview offer for a synthetic shopper experiment.",
        "currency": "EUR",
        "price": product["price_cents"],
        "billing_type": product["billing_type"],
    }
    if payload["billing_type"] == "recurring":
        payload["billing_period"] = "every-month"

    async with httpx.AsyncClient(timeout=20.0, transport=transport, trust_env=False, follow_redirects=False) as client:
        async def create(resource: str, **kwargs: Any) -> dict[str, Any]:
            try:
                response = await client.post(f"{_TEST_API}/{resource}", **kwargs)
                response.raise_for_status()
                result = response.json()
            except (httpx.HTTPError, ValueError):
                raise RuntimeError(f"CREEM could not create the test {resource}. Try again later.") from None
            if not isinstance(result, dict):
                raise RuntimeError(f"CREEM returned an invalid test {resource} response.")
            return result

        sandbox = await create("sandboxes")
        key = sandbox.get("apiKey") or sandbox.get("api_key") or sandbox.get("key")
        if not isinstance(key, str) or not re.fullmatch(r"creem_test_[a-zA-Z0-9_-]+", key):
            raise RuntimeError("CREEM did not issue a test API key.")
        headers = {"x-api-key": key}
        created = await create("products", headers=headers, json=payload)
        product_id = created.get("id")
        if not isinstance(product_id, str) or not product_id:
            raise RuntimeError("CREEM did not return a test product ID.")
        checkout = await create("checkouts", headers=headers, json={"product_id": product_id, "units": 1})
        url = checkout.get("checkout_url") or checkout.get("checkoutUrl")
        if not isinstance(url, str) or not _TEST_CHECKOUT.fullmatch(url):
            raise RuntimeError("CREEM did not return a recognized test checkout URL.")
        return url
