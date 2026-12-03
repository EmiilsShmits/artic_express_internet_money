from __future__ import annotations

import json
import re
import time
from typing import Any
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.models import SiteTechSignals
from app.services.seo_signals import extract_page_seo_metrics, suppress_spa_false_seo_issues

SOCIAL_ONLY_DOMAINS: dict[str, str] = {
    "instagram.com": "instagram",
    "facebook.com": "facebook",
    "fb.com": "facebook",
    "tiktok.com": "tiktok",
    "linkedin.com": "linkedin",
    "linktr.ee": "linktree",
    "bio.site": "linktree",
    "beacons.ai": "linktree",
    "x.com": "x",
    "twitter.com": "x",
}

PAYMENT_PATTERNS: dict[str, list[str]] = {
    "CREEM": ["creem.io", "checkout.creem"],
    "Stripe": ["js.stripe.com", "checkout.stripe.com", "stripe.com/pay", "stripe.com"],
    "Shopify": ["cdn.shopify.com", "myshopify.com", "shopify-payment", "shop.app/pay"],
    "WooCommerce": ["woocommerce", "wc-ajax", "wp-content/plugins/woocommerce"],
    "Klarna": ["klarna.com", "klarnacdn", "klarna checkout", "klarna"],
    "PayPal": ["paypal.com/sdk", "paypalobjects.com", "paypal"],
    "Square": ["squareup.com", "square.site"],
    "Adyen": ["adyen.com", "checkoutshopper"],
    "Paddle": ["paddle.com", "cdn.paddle.com"],
    "Paytrail": ["paytrail.com", "checkout.fi", "paytrail"],
    "MobilePay": ["mobilepay.fi", "mobilepay.dk", "mobilepay", "vipps"],
    "Visma Pay": ["vismapay", "payform.bambora"],
    "Svea": ["svea.com", "svea payments", "svea maksut"],
    "Walley": ["walley.fi", "walley.se", "collector bank"],
    "Nets": ["nets.eu", "netaxept"],
    "Holvi": ["holvi.com/shop"],
    "MyCashflow": ["mycashflow.fi", "mycashflow"],
    "Vilkas": ["vilkas.fi", "epages"],
    "Finqu": ["finqu.com", "finqu"],
    "Johku": ["johku.com", "johku"],
    "SumUp": ["sumup.com", "sumupstore"],
}

# Patterns that only match safely in raw HTML (avoiding false positives from plain text mentions)
HTML_ONLY_PAYMENT_KEYS = {"Stripe", "PayPal", "Klarna"}

BOOKING_PATTERNS = [
    "calendly.com",
    "cal.com",
    "timma.fi",
    "vello.fi",
    "slotti.fi",
    "varaaheti",
    "avoinna24",
    "booksalon.fi",
    "booksalon.com",
    "johku.com",
    "booksy.com",
    "fresha.com",
    "treatwell",
    "opentable.com",
    "tableonline.fi",
    "quandoo",
    "acuityscheduling",
    "setmore.com",
    "simplybook",
    "vagaro.com",
    "mindbodyonline",
    "phorest.com",
    "bokadirekt.se",
    "varaa aika",
    "ajanvaraus",
    "nettiajanvaraus",
    "pöytävaraus",
    "varaa pöytä",
    "varaa hoito",
    "varaa konsultaatio",
    "book now",
    "book online",
    "book appointment",
    "book a table",
    "schedule a call",
    "boka tid",
]

CMS_PATTERNS: dict[str, list[str]] = {
    "Shopify": ["cdn.shopify.com", "shopify.theme", "myshopify.com"],
    "WordPress": ["wp-content/", "wp-includes/"],
    "WooCommerce": ["woocommerce", "wc-blocks"],
    "Webflow": ["webflow.com", "w-nav", "data-wf-site"],
    "Wix": ["static.wixstatic.com", "wix.com"],
    "Squarespace": ["static1.squarespace.com", "squarespace.com"],
    "Framer": ["framerusercontent.com", "framer.com"],
    "Next.js": ["/_next/static", "__NEXT_DATA__"],
    "Lovable": ["lovable.app", "lovableproject"],
    "MyCashflow": ["mycashflow"],
    "Finqu": ["finqu"],
}

CHECKOUT_PATH_HINTS = [
    "/cart",
    "/checkout",
    "/ostoskori",
    "/kassa",
    "/verkkokauppa",
    "/shop",
    "/store",
    "/kauppa",
    "/collections/",
    "/products/",
    "/tuotteet/",
    "/tuote/",
    "/webshop",
    "/nettbutikk",
    "/webbshop",
    "/lahjakortti",
    "/gift-card",
]

CHECKOUT_PHRASES = [
    "add to cart",
    "add to bag",
    "proceed to checkout",
    "shopping cart",
    "lisää ostoskoriin",
    "lisää koriin",
    "siirry kassalle",
    "kassalle",
    "ostoskori",
    "verkkokauppa",
    "buy now",
    "shop now",
    "order online",
    "osta nyt",
    "osta verkosta",
    "tilaa nyt",
    "tilaa kotiin",
    "tilaa verkosta",
    "kestotilaus",
    "jatkuva tilaus",
    "kahvitilaus",
    "maksutavat",
    "start free trial",
    "subscribe now",
    "subscribe & save",
    "lägg i varukorg",
    "handla online",
    "beställ online",
    "handlekurv",
]

SUBSCRIPTION_PHRASES = [
    "kestotilaus",
    "jatkuva tilaus",
    "kuukausitilaus",
    "kahvitilaus",
    "tilausjakso",
    "subscribe & save",
    "monthly subscription",
    "coffee subscription",
    "recurring",
    "membership",
    "jäsenyys",
    "prenumeration",
    "prenumerera",
    "abonnement",
]

NEWSLETTER_PHRASES = [
    'type="email"',
    "type='email'",
    "newsletter",
    "uutiskirje",
    "tilaa uutiskirje",
    "liity postituslistalle",
    "mailchimp",
    "klaviyo",
    "hubspot",
    "convertkit",
    "brevo",
    "omnisend",
    "activecampaign",
    "nyhetsbrev",
]

PRICING_LINK_KEYWORDS = [
    "pricing",
    "hinnasto",
    "hinnat",
    "prices",
    "plans",
    "paketit",
    "palveluhinnasto",
    "priser",
    "rates",
    "packages",
]

FINNISH_MARKERS = [
    "verkkokauppa",
    "yhteystiedot",
    "ostoskori",
    "hinnasto",
    "ajanvaraus",
    "etusivu",
    "palvelut",
    "tuotteet",
    "tietosuoja",
    "toimitusehdot",
    "helsinki",
    "suomi",
]

PRICE_RE = re.compile(r"(?:€\s?\d{1,5}(?:[.,]\d{1,2})?|\d{1,5}(?:[.,]\d{1,2})?\s?(?:€|eur\b|kr\b))", re.I)


def normalize_url(raw: str) -> str:
    raw = raw.strip()
    if not raw:
        return ""
    if raw.startswith("@"):
        return f"https://instagram.com/{raw.lstrip('@')}"
    if not raw.startswith(("http://", "https://")):
        return f"https://{raw}"
    return raw


def extract_domain(raw: str) -> str:
    url = normalize_url(raw)
    if not url:
        return ""
    parsed = urlparse(url)
    host = parsed.netloc.lower().split(":")[0]
    return host[4:] if host.startswith("www.") else host


def is_social_only_url(raw: str) -> bool:
    domain = extract_domain(raw)
    return any(domain == sd or domain.endswith(f".{sd}") for sd in SOCIAL_ONLY_DOMAINS)


def social_platform_for_url(raw: str) -> str:
    domain = extract_domain(raw)
    for sd, plat in SOCIAL_ONLY_DOMAINS.items():
        if domain == sd or domain.endswith(f".{sd}"):
            return plat
    return ""


def _extract_schema_types(soup: BeautifulSoup) -> list[str]:
    types: list[str] = []
    for script in soup.find_all("script", attrs={"type": re.compile("ld\\+json", re.I)}):
        raw_txt = script.string or script.get_text() or ""
        if not raw_txt.strip():
            continue
        try:
            data = json.loads(raw_txt)
        except Exception:
            continue
        items = data if isinstance(data, list) else [data]
        for obj in items:
            if not isinstance(obj, dict):
                continue
            graph = obj.get("@graph")
            if isinstance(graph, list):
                items.extend(g for g in graph if isinstance(g, dict))
            t = obj.get("@type")
            if isinstance(t, str) and t not in types:
                types.append(t)
            elif isinstance(t, list):
                for sub in t:
                    if isinstance(sub, str) and sub not in types:
                        types.append(sub)
    return types[:12]


def _detect_language(url: str, text_lower: str) -> str:
    domain = extract_domain(url)
    fi_hits = sum(1 for m in FINNISH_MARKERS if m in text_lower)
    if domain.endswith(".fi") or fi_hits >= 2:
        return "fi"
    if domain.endswith(".se") or "varukorg" in text_lower or "kontakt" in text_lower and "sverige" in text_lower:
        return "sv"
    if domain.endswith(".no"):
        return "no"
    if domain.endswith(".dk"):
        return "da"
    return "en"


def _has_non_newsletter_tilaus(text_lower: str) -> bool:
    """Detect Finnish 'tilaus' (order/subscription) while ignoring 'uutiskirjeen tilaus' / 'tilaa uutiskirje'."""
    cleaned = re.sub(r"uutiskirje\w*\s+tilau\w*|tilaa\w*\s+uutiskirje\w*", " ", text_lower)
    return any(
        kw in cleaned
        for kw in ("kestotilaus", "jatkuva tilaus", "kahvitilaus", "tilaa verkosta", "tilaa kotiin", "tilaa nyt", "tee tilaus")
    )


async def inspect_site_signals_detailed(raw_url: str) -> tuple[SiteTechSignals, dict[str, Any]]:
    """
    Deterministically inspect live HTML for checkout, analytics, booking, SEO, social links,
    plus extended telemetry metadata (SPA word count, JSON-LD @type, subscriptions, language).
    """
    url = normalize_url(raw_url)
    signals = SiteTechSignals(url=url, has_ssl=url.startswith("https://"))
    meta: dict[str, Any] = {
        "is_social_only": False,
        "raw_html_words": 0,
        "markdown_words": 0,
        "js_only_spa": False,
        "has_subscriptions": False,
        "detected_language": _detect_language(url, ""),
        "schema_types": [],
        "has_tel_link": False,
        "has_google_maps": False,
        "http_status": None,
        "response_time_ms": None,
        "seo_audit": {},
        "merged_from_keenable_md": False,
    }

    if not url:
        signals.reachable = False
        return signals, meta

    # Social-only SMB edge case: never scrape instagram.com/facebook.com's own pixels/checkout!
    if is_social_only_url(url):
        plat = social_platform_for_url(url)
        meta["is_social_only"] = True
        signals.reachable = True
        signals.has_ssl = url.startswith("https://")
        signals.has_online_checkout = False
        if plat:
            signals.social_links = {plat: url}
        return signals, meta

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "fi-FI,fi;q=0.9,en-US;q=0.8,en;q=0.7",
    }

    html = ""
    resp_headers: dict[str, str] = {}
    final_url = url
    t_req = time.perf_counter()
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=6.5, headers=headers) as client:
            resp = await client.get(url)
            meta["response_time_ms"] = int((time.perf_counter() - t_req) * 1000)
            meta["http_status"] = resp.status_code
            final_url = str(resp.url)
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            signals.has_ssl = final_url.startswith("https://")
            if resp.status_code >= 400 and resp.status_code != 403:
                signals.reachable = False
                return signals, meta
            # Cloudflare/bot-wall 403 may return challenge page; let Keenable markdown enrich later
            if resp.status_code == 403:
                signals.reachable = False
                return signals, meta
            html = resp.text[:400_000]
    except Exception:
        # Try plain HTTP fallback if HTTPS failed
        if url.startswith("https://"):
            try:
                http_url = "http://" + url[len("https://") :]
                t_req = time.perf_counter()
                async with httpx.AsyncClient(follow_redirects=True, timeout=5.0, headers=headers) as client:
                    resp = await client.get(http_url)
                    meta["response_time_ms"] = int((time.perf_counter() - t_req) * 1000)
                    meta["http_status"] = resp.status_code
                    if resp.status_code < 400:
                        final_url = str(resp.url)
                        resp_headers = {k.lower(): v for k, v in resp.headers.items()}
                        signals.has_ssl = final_url.startswith("https://")
                        html = resp.text[:400_000]
                    else:
                        signals.reachable = False
                        return signals, meta
            except Exception:
                signals.reachable = False
                return signals, meta
        else:
            signals.reachable = False
            return signals, meta

    lower = html.lower()
    soup = BeautifulSoup(html, "html.parser")

    visible_text = soup.get_text(" ", strip=True)
    visible_lower = visible_text.lower()
    raw_words = len(visible_text.split())
    meta["raw_html_words"] = raw_words
    meta["detected_language"] = _detect_language(url, visible_lower)
    meta["seo_audit"] = extract_page_seo_metrics(
        soup=soup,
        html=html,
        headers=resp_headers,
        page_url=final_url,
        response_time_ms=int(meta["response_time_ms"] or 0),
        word_count=raw_words,
    )
    if meta["seo_audit"].get("javascript_shell"):
        meta["js_only_spa"] = True

    if soup.title and soup.title.string:
        signals.title = soup.title.string.strip()[:160]

    meta_desc = soup.find("meta", attrs={"name": re.compile("^description$", re.I)})
    if meta_desc and meta_desc.get("content"):
        signals.meta_description = str(meta_desc["content"]).strip()[:300]

    signals.has_mobile_viewport = soup.find("meta", attrs={"name": re.compile("^viewport$", re.I)}) is not None
    signals.has_schema_org = "application/ld+json" in lower or "schema.org" in lower
    meta["schema_types"] = _extract_schema_types(soup)

    # Payment & Checkout detection (HTML + payment script fingerprints)
    detected_payments: list[str] = []
    for provider, patterns in PAYMENT_PATTERNS.items():
        if any(p in lower for p in patterns):
            detected_payments.append(provider)
    signals.detected_payment_providers = detected_payments

    checkout_text_hits = (
        any(kw in visible_lower for kw in CHECKOUT_PHRASES)
        or any(path in lower for path in CHECKOUT_PATH_HINTS)
        or _has_non_newsletter_tilaus(visible_lower)
    )
    signals.has_online_checkout = bool(detected_payments) or checkout_text_hits

    # Subscriptions detection
    cleaned_sub_text = re.sub(r"uutiskirje\w*\s+tilau\w*|tilaa\w*\s+uutiskirje\w*", " ", visible_lower)
    meta["has_subscriptions"] = any(p in cleaned_sub_text for p in SUBSCRIPTION_PHRASES) or (
        signals.has_online_checkout and any(p in cleaned_sub_text for p in ("/kk", "/mo", "/month", "kuukausittain"))
    )

    # Booking / calendar
    signals.has_booking_or_calendar = any(p in lower for p in BOOKING_PATTERNS)

    # Analytics & Ad Pixels
    signals.has_meta_pixel = any(
        p in lower for p in ["connect.facebook.net", "fbq(", "facebook-domain-verification", "fbevents.js"]
    )
    signals.has_google_analytics = any(
        p in lower
        for p in [
            "googletagmanager.com",
            "google-analytics.com",
            "gtag(",
            "plausible.io",
            "posthog",
            "matomo",
            "cookiebot",
        ]
    )
    signals.has_tiktok_pixel = any(p in lower for p in ["analytics.tiktok.com", "ttq.load"])

    # Lead capture / newsletter
    signals.has_newsletter_or_lead_capture = any(p in lower for p in NEWSLETTER_PHRASES)

    # Pricing page, tel:, Google Maps, & social links from <a> / <iframe> tags
    socials: dict[str, str] = {}
    has_pricing_link = False
    has_checkout_link = False
    for a in soup.find_all("a", href=True):
        href = str(a["href"]).strip()
        href_l = href.lower()
        text_l = a.get_text(" ", strip=True).lower()
        if href_l.startswith("tel:"):
            meta["has_tel_link"] = True
        if "google.com/maps" in href_l or "maps.app.goo.gl" in href_l:
            meta["has_google_maps"] = True
        if any(k in href_l or k in text_l for k in PRICING_LINK_KEYWORDS):
            has_pricing_link = True
        if any(p in href_l for p in CHECKOUT_PATH_HINTS):
            has_checkout_link = True
        if any(b in href_l for b in ("timma.fi", "vello.fi", "slotti.fi", "calendly.com", "cal.com", "tableonline.fi", "booksalon", "varaaheti", "johku.com")):
            signals.has_booking_or_calendar = True
        if "instagram.com/" in href_l and "instagram" not in socials:
            socials["instagram"] = href
        elif "facebook.com/" in href_l and "facebook" not in socials:
            socials["facebook"] = href
        elif "tiktok.com/" in href_l and "tiktok" not in socials:
            socials["tiktok"] = href
        elif "linkedin.com/" in href_l and "linkedin" not in socials:
            socials["linkedin"] = href
        elif ("youtube.com/" in href_l or "youtu.be/" in href_l) and "youtube" not in socials:
            socials["youtube"] = href

    if not meta["has_google_maps"] and "google.com/maps/embed" in lower:
        meta["has_google_maps"] = True

    if has_checkout_link:
        signals.has_online_checkout = True

    price_hits = PRICE_RE.findall(visible_text)
    signals.has_pricing_page = (
        has_pricing_link
        or len(price_hits) >= 2
        or ("€" in visible_text and any(k in visible_lower for k in ["/mo", "/kk", "price", "hinta", "alk."]))
    )
    signals.social_links = socials

    # CMS / Stack
    stack: list[str] = []
    for name, patterns in CMS_PATTERNS.items():
        if any(p in lower for p in patterns):
            stack.append(name)
    signals.cms_or_stack = stack

    return signals, meta


def enrich_signals_from_markdown(
    signals: SiteTechSignals,
    meta: dict[str, Any],
    markdown: str,
    links: list[dict[str, Any]] | None = None,
    page_title: str = "",
) -> tuple[SiteTechSignals, dict[str, Any]]:
    """
    Merge Keenable Fetch rendered Markdown + extracted links into SiteTechSignals so
    JS-rendered SPAs (Shopify headless, React, Wix, Framer, Next.js) and Cloudflare-protected
    sites NEVER produce false negatives on checkout, payments, pricing, booking, or language.
    """
    if meta.get("is_social_only"):
        return signals, meta

    md = (markdown or "").strip()
    link_list = links or []
    if not md and not link_list:
        return signals, meta

    md_words = len(md.split())
    meta["markdown_words"] = md_words
    meta["merged_from_keenable_md"] = True

    # If raw HTML failed (403/timeout) or was a JS shell, Keenable rendered content proves site is live!
    if not signals.reachable and md_words >= 20:
        signals.reachable = True

    if meta.get("raw_html_words", 0) < 200 and md_words > 450:
        meta["js_only_spa"] = True
        if isinstance(meta.get("seo_audit"), dict) and meta["seo_audit"]:
            meta["seo_audit"] = suppress_spa_false_seo_issues(meta["seo_audit"], int(meta.get("raw_html_words", 0)))

    if not signals.title and page_title:
        signals.title = page_title[:160]

    md_lower = md.lower()
    link_blob_parts: list[str] = []
    for item in link_list:
        if not isinstance(item, dict):
            continue
        u = str(item.get("url") or "").strip()
        t = str(item.get("text") or "").strip()
        ul = u.lower()
        tl = t.lower()
        link_blob_parts.append(f"{ul} {tl}")

        if any(k in ul or k in tl for k in PRICING_LINK_KEYWORDS):
            signals.has_pricing_page = True
        if any(p in ul for p in CHECKOUT_PATH_HINTS):
            signals.has_online_checkout = True
        if any(b in ul or b in tl for b in BOOKING_PATTERNS):
            signals.has_booking_or_calendar = True
        if ul.startswith("tel:"):
            meta["has_tel_link"] = True
        if "google.com/maps" in ul or "maps.app.goo.gl" in ul:
            meta["has_google_maps"] = True

        if "instagram.com/" in ul and "instagram" not in signals.social_links:
            signals.social_links["instagram"] = u
        elif "facebook.com/" in ul and "facebook" not in signals.social_links:
            signals.social_links["facebook"] = u
        elif "tiktok.com/" in ul and "tiktok" not in signals.social_links:
            signals.social_links["tiktok"] = u
        elif "linkedin.com/" in ul and "linkedin" not in signals.social_links:
            signals.social_links["linkedin"] = u
        elif ("youtube.com/" in ul or "youtu.be/" in ul) and "youtube" not in signals.social_links:
            signals.social_links["youtube"] = u

    combined_lower = f"{md_lower}\n" + "\n".join(link_blob_parts)

    # Update language detection if raw HTML was thin/unreachable
    if meta.get("detected_language") == "en" or meta.get("raw_html_words", 0) < 100:
        meta["detected_language"] = _detect_language(signals.url, combined_lower)

    # Merge payment providers from rendered markdown + links
    existing_pay = set(signals.detected_payment_providers)
    for provider, patterns in PAYMENT_PATTERNS.items():
        if provider in existing_pay:
            continue
        if provider in HTML_ONLY_PAYMENT_KEYS:
            # Only match domain URLs in markdown/links for generic brand names
            if any(("." in p and p in combined_lower) for p in patterns):
                existing_pay.add(provider)
        else:
            if any(p in combined_lower for p in patterns):
                existing_pay.add(provider)
    signals.detected_payment_providers = sorted(existing_pay)

    # Merge checkout signals from rendered markdown + links
    if (
        signals.detected_payment_providers
        or any(kw in combined_lower for kw in CHECKOUT_PHRASES)
        or any(path in combined_lower for path in CHECKOUT_PATH_HINTS)
        or _has_non_newsletter_tilaus(md_lower)
    ):
        signals.has_online_checkout = True

    # Merge booking signals
    if any(p in combined_lower for p in BOOKING_PATTERNS):
        signals.has_booking_or_calendar = True

    # Merge subscription signals
    cleaned_sub = re.sub(r"uutiskirje\w*\s+tilau\w*|tilaa\w*\s+uutiskirje\w*", " ", md_lower)
    if any(p in cleaned_sub for p in SUBSCRIPTION_PHRASES) or (
        signals.has_online_checkout and any(p in cleaned_sub for p in ("/kk", "/mo", "/month", "kuukausittain"))
    ):
        meta["has_subscriptions"] = True

    # Merge pricing signals
    price_hits = PRICE_RE.findall(md)
    if len(price_hits) >= 2 or any(k in combined_lower for k in ("hinnasto", "pricing", "palveluhinnasto")):
        signals.has_pricing_page = True

    # Merge newsletter / lead capture signals
    if any(p in combined_lower for p in ("newsletter", "uutiskirje", "tilaa uutiskirje", "liity postituslistalle", "nyhetsbrev")):
        signals.has_newsletter_or_lead_capture = True

    return signals, meta


async def inspect_site_signals(raw_url: str) -> SiteTechSignals:
    """Backwards-compatible entrypoint returning SiteTechSignals."""
    signals, _meta = await inspect_site_signals_detailed(raw_url)
    return signals
