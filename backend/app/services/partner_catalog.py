from __future__ import annotations

import re
from typing import Optional

from app.models import PartnerRecommendation


def _has_any_term(text: str, terms: list[str]) -> bool:
    """
    Match keywords cleanly:
    - Terms starting with 're:' are treated as regex patterns (already word-bounded).
    - Short terms (<= 4 chars) require word boundaries so e.g. 'ad'/'ai'/'ux' never match 'load'/'lead'/'retail'/'email'.
    - Longer multi-char/stem terms match via substring (supports EN + FI inflections).
    """
    for term in terms:
        if term.startswith("re:"):
            if re.search(term[3:], text):
                return True
        elif len(term) <= 4:
            if re.search(rf"\b{re.escape(term)}\b", text):
                return True
        elif term in text:
            return True
    return False


def match_partner_recommendation(
    category: str,
    diagnosis_text: str,
    competitors_with_payments: int = 0,
    total_competitors: int = 0,
) -> Optional[PartnerRecommendation]:
    """
    Match an SMB improvement gap to a genuinely helpful partner tool in plain, jargon-free English.
    Returns `None` when an improvement is operational/physical/creative (e.g., packaging, in-store
    experience, menu design, service quality, local events) and does NOT need a software tool.
    """
    cat_lower = (category or "").lower()
    diag_lower = (diagnosis_text or "").lower()
    hay = f"{cat_lower} {diag_lower}".strip()

    payment_keywords = [
        "online payment",
        "online checkout",
        "pay online",
        "checkout",
        "payment",
        "subscription",
        "monthly plan",
        "recurring",
        "gift card",
        "lahjakortti",
        "membership",
        "billing",
        "prepaid",
        "booking deposit",
        "prepaid deposit",
        "online deposit",
        "verkkokauppa",
        "kassa",
        "maksu",
        "maksutavat",
        "tilaus",
        "kestotilaus",
    ]
    storefront_keywords = [
        "online store",
        "ordering page",
        "order online",
        "digital storefront",
        "sell online",
        "e-commerce store",
        "ecommerce store",
    ]
    booking_keywords = [
        "online booking",
        "book online",
        "booking",
        "appointment",
        "reservation",
        "calendar",
        "schedule appointments",
        "schedule online",
        "no-show",
        "ajanvaraus",
        "varaus",
        "varaa aika",
    ]
    website_keywords = [
        "website",
        "homepage",
        "landing page",
        "mobile site",
        "phone screen",
        "link preview",
        "preview photo",
        "og-image",
        "website redesign",
        "site redesign",
        "page speed",
        "slow site",
        "ux",
        "verkkosivu",
        "kotisivu",
    ]
    retention_keywords = [
        "email list",
        "newsletter",
        "repeat-customer email",
        "follow-up email",
        "email reminder",
        "email capture",
        "bring past customers back",
        "uutiskirje",
        "crm",
    ]
    analytics_keywords = [
        "meta pixel",
        "tiktok pixel",
        "retarget",
        "remind website visitors",
        "track which ads",
        "visitor analytics",
        "analytics",
        "ad tracking",
    ]
    monitor_keywords = [
        "competitor watch",
        "competitor monitor",
        "track competitor",
        "price watch",
        "alert when competitors",
        "boat.dev",
    ]
    ai_support_keywords = [
        "ai assistant",
        "ai chat",
        "chatbot",
        "after-hours questions",
        "automated customer replies",
        "customer concierge",
    ]

    # Non-software / offline operational topics that should NOT have a SaaS tool forced onto them
    non_software_only_hints = [
        "packaging",
        "in-store",
        "menu design",
        "store layout",
        "signage",
        "window display",
        "staff training",
        "opening hours",
        "tasting event",
        "interior",
        "atmosphere",
        "wholesale",
        "service quality",
        "customer greeting",
        "google business profile",
        "reply to reviews",
        "ask for reviews",
        "instagram reels",
        "tiktok video",
        "word of mouth",
        "local partnership",
        "bilingual menu",
    ]

    def _creem_offer() -> PartnerRecommendation:
        proof_prefix = (
            f"{competitors_with_payments} of {total_competitors} local competitors we checked already let customers pay online. "
            if total_competitors > 0 and competitors_with_payments > 0
            else "Customers increasingly expect to pay or buy gift cards online without calling or emailing. "
        )
        return PartnerRecommendation(
            partner_name="CREEM",
            category="Online Payments & Subscriptions",
            reason=(
                f"{proof_prefix}Let customers pay online, buy gift cards, or join a monthly plan in 1 click, "
                "with automatic EU VAT invoices handled for you."
            ),
            discount_offer="$10,000 fee-free online payments (Arctic Express Pass, code ARCTICEXPRESS26)",
            cta_label="Open my free CREEM store",
            cta_url="https://creem.io/claim?ref=arctic-smb-audit",
            is_featured_sponsor=True,
        )

    def _lovable_creem_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="Lovable + CREEM",
            category="Simple Online Ordering Page",
            reason=(
                "Launch a clean online ordering or gift-card page in one afternoon with instant card payments "
                "and automatic VAT invoices built right in."
            ),
            discount_offer="$10,000 fee-free online payments with CREEM (code ARCTICEXPRESS26)",
            cta_label="Build an online ordering page",
            cta_url="https://creem.io/claim?ref=arctic-smb-storefront",
            is_featured_sponsor=True,
        )

    def _booking_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="Cal.com + CREEM",
            category="Online Booking & Prepaid Deposits",
            reason=(
                "Let customers book appointments 24/7 from their phone without calling, and collect a small "
                "deposit upfront to prevent no-shows."
            ),
            discount_offer="$10,000 fee-free booking deposits with CREEM + easy booking setup",
            cta_label="Set up online booking",
            cta_url="https://cal.com/?ref=arctic-smb-audit",
            is_featured_sponsor=True,
        )

    def _framer_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="Framer",
            category="Modern Mobile-Friendly Website",
            reason=(
                "Refresh your website so it loads fast on phones, shows a crisp photo when shared on WhatsApp "
                "or Instagram, and makes your offers clear without paying an agency."
            ),
            discount_offer="1 year of Framer Pro free ($360 value, partner code NS27)",
            cta_label="Claim free year of Framer Pro",
            cta_url="https://www.framer.com/startups/?partner=NS27",
            is_featured_sponsor=True,
        )

    def _retention_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="Resend + CREEM",
            category="Repeat-Customer Emails",
            reason=(
                "Stay in touch with past customers using simple seasonal offers and friendly reminders "
                "so they come back and order again."
            ),
            discount_offer="3,000 free monthly emails + $10,000 fee-free repeat plans on CREEM",
            cta_label="Start customer emails",
            cta_url="https://resend.com/?ref=arctic-smb-audit",
            is_featured_sponsor=True,
        )

    def _analytics_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="PostHog",
            category="Website Visitor Insights",
            reason=(
                "See which ads and pages actually bring in paying customers, so you stop wasting money "
                "on promotions that do not work."
            ),
            discount_offer="$500 free analytics credits for small businesses",
            cta_label="Claim free analytics credits",
            cta_url="https://posthog.com/startups?ref=arctic-smb-audit",
            is_featured_sponsor=False,
        )

    def _boat_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="Boat.dev",
            category="Automatic 24/7 Competitor Watch",
            reason=(
                "Watch your closest local competitors automatically and get a clear alert whenever they "
                "change prices, offers, or services."
            ),
            discount_offer="Included with your €49/mo Pro plan",
            cta_label="Explore automatic competitor watch",
            cta_url="https://boat.dev/?ref=arctic-smb-audit",
            is_featured_sponsor=True,
        )

    def _verda_offer() -> PartnerRecommendation:
        return PartnerRecommendation(
            partner_name="Verda AI",
            category="24/7 Customer Question Helper",
            reason=(
                "Answer common customer questions about hours, prices, and booking automatically after hours "
                "using European privacy-first AI."
            ),
            discount_offer="€250 starter credits for small businesses",
            cta_label="Claim €250 starter credits",
            cta_url="https://verda.com/?ref=arctic-smb-audit",
            is_featured_sponsor=True,
        )

    # Pass 1: Explicit software-relevant category routing
    if _has_any_term(cat_lower, ["payment", "checkout", "subscription", "billing", "gift card"]):
        return _creem_offer()
    if _has_any_term(cat_lower, ["booking", "appointment", "calendar"]):
        return _booking_offer()
    if _has_any_term(cat_lower, ["website", "ux", "landing"]):
        return _framer_offer()
    if _has_any_term(cat_lower, ["competitor monitor", "competitor watch"]):
        return _boat_offer()
    if _has_any_term(cat_lower, ["ai", "automation"]) and _has_any_term(hay, ai_support_keywords):
        return _verda_offer()

    # Pass 2: Genuine software-gap keyword matching in the actual diagnosis
    if _has_any_term(hay, payment_keywords):
        return _creem_offer()
    if _has_any_term(hay, storefront_keywords):
        return _lovable_creem_offer()
    if _has_any_term(hay, booking_keywords):
        return _booking_offer()
    if _has_any_term(hay, retention_keywords):
        return _retention_offer()
    if _has_any_term(hay, website_keywords):
        return _framer_offer()
    if _has_any_term(hay, analytics_keywords):
        return _analytics_offer()
    if _has_any_term(hay, monitor_keywords):
        return _boat_offer()
    if _has_any_term(hay, ai_support_keywords):
        return _verda_offer()

    # If the improvement is physical, operational, creative, or doesn't need a SaaS tool -> return None!
    if _has_any_term(hay, non_software_only_hints):
        return None
    return None
