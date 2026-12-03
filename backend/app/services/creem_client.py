from __future__ import annotations

import asyncio
import hashlib
import hmac
import re
import uuid
from typing import Any, Optional

import httpx

from app.config import Settings
from app.models import CreemCheckoutResponse, FullAuditReport

SANDBOX_API_BASE = "https://test-api.creem.io/v1"


def _mask_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 12:
        return f"{key[:4]}...{key[-2:]}"
    return f"{key[:14]}...{key[-4:]}"


def _build_claim_url(claim_url_raw: Any, claim_token_raw: Any) -> tuple[Optional[str], str, Optional[str]]:
    """
    Normalize CREEM sandbox claim fields:
    CREEM returns `claimUrl: "https://creem.io/claim"` and `claimToken: "creem_claim_..."`.
    Returns (full_claim_url, claim_portal_url, claim_token).
    """
    portal_url = str(claim_url_raw or "https://creem.io/claim").strip() or "https://creem.io/claim"
    if not portal_url.startswith("http"):
        portal_url = "https://creem.io/claim"

    token = str(claim_token_raw or "").strip() or None
    if token and token.startswith("http"):
        return token, "https://creem.io/claim", None
    if token:
        sep = "&" if "?" in portal_url else "?"
        full_url = portal_url if "token=" in portal_url else f"{portal_url}{sep}token={token}"
        return full_url, portal_url, token
    return portal_url, portal_url, None


def _infer_smb_starter_offer(
    report: FullAuditReport,
    product_name: Optional[str] = None,
    product_description: Optional[str] = None,
    price_eur: Optional[float] = None,
    billing_type: Optional[str] = None,
) -> dict[str, Any]:
    """
    Derive the SMB's #1 recommended starter product or subscription from audit telemetry,
    business profile, and top improvement card.
    """
    telemetry = report.engine_telemetry or {}
    profile = report.profile
    biz = (profile.business_name or "SMB Store").strip()
    industry = (profile.industry or "").lower()
    biz_model = (profile.business_model or "").lower()
    offerings = [o.strip() for o in (profile.core_offerings or []) if o and o.strip()]
    top_card = report.improvements[0] if report.improvements else None
    top_text = f"{top_card.title if top_card else ''} {top_card.diagnosis or '' if top_card else ''} {industry} {biz_model}".lower()

    # Check if research_orchestrator placed structured starter product hints in engine_telemetry
    suggested_obj = telemetry.get("suggested_starter_product")
    if not isinstance(suggested_obj, dict):
        suggested_obj = {}

    tel_name = (
        suggested_obj.get("name")
        or telemetry.get("suggested_starter_product_name")
        or telemetry.get("starter_product_name")
    )
    tel_desc = (
        suggested_obj.get("description")
        or telemetry.get("suggested_starter_product_description")
    )
    tel_price = (
        suggested_obj.get("price_eur")
        or suggested_obj.get("price")
        or telemetry.get("suggested_starter_product_price_eur")
        or telemetry.get("starter_product_price_eur")
    )
    tel_billing = (
        suggested_obj.get("billing_type")
        or telemetry.get("suggested_starter_billing_type")
        or telemetry.get("starter_billing_type")
    )

    # Determine whether recurring subscription or one-time starter/deposit fits best
    subscription_signals = [
        "subscription",
        "recurring",
        "membership",
        "monthly",
        "roastery",
        "coffee",
        "tea",
        "bakery",
        "box",
        "club",
        "saas",
        "fitness",
        "gym",
        "pilates",
        "yoga",
        "retainer",
        "coaching",
        "tilaus",
        "kestotilaus",
    ]
    service_booking_signals = [
        "salon",
        "barber",
        "hair",
        "beauty",
        "spa",
        "clinic",
        "dental",
        "dentist",
        "physio",
        "massage",
        "studio",
        "agency",
        "consulting",
        "repair",
        "cleaning",
        "photographer",
        "kampaamo",
        "klinikka",
        "hoitola",
    ]

    inferred_billing = str(billing_type or tel_billing or "").strip().lower()
    if inferred_billing in ("recurring", "subscription", "monthly"):
        chosen_billing = "recurring"
    elif inferred_billing in ("onetime", "one_time", "one-time", "single"):
        chosen_billing = "onetime"
    elif any(k in top_text for k in subscription_signals) and not any(k in industry for k in service_booking_signals):
        chosen_billing = "recurring"
    else:
        chosen_billing = "onetime"

    # Determine price (EUR)
    chosen_price_eur: float = 0.0
    for candidate in (price_eur, tel_price):
        if candidate is not None:
            try:
                val = float(candidate)
                if val > 0:
                    chosen_price_eur = val
                    break
            except (TypeError, ValueError):
                pass

    if chosen_price_eur <= 0:
        # Try to extract a sensible EUR figure from profile pricing_summary if visible
        price_match = re.search(r"(?:€|eur\s*)(\d{1,4})(?:[.,]\d{1,2})?", (profile.pricing_summary or "").lower())
        if price_match:
            extracted = float(price_match.group(1))
            if 9 <= extracted <= 500:
                chosen_price_eur = extracted

    if chosen_price_eur <= 0:
        if chosen_billing == "recurring":
            chosen_price_eur = 29.0 if any(k in industry for k in ["coffee", "roastery", "food", "bakery", "tea"]) else 49.0
        else:
            chosen_price_eur = 59.0 if any(k in industry for k in service_booking_signals) else 49.0

    # Clamp to safe CREEM limits (€5 – €9,999)
    chosen_price_eur = max(5.0, min(9999.0, round(chosen_price_eur, 2)))
    price_cents = int(round(chosen_price_eur * 100))

    # Determine product name
    if product_name and product_name.strip():
        chosen_name = product_name.strip()
    elif tel_name and str(tel_name).strip():
        chosen_name = str(tel_name).strip()
    elif chosen_billing == "recurring":
        if any(k in industry for k in ["coffee", "roastery", "tea"]):
            chosen_name = f"{biz} Monthly Roaster's Subscription"
        elif any(k in industry for k in ["gym", "fitness", "yoga", "pilates"]):
            chosen_name = f"{biz} Monthly Unlimited Membership"
        elif any(k in industry for k in ["saas", "software", "agency"]):
            chosen_name = f"{biz} Monthly Growth Retainer"
        else:
            chosen_name = f"{biz} Monthly VIP Club Subscription"
    else:
        if any(k in industry for k in service_booking_signals):
            chosen_name = f"{biz} Prepaid Booking & Starter Package"
        elif offerings:
            first_offering = offerings[0][:42].strip()
            chosen_name = f"{biz} — {first_offering} (Online Checkout)"
        else:
            chosen_name = f"{biz} Starter Online Package"

    chosen_name = chosen_name[:96].strip()

    # Determine description
    if product_description and product_description.strip():
        chosen_desc = product_description.strip()
    elif tel_desc and str(tel_desc).strip():
        chosen_desc = str(tel_desc).strip()
    elif chosen_billing == "recurring":
        chosen_desc = (
            f"Monthly customer plan for {biz} ({profile.industry}) so regulars can sign up online in 1 click, "
            "with automatic EU VAT invoices handled by CREEM."
        )
    else:
        chosen_desc = (
            f"Online starter offer for {biz} ({profile.industry}) so customers can pay or book online right away, "
            "with automatic EU VAT invoices handled by CREEM."
        )
    chosen_desc = chosen_desc[:380].strip()

    missing_online_payments = telemetry.get("missing_online_payments")
    if missing_online_payments is None:
        missing_online_payments = not bool(profile.tech_signals and profile.tech_signals.has_online_checkout)

    return {
        "name": chosen_name,
        "description": chosen_desc,
        "price_eur": chosen_price_eur,
        "price_cents": price_cents,
        "billing_type": chosen_billing,
        "billing_period": "every-month" if chosen_billing == "recurring" else "once",
        "missing_online_payments": bool(missing_online_payments),
    }


class CreemPaymentService:
    """
    Two-Sided CREEM Integration supporting:
      Side A (Our Platform Monetization):
        - Keyless zero-signup sandbox creation (POST /v1/sandboxes) + claim token handoff
        - Programmatic product provisioning (€29 Full Audit Unlock + €49/mo 24/7 Tracking)
        - Hosted checkout sessions (POST /v1/checkouts) + HMAC-SHA256 webhook verification
      Side B (Autonomous SMB Store Provisioning — CREEM Signature Agentic Move):
        - When an audit finds an SMB missing online payments or subscriptions, our agent
          calls POST /v1/sandboxes to open a BRAND-NEW CREEM store for THAT SMB,
          creates their #1 recommended starter product/subscription inside THEIR store,
          generates a live working customer checkout URL, and returns their personal
          creem.io/claim takeover link + $10,000 fee-free Arctic Express pass!
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.api_base = settings.creem_api_base.rstrip("/")
        self.api_key = settings.creem_api_key.strip()
        self.audit_product_id = settings.creem_audit_product_id.strip()
        self.sub_product_id = settings.creem_subscription_product_id.strip()
        self.store_id: Optional[str] = None
        self.claim_token: Optional[str] = None
        self.claim_url: Optional[str] = None
        self.expires_at: Optional[str] = None
        self.sandbox_bootstrapped: bool = False

        # Idempotent cache & per-job locks for Side B (SMB store provisioning)
        self._provisioned_stores: dict[str, dict[str, Any]] = {}
        self._provision_locks: dict[str, asyncio.Lock] = {}

    @property
    def is_live(self) -> bool:
        return self.api_base == "https://api.creem.io/v1"

    @property
    def provisioned_store_ids(self) -> list[str]:
        return list(self._provisioned_stores.keys())

    def get_provisioned_smb_store(self, job_id: str) -> Optional[dict[str, Any]]:
        cached = self._provisioned_stores.get(job_id)
        if not cached:
            return None
        return {**cached, "cached": True}

    def _headers(self, api_key: Optional[str] = None) -> dict[str, str]:
        return {
            "x-api-key": (api_key or self.api_key).strip(),
            "Content-Type": "application/json",
            "User-Agent": "arctic-smb-audit/1.0",
        }

    async def _post_sandbox_with_retry(
        self,
        client: httpx.AsyncClient,
        api_base: Optional[str] = None,
    ) -> tuple[Optional[dict[str, Any]], Optional[str]]:
        """
        POST /v1/sandboxes with clean retry on transient 429 rate-limits or 5xx.
        Returns (data_dict, error_reason).
        """
        base = (api_base or self.api_base).rstrip("/")
        last_err: Optional[str] = None
        for attempt in range(2):
            try:
                resp = await client.post(
                    f"{base}/sandboxes",
                    headers={"User-Agent": "arctic-smb-audit/1.0"},
                )
                if resp.status_code in (200, 201):
                    data = resp.json()
                    if isinstance(data, dict):
                        return data, None
                    last_err = "Unexpected non-JSON-object response from CREEM sandbox endpoint"
                elif resp.status_code == 429:
                    last_err = "CREEM sandbox rate limit reached (HTTP 429)"
                    if attempt == 0:
                        retry_after = resp.headers.get("retry-after")
                        delay = 1.5
                        if retry_after:
                            try:
                                delay = min(3.0, max(0.5, float(retry_after)))
                            except ValueError:
                                pass
                        await asyncio.sleep(delay)
                        continue
                else:
                    last_err = f"CREEM sandbox HTTP {resp.status_code}: {resp.text[:160]}"
                    if resp.status_code >= 500 and attempt == 0:
                        await asyncio.sleep(1.0)
                        continue
            except httpx.TimeoutException:
                last_err = "CREEM sandbox request timed out"
                if attempt == 0:
                    await asyncio.sleep(0.8)
                    continue
            except Exception as exc:
                last_err = f"CREEM sandbox network error: {exc}"
                break
        return None, last_err

    async def ensure_sandbox_and_products(self) -> None:
        """Bootstrap an ephemeral CREEM sandbox + products automatically if keys/products are not preconfigured."""
        async with httpx.AsyncClient(timeout=15.0) as client:
            if not self.api_key:
                data, _ = await self._post_sandbox_with_retry(client)
                if data:
                    self.api_key = str(
                        data.get("api_key")
                        or data.get("apiKey")
                        or data.get("key")
                        or ""
                    ).strip()
                    self.store_id = str(data.get("storeId") or data.get("store_id") or "").strip() or None
                    self.expires_at = str(data.get("expiresAt") or data.get("expires_at") or "").strip() or None
                    full_claim, _, token = _build_claim_url(
                        data.get("claimUrl") or data.get("claim_url"),
                        data.get("claimToken") or data.get("claim_token"),
                    )
                    self.claim_token = token
                    self.claim_url = full_claim
                    self.sandbox_bootstrapped = bool(self.api_key)

            if not self.api_key:
                return

            # Reuse existing products if already created in this store
            if not self.audit_product_id or not self.sub_product_id:
                try:
                    p_resp = await client.get(f"{self.api_base}/products/search", headers=self._headers())
                    if p_resp.status_code == 200:
                        body = p_resp.json()
                        items = body.get("items") or body.get("products") or []
                        for item in items:
                            pid = str(item.get("id") or "")
                            billing_type = str(item.get("billing_type") or item.get("billingType") or "").lower()
                            if self.is_live:
                                monthly = billing_type in ("subscription", "recurring")
                                expected_price = 4900 if monthly else 2900
                                if (item.get("price") != expected_price or item.get("currency") != "EUR"
                                        or item.get("name") not in (
                                            "Full Business Growth Plan", "24/7 Competitor Watch & Personal Business Advisor",
                                            "Daily Competitor Watch & Personal Business Advisor")
                                        or (monthly and item.get("billing_period") != "every-month")):
                                    continue
                            if not self.audit_product_id and billing_type in ("onetime", "one_time", "single", ""):
                                self.audit_product_id = pid
                            elif not self.sub_product_id and billing_type in ("recurring", "subscription"):
                                self.sub_product_id = pid
                except Exception:
                    pass

            # Create missing products on the fly
            if not self.audit_product_id:
                self.audit_product_id = await self._create_product(
                    client,
                    name="Full Business Growth Plan",
                    description="Unlock all 5 tailored ways to win more customers, full local competitor comparison, recent competitor moves, and partner discounts.",
                    price_cents=2900,
                    billing_type="onetime",
                )

            if not self.sub_product_id:
                self.sub_product_id = await self._create_product(
                    client,
                    name="Daily Competitor Watch & Personal Business Advisor",
                    description="Daily checks for competitor changes and advice tailored to your business.",
                    price_cents=4900,
                    billing_type="recurring",
                    billing_period="every-month",
                )

    async def _create_product(
        self,
        client: httpx.AsyncClient,
        name: str,
        description: str,
        price_cents: int,
        billing_type: str,
        billing_period: Optional[str] = None,
        api_key: Optional[str] = None,
        api_base: Optional[str] = None,
    ) -> str:
        base = (api_base or self.api_base).rstrip("/")
        payload: dict[str, Any] = {
            "name": name,
            "description": description,
            "price": price_cents,
            "currency": "EUR",
            "billing_type": billing_type,
        }
        if billing_type == "recurring":
            payload["billing_period"] = billing_period or "every-month"
        elif billing_period and billing_period != "once":
            payload["billing_period"] = billing_period

        try:
            resp = await client.post(
                f"{base}/products",
                headers=self._headers(api_key),
                json=payload,
            )
            if resp.status_code in (200, 201):
                data = resp.json()
                return str(data.get("id") or "")
        except Exception:
            pass
        return ""

    async def create_checkout(
        self,
        job_id: str,
        plan: str,
        customer_email: Optional[str] = None,
    ) -> CreemCheckoutResponse:
        await self.ensure_sandbox_and_products()

        is_sub = plan == "realtime_tracking"
        product_id = self.sub_product_id if is_sub else self.audit_product_id
        price_label = "€49 / month" if is_sub else "€29 one-time"
        success_url = (
            f"{self.settings.app_base_url.rstrip('/')}/?job_id={job_id}&unlocked=1&plan={plan}"
        )

        if self.api_key and product_id:
            payload: dict[str, Any] = {
                "product_id": product_id,
                "request_id": f"{job_id}-{plan}-{uuid.uuid4().hex[:8]}",
                "units": 1,
                "success_url": success_url,
                "metadata": {
                    "job_id": job_id,
                    "plan": plan,
                    "source": "arctic-smb-audit",
                },
            }
            if customer_email:
                payload["customer"] = {"email": customer_email}

            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.post(
                        f"{self.api_base}/checkouts",
                        headers=self._headers(),
                        json=payload,
                    )
                    if resp.status_code in (200, 201):
                        data = resp.json()
                        checkout_url = str(data.get("checkout_url") or data.get("checkoutUrl") or "")
                        checkout_id = str(data.get("id") or f"chk_{uuid.uuid4().hex[:10]}")
                        if checkout_url and (data.get("id") or not self.is_live):
                            return CreemCheckoutResponse(
                                checkout_url=checkout_url,
                                checkout_id=checkout_id,
                                plan=plan,
                                price_label=price_label,
                                sandbox_mode=("test-api" in self.api_base or self.api_key.startswith("creem_test_")),
                                claim_url=self.claim_url,
                            )
            except Exception:
                pass

        # Safe fallback simulated checkout redirect if CREEM API is unreachable offline
        fallback_id = f"chk_local_{uuid.uuid4().hex[:10]}"
        return CreemCheckoutResponse(
            checkout_url=f"{success_url}&checkout_id={fallback_id}&mode=sandbox_fallback",
            checkout_id=fallback_id,
            plan=plan,
            price_label=price_label,
            sandbox_mode=True,
            claim_url=self.claim_url,
        )

    async def provision_smb_store(
        self,
        job_id: str,
        report: FullAuditReport,
        product_name: Optional[str] = None,
        product_description: Optional[str] = None,
        price_eur: Optional[float] = None,
        billing_type: Optional[str] = None,
        customer_email: Optional[str] = None,
        force_new: bool = False,
    ) -> dict[str, Any]:
        """
        KILLER TWO-SIDED CREEM FEATURE:
        Autonomously opens a BRAND-NEW CREEM store for the audited SMB (`POST /v1/sandboxes`),
        creates their #1 recommended starter product/subscription inside THEIR brand-new store,
        generates a live working hosted test checkout URL for their customers to pay them,
        and returns their personal `creem.io/claim` takeover link + $10,000 fee-free Arctic Express pass.

        Idempotent per `job_id` (concurrent double-clicks share a lock and reuse the provisioned store).
        """
        lock = self._provision_locks.setdefault(job_id, asyncio.Lock())
        async with lock:
            if not force_new and job_id in self._provisioned_stores:
                cached = self._provisioned_stores[job_id]
                if cached.get("provisioned_live"):
                    return {**cached, "cached": True}

            offer = _infer_smb_starter_offer(
                report=report,
                product_name=product_name,
                product_description=product_description,
                price_eur=price_eur,
                billing_type=billing_type,
            )

            business_name = report.profile.business_name
            website_url = report.profile.website_url
            price_cents = offer["price_cents"]
            chosen_billing = offer["billing_type"]
            price_label = (
                f"€{offer['price_eur']:.0f} / month"
                if chosen_billing == "recurring"
                else f"€{offer['price_eur']:.0f} one-time"
            )
            success_url = (
                f"{self.settings.app_base_url.rstrip('/')}/?job_id={job_id}&smb_store_checkout=1"
            )

            fallback_reason: Optional[str] = None
            smb_api_key = ""
            store_id = ""
            expires_at: Optional[str] = None
            claim_url: Optional[str] = "https://creem.io/claim"
            claim_portal_url = "https://creem.io/claim"
            claim_token: Optional[str] = None
            product_id = ""
            checkout_id = ""
            checkout_url = ""
            checkout_status = "pending"

            async with httpx.AsyncClient(timeout=18.0) as client:
                # Step 1: Open a brand-new CREEM store for THIS SMB (always pinned to SANDBOX_API_BASE!)
                sandbox_data, sandbox_err = await self._post_sandbox_with_retry(client, api_base=SANDBOX_API_BASE)
                if sandbox_data:
                    smb_api_key = str(
                        sandbox_data.get("apiKey")
                        or sandbox_data.get("api_key")
                        or sandbox_data.get("key")
                        or ""
                    ).strip()
                    store_id = str(
                        sandbox_data.get("storeId")
                        or sandbox_data.get("store_id")
                        or sandbox_data.get("id")
                        or ""
                    ).strip()
                    expires_at = (
                        str(sandbox_data.get("expiresAt") or sandbox_data.get("expires_at") or "").strip() or None
                    )
                    claim_url, claim_portal_url, claim_token = _build_claim_url(
                        sandbox_data.get("claimUrl") or sandbox_data.get("claim_url"),
                        sandbox_data.get("claimToken") or sandbox_data.get("claim_token"),
                    )
                    if not smb_api_key:
                        fallback_reason = "CREEM sandbox response missing apiKey"
                else:
                    fallback_reason = sandbox_err or "Unable to reach CREEM sandbox API"

                # Step 2: Programmatically create the SMB's #1 starter product/subscription inside THEIR new store
                if smb_api_key:
                    product_id = await self._create_product(
                        client=client,
                        name=offer["name"],
                        description=offer["description"],
                        price_cents=price_cents,
                        billing_type=chosen_billing,
                        billing_period=offer["billing_period"],
                        api_key=smb_api_key,
                        api_base=SANDBOX_API_BASE,
                    )
                    # Fallback from recurring -> onetime if recurring rejected for any reason
                    if not product_id and chosen_billing == "recurring":
                        chosen_billing = "onetime"
                        offer["billing_type"] = "onetime"
                        offer["billing_period"] = "once"
                        price_label = f"€{offer['price_eur']:.0f} one-time"
                        product_id = await self._create_product(
                            client=client,
                            name=offer["name"],
                            description=offer["description"],
                            price_cents=price_cents,
                            billing_type="onetime",
                            api_key=smb_api_key,
                            api_base=SANDBOX_API_BASE,
                        )
                    if not product_id:
                        fallback_reason = "CREEM store opened, but product creation returned no product ID"

                # Step 3: Generate a live working hosted checkout URL for the SMB's own customers
                if smb_api_key and product_id:
                    chk_payload: dict[str, Any] = {
                        "product_id": product_id,
                        "request_id": f"smb-{job_id}-{uuid.uuid4().hex[:8]}",
                        "units": 1,
                        "success_url": success_url,
                        "metadata": {
                            "job_id": job_id,
                            "business_name": business_name[:64],
                            "website_url": website_url[:120],
                            "provisioned_for_smb": "true",
                            "source": "arctic-smb-audit-agent",
                        },
                    }
                    if customer_email:
                        chk_payload["customer"] = {"email": customer_email}

                    try:
                        chk_resp = await client.post(
                            f"{SANDBOX_API_BASE}/checkouts",
                            headers=self._headers(smb_api_key),
                            json=chk_payload,
                        )
                        if chk_resp.status_code in (200, 201):
                            chk_data = chk_resp.json()
                            checkout_id = str(chk_data.get("id") or f"ch_{uuid.uuid4().hex[:10]}")
                            checkout_url = str(
                                chk_data.get("checkout_url") or chk_data.get("checkoutUrl") or ""
                            )
                            checkout_status = str(chk_data.get("status") or "pending")
                        else:
                            fallback_reason = f"CREEM checkout HTTP {chk_resp.status_code}: {chk_resp.text[:140]}"
                    except Exception as exc:
                        fallback_reason = f"CREEM checkout error: {exc}"

            provisioned_live = bool(smb_api_key and product_id and checkout_url)

            if not store_id:
                store_id = f"sto_fallback_{uuid.uuid4().hex[:10]}"
            if not product_id:
                product_id = f"prod_fallback_{uuid.uuid4().hex[:10]}"
            if not checkout_id:
                checkout_id = f"ch_fallback_{uuid.uuid4().hex[:10]}"
            if not checkout_url:
                checkout_url = f"{success_url}&checkout_id={checkout_id}&mode=sandbox_fallback"

            result: dict[str, Any] = {
                "job_id": job_id,
                "business_name": business_name,
                "website_url": website_url,
                "missing_online_payments": offer["missing_online_payments"],
                "provisioned_live": provisioned_live,
                "fallback_reason": None if provisioned_live else fallback_reason,
                "cached": False,
                "store_id": store_id,
                "api_key_preview": _mask_key(smb_api_key) if smb_api_key else "unavailable_in_fallback",
                "sandbox_mode": True,
                "expires_at": expires_at,
                "claim_url": claim_url,
                "claim_portal_url": claim_portal_url,
                "claim_token": claim_token,
                "arctic_express_perk": (
                    "$10,000 fee-free online payments (CREEM Arctic Express Pass, code ARCTICEXPRESS26 "
                    "at creem.io/arctic-express-26). No signup needed to preview, claim full ownership anytime at creem.io/claim."
                ),
                "product": {
                    "id": product_id,
                    "name": offer["name"],
                    "description": offer["description"],
                    "price_eur": offer["price_eur"],
                    "price_cents": price_cents,
                    "currency": "EUR",
                    "billing_type": chosen_billing,
                    "billing_period": offer["billing_period"],
                    "price_label": price_label,
                },
                "checkout": {
                    "id": checkout_id,
                    "checkout_url": checkout_url,
                    "status": checkout_status,
                    "mode": "test" if provisioned_live else "fallback",
                },
                "customer_checkout_url": checkout_url,
                "next_steps": [
                    f"Preview how your customers will pay online right now: {checkout_url}",
                    (
                        f"Claim full ownership of your new store ({store_id}) at {claim_portal_url} "
                        "to activate $10,000 fee-free processing with code ARCTICEXPRESS26"
                    ),
                    f"Share or add this payment link on {website_url} and your social bio to start accepting online orders today",
                ],
            }

            # Cache live provisions so double-clicking never creates duplicate CREEM stores
            if provisioned_live:
                self._provisioned_stores[job_id] = result

            return result

    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool:
        secret = self.settings.creem_webhook_secret.strip()
        if not secret:
            return not self.is_live
        expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature.strip())
