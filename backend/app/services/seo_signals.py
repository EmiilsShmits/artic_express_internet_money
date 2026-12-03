from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

APP_ROOT_IDS = {"root", "app", "__next", "__nuxt"}
TITLE_MIN_CHARS = 10
TITLE_MAX_CHARS = 60
META_DESC_MIN_CHARS = 70
META_DESC_MAX_CHARS = 160
THIN_CONTENT_WORDS = 150
SLOW_RESPONSE_MS = 1500

KEY_PAGE_PATTERNS = (
    "/pricing",
    "/prices",
    "/plans",
    "/hinnasto",
    "/hinnat",
    "/palveluhinnasto",
    "/shop",
    "/store",
    "/verkkokauppa",
    "/kauppa",
    "/tuotteet",
    "/products",
    "/collections",
    "/tilaus",
    "/kestotilaus",
    "/subscribe",
    "/subscription",
    "/booking",
    "/book",
    "/varaa",
    "/ajanvaraus",
    "/palvelut",
    "/services",
)

AI_SEARCH_BOTS = ("oai-searchbot", "perplexitybot", "claude-searchbot")
AI_TRAINING_BOTS = ("gptbot", "claudebot", "google-extended", "ccbot")

LOC_RE = re.compile(r"<loc>\s*([^<\s]+)\s*</loc>", re.I)


def _has_heading_order_skip(heading_levels: list[int]) -> bool:
    for idx in range(1, len(heading_levels)):
        if heading_levels[idx] > heading_levels[idx - 1] + 1:
            return True
    return False


def extract_page_seo_metrics(
    soup: BeautifulSoup,
    html: str,
    headers: dict[str, str],
    page_url: str,
    response_time_ms: int,
    word_count: int,
) -> dict[str, Any]:
    """
    Deterministic per-page SEO checks ported from MIT every-app/open-seo
    (page-analyzer.ts + page-reporters.ts) with SPA shell suppression.
    """
    title = soup.title.string.strip() if (soup.title and soup.title.string) else ""
    meta_desc_tag = soup.find("meta", attrs={"name": re.compile("^description$", re.I)})
    meta_desc = str(meta_desc_tag.get("content") or "").strip() if meta_desc_tag else ""

    robots_meta_tag = soup.find("meta", attrs={"name": re.compile("^robots$", re.I)})
    robots_meta = str(robots_meta_tag.get("content") or "").strip().lower() if robots_meta_tag else ""
    x_robots = str(headers.get("x-robots-tag") or "").strip().lower()
    is_indexable = ("noindex" not in robots_meta) and ("noindex" not in x_robots)

    canonical_tag = soup.find("link", attrs={"rel": lambda v: v and "canonical" in [x.lower() for x in (v if isinstance(v, list) else [v])]})
    canonical_url = str(canonical_tag.get("href") or "").strip() if canonical_tag else ""

    og_title_tag = soup.find("meta", attrs={"property": "og:title"})
    og_image_tag = soup.find("meta", attrs={"property": "og:image"})
    has_og_title = bool(og_title_tag and str(og_title_tag.get("content") or "").strip())
    has_og_image = bool(og_image_tag and str(og_image_tag.get("content") or "").strip())

    hreflang_langs: list[str] = []
    for link in soup.find_all("link", attrs={"hreflang": True}):
        hl = str(link.get("hreflang") or "").strip().lower()
        if hl and hl not in hreflang_langs:
            hreflang_langs.append(hl)

    heading_levels: list[int] = []
    h1_count = 0
    for tag in soup.find_all(re.compile("^h[1-6]$", re.I)):
        lvl = int(tag.name[1])
        heading_levels.append(lvl)
        if lvl == 1:
            h1_count += 1
    heading_order_skip = _has_heading_order_skip(heading_levels)

    imgs = soup.find_all("img")[:400]
    images_total = len(imgs)
    images_missing_alt = sum(1 for img in imgs if not str(img.get("alt") or "").strip())

    # SPA shell detection (matches open-seo page-analyzer.ts: app root + script + low raw words)
    has_app_root = any(soup.find(id=root_id) is not None for root_id in APP_ROOT_IDS)
    has_script = soup.find("script", src=True) is not None or "type=\"module\"" in html.lower()
    javascript_shell = has_app_root and has_script and word_count < THIN_CONTENT_WORDS

    issues: list[str] = []
    if response_time_ms > SLOW_RESPONSE_MS:
        issues.append(f"slow-response ({response_time_ms}ms > {SLOW_RESPONSE_MS}ms)")
    if not is_indexable:
        issues.append("noindex-page (robots/X-Robots-Tag blocks indexing)")
    if canonical_url and urlparse(canonical_url).netloc and urlparse(canonical_url).netloc != urlparse(page_url).netloc:
        issues.append(f"canonical-mismatch ({canonical_url[:80]})")

    if javascript_shell:
        issues.append(f"javascript-rendering-suspected (raw HTML {word_count} words)")
    else:
        if not title:
            issues.append("missing-title")
        elif len(title) > TITLE_MAX_CHARS:
            issues.append(f"title-too-long ({len(title)} chars)")
        elif len(title) < TITLE_MIN_CHARS:
            issues.append(f"title-too-short ({len(title)} chars)")

        if not meta_desc:
            issues.append("missing-meta-description")
        elif len(meta_desc) > META_DESC_MAX_CHARS:
            issues.append(f"meta-description-too-long ({len(meta_desc)} chars)")
        elif len(meta_desc) < META_DESC_MIN_CHARS:
            issues.append(f"meta-description-too-short ({len(meta_desc)} chars)")

        if h1_count == 0:
            issues.append("missing-h1")
        elif h1_count > 1:
            issues.append(f"multiple-h1 ({h1_count} H1 tags)")
        if heading_order_skip:
            issues.append("heading-order-skip")
        if is_indexable and word_count < THIN_CONTENT_WORDS:
            issues.append(f"thin-content ({word_count} words)")
        if images_missing_alt > 0:
            issues.append(f"images-missing-alt ({images_missing_alt}/{images_total})")
        if not has_og_image:
            issues.append("missing-og-image")

    return {
        "response_time_ms": response_time_ms,
        "is_indexable": is_indexable,
        "canonical_url": canonical_url[:200],
        "title_length": len(title),
        "meta_description_length": len(meta_desc),
        "h1_count": h1_count,
        "heading_order_skip": heading_order_skip,
        "images_total": images_total,
        "images_missing_alt": images_missing_alt,
        "has_og_title": has_og_title,
        "has_og_image": has_og_image,
        "hreflang_langs": hreflang_langs[:8],
        "javascript_shell": javascript_shell,
        "seo_issues": issues[:10],
        "seo_issues_plain": explain_seo_issues_for_smb(issues[:10]),
    }


def explain_seo_issues_for_smb(issues: list[str]) -> list[str]:
    """Translate technical SEO issue codes into plain, warm business-owner English."""
    plain: list[str] = []
    for raw in issues:
        low = raw.lower()
        if low.startswith("slow-response"):
            plain.append("Your website loads slowly on phones, which causes impatient visitors to leave before seeing your offer.")
        elif low.startswith("noindex-page"):
            plain.append("Your website is currently telling Google not to show this page in search results.")
        elif low.startswith("canonical-mismatch"):
            plain.append("Your website points search engines to a different web address, splitting your Google visibility.")
        elif low.startswith("javascript-rendering-suspected"):
            plain.append("Key text on your site only appears after extra loading scripts run, which can hide your services from Google and AI search tools.")
        elif low.startswith("missing-title") or low.startswith("title-too-short") or low.startswith("title-too-long"):
            plain.append("Your business headline on Google search is cut off or unclear, making fewer searchers click through.")
        elif low.startswith("missing-meta-description"):
            plain.append("Google has to guess what to write under your link in search results instead of showing a clear sales pitch.")
        elif low.startswith("meta-description-too-long") or low.startswith("meta-description-too-short"):
            plain.append("Your short description in Google search results is cut off mid-sentence or too brief to persuade new customers.")
        elif low.startswith("missing-h1") or low.startswith("multiple-h1"):
            plain.append("Your homepage lacks one clear main headline telling first-time visitors what you offer in 3 seconds.")
        elif low.startswith("heading-order-skip"):
            plain.append("Your homepage headings jump out of order, making services harder for visitors and Google to scan.")
        elif low.startswith("thin-content"):
            plain.append("Your homepage has very little descriptive text explaining what you sell and where you are located, hurting local Google discovery.")
        elif low.startswith("images-missing-alt"):
            plain.append("Photos on your website have no text labels, so Google Images cannot recommend your work to local searchers.")
        elif low.startswith("missing-og-image"):
            plain.append("When customers share your link on WhatsApp, Instagram, or Facebook, no preview photo appears.")
    return list(dict.fromkeys(plain))


def suppress_spa_false_seo_issues(seo_metrics: dict[str, Any], raw_html_words: int) -> dict[str, Any]:
    """Suppress false thin-content/missing-H1 alarms once Keenable Markdown confirms a JS-only SPA."""
    updated = dict(seo_metrics)
    updated["javascript_shell"] = True
    filtered = [
        iss
        for iss in (updated.get("seo_issues") or [])
        if not iss.startswith(("missing-h1", "thin-content", "missing-title", "missing-meta-description"))
    ]
    marker = f"javascript-rendering-suspected (raw HTML {raw_html_words} words)"
    if not any(iss.startswith("javascript-rendering-suspected") for iss in filtered):
        filtered.insert(0, marker)
    updated["seo_issues"] = filtered[:10]
    updated["seo_issues_plain"] = explain_seo_issues_for_smb(updated["seo_issues"])
    return updated


def _parse_robots_bot_blocks(robots_txt: str) -> dict[str, list[str]]:
    blocked_search: list[str] = []
    blocked_training: list[str] = []
    current_agents: list[str] = []

    for raw_line in robots_txt.splitlines():
        line = raw_line.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        key, val = [p.strip() for p in line.split(":", 1)]
        kl = key.lower()
        vl = val.lower()
        if kl == "user-agent":
            current_agents.append(vl)
        elif kl == "disallow" and vl == "/":
            for ag in current_agents:
                if ag in AI_SEARCH_BOTS and ag not in blocked_search:
                    blocked_search.append(ag)
                if ag in AI_TRAINING_BOTS and ag not in blocked_training:
                    blocked_training.append(ag)
        elif kl not in ("disallow", "allow", "crawl-delay"):
            current_agents = []

    return {
        "blocked_ai_search_bots": blocked_search,
        "blocked_ai_training_bots": blocked_training,
    }


def _score_key_url(url: str) -> int:
    path = urlparse(url).path.lower().rstrip("/")
    if not path or path == "/":
        return -1
    # Prefer shallow, high-intent commercial pages over deep blog/product variants
    depth = path.count("/")
    if depth > 3:
        return -1
    if any(k in path for k in ("/pricing", "/hinnasto", "/hinnat", "/palveluhinnasto", "/plans")):
        return 100 - depth * 5
    if any(k in path for k in ("/kestotilaus", "/tilaus", "/subscribe", "/subscription")):
        return 95 - depth * 5
    if any(k in path for k in ("/verkkokauppa", "/shop", "/store", "/kauppa")):
        return 90 - depth * 5
    if any(k in path for k in ("/varaa", "/ajanvaraus", "/booking", "/book")):
        return 85 - depth * 5
    if any(k in path for k in ("/collections", "/palvelut", "/services")):
        return 75 - depth * 5
    if any(k in path for k in ("/products", "/tuotteet")):
        return 55 - depth * 5
    return -1


async def discover_sitemap_key_urls(base_url: str, timeout_sec: float = 3.0) -> dict[str, Any]:
    """
    Lightweight, zero-key robots.txt + sitemap.xml discovery (ported from open-seo discovery.ts).
    Finds high-intent commercial subpages (/pricing, /hinnasto, /verkkokauppa, /varaa) to feed
    directly into Keenable fetch_pages(prompt=...). Bounded strictly to timeout_sec.
    """
    out: dict[str, Any] = {
        "sitemap_url_count": 0,
        "discovered_key_urls": [],
        "blocked_ai_search_bots": [],
        "blocked_ai_training_bots": [],
    }
    parsed = urlparse(base_url)
    if not parsed.scheme or not parsed.netloc:
        return out

    origin = f"{parsed.scheme}://{parsed.netloc}"
    origin_host = parsed.netloc.lower().removeprefix("www.")
    headers = {"User-Agent": "northstar-smb-audit/1.0 (+https://arctic-hack.local)"}

    sitemap_candidates: list[str] = []
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=timeout_sec, headers=headers) as client:
            try:
                r_rob = await client.get(f"{origin}/robots.txt")
                if r_rob.status_code == 200 and r_rob.text:
                    robots_txt = r_rob.text[:60_000]
                    bot_info = _parse_robots_bot_blocks(robots_txt)
                    out["blocked_ai_search_bots"] = bot_info["blocked_ai_search_bots"]
                    out["blocked_ai_training_bots"] = bot_info["blocked_ai_training_bots"]
                    for line in robots_txt.splitlines():
                        if line.lower().startswith("sitemap:"):
                            sm = line.split(":", 1)[1].strip()
                            if sm.startswith(("http://", "https://")) and sm not in sitemap_candidates:
                                sitemap_candidates.append(sm)
            except Exception:
                pass

            if not sitemap_candidates:
                sitemap_candidates.append(f"{origin}/sitemap.xml")

            collected_urls: list[str] = []
            for sm_url in sitemap_candidates[:2]:
                try:
                    r_sm = await client.get(sm_url)
                    if r_sm.status_code != 200 or not r_sm.text:
                        continue
                    xml_text = r_sm.text[:400_000]
                    locs = LOC_RE.findall(xml_text)
                    # Follow 1 level if sitemap index points to child .xml sitemaps
                    if "<sitemapindex" in xml_text.lower() and locs:
                        child_sitemaps = [u for u in locs if ".xml" in u.lower()][:2]
                        for child_sm in child_sitemaps:
                            try:
                                rc = await client.get(child_sm)
                                if rc.status_code == 200 and rc.text:
                                    collected_urls.extend(LOC_RE.findall(rc.text[:250_000]))
                            except Exception:
                                continue
                    else:
                        collected_urls.extend(locs)
                except Exception:
                    continue

            same_origin_html: list[str] = []
            seen: set[str] = set()
            for raw_u in collected_urls:
                u = urljoin(origin, raw_u.strip())
                up = urlparse(u)
                host = up.netloc.lower().removeprefix("www.")
                if host != origin_host:
                    continue
                if any(up.path.lower().endswith(ext) for ext in (".jpg", ".jpeg", ".png", ".webp", ".svg", ".pdf", ".xml", ".gz")):
                    continue
                if u not in seen:
                    seen.add(u)
                    same_origin_html.append(u)

            out["sitemap_url_count"] = len(same_origin_html)
            scored = [(score, u) for u in same_origin_html if (score := _score_key_url(u)) >= 0]
            scored.sort(key=lambda pair: (-pair[0], len(pair[1])))
            out["discovered_key_urls"] = [u for _, u in scored[:4]]
    except Exception:
        pass

    return out


def _age_since_iso(iso_str: str) -> tuple[int, int] | None:
    try:
        cleaned = iso_str.strip().replace("Z", "+00:00")
        created = datetime.fromisoformat(cleaned)
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        months = (now.year - created.year) * 12 + (now.month - created.month)
        if now.day < created.day:
            months -= 1
        if months < 0:
            return (0, 0)
        return (months // 12, months % 12)
    except Exception:
        return None


def _extract_registrar(entities: Any) -> str | None:
    if not isinstance(entities, list):
        return None
    for ent in entities:
        if not isinstance(ent, dict):
            continue
        roles = [str(r).lower() for r in (ent.get("roles") or [])]
        if "registrar" not in roles:
            continue
        vcard = ent.get("vcardArray")
        if isinstance(vcard, list) and len(vcard) >= 2 and isinstance(vcard[1], list):
            for prop in vcard[1]:
                if isinstance(prop, list) and len(prop) >= 4 and str(prop[0]).lower() == "fn":
                    name = str(prop[3]).strip()
                    if name:
                        return name[:80]
    return None


async def lookup_domain_age_rdap(domain: str, timeout_sec: float = 3.0) -> dict[str, Any]:
    """
    Free, keyless RDAP domain age lookup via https://rdap.org/domain/{domain}
    (ported from MIT every-app/open-seo domain-age-checker.ts). Strictly best-effort.
    """
    clean = domain.strip().lower().removeprefix("www.")
    if not clean or "." not in clean or clean.endswith(".invalid"):
        return {}

    headers = {
        "Accept": "application/rdap+json",
        "User-Agent": "northstar-smb-audit/1.0 (+https://arctic-hack.local)",
    }
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=timeout_sec, headers=headers) as client:
            resp = await client.get(f"https://rdap.org/domain/{clean}")
            if resp.status_code != 200:
                return {}
            data = resp.json()
            if not isinstance(data, dict):
                return {}
            events = data.get("events") or []
            created = None
            for ev in events:
                if isinstance(ev, dict) and str(ev.get("eventAction") or "").lower() == "registration":
                    created = str(ev.get("eventDate") or "").strip() or None
                    break
            if not created:
                return {}
            age = _age_since_iso(created)
            registrar = _extract_registrar(data.get("entities"))
            return {
                "domain": clean,
                "created": created[:10],
                "age_years": age[0] if age else None,
                "age_months": age[1] if age else None,
                "registrar": registrar,
            }
    except Exception:
        return {}
