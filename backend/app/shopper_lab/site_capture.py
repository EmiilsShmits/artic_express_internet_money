"""Read a public site once and produce an inert, source-linked DOM for shopper trials."""
from __future__ import annotations

import asyncio
import gzip
import hashlib
import http.client
import io
import ipaddress
import re
import socket
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.parse import parse_qsl, quote, unquote, urljoin, urlsplit, urlunsplit

from bs4 import BeautifulSoup, Comment, Tag

from .page_checks import page_metadata


MAX_BYTES = 2_000_000
MAX_SNAPSHOT = 700_000
MAX_ELEMENTS = 500
MAX_SHEETS = 6
MAX_SHEET_BYTES = 275_000
MAX_STYLE_TOTAL = 450_000
CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-src 'none'"
REMOVED = set("script noscript template iframe frame frameset object embed svg math canvas audio video source track "
              "base link meta param portal applet style head title".split())
KEPT = set("article section aside header footer main nav div span a button p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd "
           "label input textarea select option details summary blockquote strong b em i u s small sup sub pre code "
           "address br hr figure figcaption img time mark table caption thead tbody tfoot tr td th colgroup col "
           "fieldset legend form picture".split())
EDITABLE = set("a button h1 h2 h3 h4 h5 h6 p li dt dd label summary figcaption address th td span div".split())
BASIC_ATTRS = {"class", "id", "lang", "dir", "role", "aria-label", "aria-labelledby", "aria-describedby",
               "aria-hidden", "hidden", "title", "open", "colspan", "rowspan", "style", "alt", "placeholder"}
CSS_IMPORT = re.compile(r"""@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;{}]*;""", re.I)
CSS_URL = re.compile(r"""url\(\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^)]*)\s*\)""", re.I)
ACTION_PATH = re.compile(
    r"/(?:checkout|checkouts|cart|basket|logout|signout|unsubscribe|activate|redeem|confirm|delete|remove|"
    r"cancel|reset-password|auth/callback|payments?/(?:init|confirm|capture))(?:/|$)", re.I,
)
ACTION_PARAM = re.compile(r"(?:add[-_]to[-_]cart|action|token|key|session(?:[_-]?id)?|nonce|confirm|delete|cancel)", re.I)


def _looks_readable(url):
    parts = urlsplit(url)
    return not ACTION_PATH.search(unquote(parts.path)) and not any(
        ACTION_PARAM.fullmatch(key) for key, _ in parse_qsl(parts.query, keep_blank_values=True))


def _offline_css(text):
    # The replay CSP also denies all resource loads, including CSS escape variants.
    # Preserve the surrounding layout rules when a font or image is unavailable.
    return CSS_URL.sub('none', CSS_IMPORT.sub('', text)).replace('</', r'\3c /')




class CaptureError(ValueError):
    """Owner-readable reason a comparison cannot capture a usable page."""


def _public_ip(addr):
    address = ipaddress.ip_address(addr)
    if not address.is_global or address.is_multicast or getattr(address, "scope_id", None):
        return False
    if isinstance(address, ipaddress.IPv6Address):
        if address.ipv4_mapped or address.sixtofour or address.teredo:
            return False
        if address in ipaddress.ip_network("64:ff9b::/96") or address in ipaddress.ip_network("64:ff9b:1::/48"):
            return False
    return True


def _url(value):
    value = value.strip()
    if not value or len(value) > 4000 or re.search(r"[\x00-\x20\\\x7f]", value):
        raise CaptureError("Enter a public website address.")
    if "://" not in value:
        value = "https://" + value
    try:
        parts = urlsplit(value)
        host = (parts.hostname or "").rstrip(".").encode("idna").decode("ascii").lower()
        port = parts.port
    except (ValueError, UnicodeError) as exc:
        raise CaptureError("Enter a valid website address.") from exc
    if (parts.scheme not in {"https", "http"} or not host or parts.username is not None
            or parts.password is not None or port not in (None, 443 if parts.scheme == "https" else 80)):
        raise CaptureError("Choose a public HTTP or HTTPS website.")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        if "." not in host or not re.fullmatch(r"[a-z0-9.-]+", host) or host.endswith((".localhost", ".local", ".internal")):
            raise CaptureError("Choose a public website for the comparison.")
    else:
        if not _public_ip(host):
            raise CaptureError("Choose a public website for the comparison.")
    netloc = f"[{host}]" if ":" in host else host
    path = quote(parts.path or "/", safe="/%!$&'()*+,;=:@-._~")
    query = quote(parts.query, safe="!$&'()*+,;=:@/?-._~%")
    return urlunsplit((parts.scheme, netloc, path, query, ""))


def _site(value):
    return urlsplit(_url(value)).hostname.removeprefix("www.")


def _href(raw, base):
    raw = str(raw or "").strip()
    if not raw:
        return ""
    try:
        resolved = urljoin(base, raw)
        parts = urlsplit(resolved)
        if parts.scheme in {"tel", "mailto"} and not re.search(r"[\s<>]", resolved):
            return resolved
        page = _url(resolved)
        return page + ("#" + quote(parts.fragment, safe="!$&'()*+,;=:@/?-._~%") if parts.fragment else "")
    except (ValueError, UnicodeError):
        return ""


def _request(url, timeout, method, accept="text/html,application/xhtml+xml"):
    parts = urlsplit(url)
    host = parts.hostname
    port = 443 if parts.scheme == "https" else 80
    addresses = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    if not addresses or any(not _public_ip(entry[4][0]) for entry in addresses):
        raise CaptureError("The page did not resolve to a public website.")
    conn_type = http.client.HTTPSConnection if parts.scheme == "https" else http.client.HTTPConnection
    # Keep the original host for TLS certificate checks, SNI and the Host header.
    # Dial one of the already validated socket addresses without a second DNS lookup.
    deadline = time.monotonic() + timeout

    def connect(_address, _timeout, _source_address):
        for family, kind, proto, _, sockaddr in addresses[:6]:
            sock = socket.socket(family, kind, proto)
            try:
                sock.settimeout(max(.1, min(5, deadline - time.monotonic())))
                sock.connect(sockaddr)
                return sock
            except OSError:
                sock.close()
        raise CaptureError("The website could not be reached. Try again later.")

    conn = conn_type(host, port, timeout=timeout)
    conn._create_connection = connect
    try:
        conn.request(method, urlunsplit(("", "", parts.path or "/", parts.query, "")), headers={
            "User-Agent": "Simplefix-ShopperPreview/1.0", "Accept": accept,
            "Accept-Encoding": "identity", "Connection": "close",
        })
        return conn, conn.getresponse()
    except BaseException:
        conn.close()
        raise


def _get(url, timeout, *, css=False):
    limit = MAX_SHEET_BYTES if css else MAX_BYTES
    deadline = time.monotonic() + timeout
    conn, result = _request(url, timeout, "GET", "text/css" if css else "text/html,application/xhtml+xml")
    try:
        if result.status in (301, 302, 303, 307, 308):
            location = result.getheader("Location")
            if not location:
                raise CaptureError("The page redirected without a destination.")
            return None, urljoin(url, location)
        if result.status != 200:
            raise CaptureError(f"The website returned HTTP {result.status}. Choose a publicly readable page.")
        if result.headers.get_content_type() not in (("text/css",) if css else ("text/html", "application/xhtml+xml")):
            raise CaptureError("This address does not contain a web page. Choose a page customers can read.")
        chunks = bytearray()
        while len(chunks) <= limit:
            if time.monotonic() >= deadline:
                raise CaptureError("The website took too long to respond.")
            data = result.read1(min(65536, limit + 1 - len(chunks)))
            if not data:
                break
            chunks.extend(data)
        if len(chunks) > limit:
            raise CaptureError("The selected page is too large to capture. Choose the specific page for this fix.")
        encoding = result.getheader("Content-Encoding", "identity").lower()
        if encoding == "gzip":
            with gzip.GzipFile(fileobj=io.BytesIO(chunks)) as stream:
                chunks = stream.read(limit + 1)
        elif encoding != "identity":
            raise CaptureError("The website returned an unsupported page encoding.")
        if len(chunks) > limit:
            raise CaptureError("The selected page is too large to capture.")
        charset = result.headers.get_content_charset()
        if charset:
            try:
                return chunks.decode(charset, errors="replace"), None
            except LookupError:
                pass
        return bytes(chunks), None
    finally:
        conn.close()


def _sheet_source(tag, base):
    rel = [str(x).lower() for x in tag.get("rel", [])]
    if "stylesheet" not in rel or "alternate" in rel or tag.has_attr("disabled"):
        return ""
    target = _href(tag.get("href"), base)
    return target if target.startswith(("https://", "http://")) else ""


def _sheet(url, allowed):
    current = url
    deadline = time.monotonic() + 5
    for _ in range(3):
        if _site(current) != allowed or not _looks_readable(current) or time.monotonic() >= deadline:
            return ""
        css, target = _get(current, max(.1, deadline-time.monotonic()), css=True)
        if css is not None:
            return css.decode("utf-8", "replace") if isinstance(css, bytes) else css
        current = _url(target)
    return ""


def _stylesheets(source, url, base):
    urls = []
    for tag in source.find_all("link"):
        target = _sheet_source(tag, base)
        if target and target not in urls and _site(target) == _site(url):
            urls.append(target)
        if len(urls) >= MAX_SHEETS:
            break

    def load(target):
        try:
            return target, _sheet(target, _site(url))
        except (OSError, EOFError, http.client.HTTPException, ValueError):
            return target, ""

    if not urls:
        return {}
    with ThreadPoolExecutor(max_workers=MAX_SHEETS) as pool:
        return dict(pool.map(load, urls))


def snapshot_html(html: str | bytes, url: str) -> dict:
    """Capture a supplied HTML document; this function never fetches resources."""
    return _snapshot(html, url, fetch_styles=False)


def _snapshot(html, url, fetch_styles):
    url = _url(url)
    if len(html) > MAX_BYTES:
        raise CaptureError("The selected page is too large to capture.")
    source = BeautifulSoup(html, "html.parser")
    metadata = page_metadata(source)
    title = source.title.get_text(" ", strip=True)[:300] if source.title else ""
    if title.lower() in {"just a moment...", "access denied", "attention required! | cloudflare"}:
        raise CaptureError("The website showed an access check. Select a publicly readable page.")
    base_tag = source.find("base", href=True)
    base = _href(base_tag["href"], url) if base_tag else url
    sheets = _stylesheets(source, url, base or url) if fetch_styles else {}
    styles = source.find_all(["style", "link"])
    root = source.body or source
    out = BeautifulSoup('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>', "html.parser")
    policy = out.new_tag("meta", attrs={"http-equiv": "Content-Security-Policy", "content": CSP})
    out.head.insert(0, policy)
    heading = out.new_tag("title")
    heading.string = title
    out.head.append(heading)
    counts = {"inline_styles": 0, "linked_styles": 0, "omitted_styles": 0}
    style_size = 0
    for tag in styles:
        key = "inline_styles" if tag.name == "style" else "linked_styles"
        if tag.name == "style":
            css = tag.get_text()
        else:
            target = _sheet_source(tag, base or url)
            if not target:
                continue
            css = sheets.get(target, "")
        if not css or style_size + len(css) > MAX_STYLE_TOTAL:
            counts["omitted_styles"] += 1
            continue
        style = out.new_tag("style")
        if tag.get("media"):
            style["media"] = tag["media"]
        style.string = _offline_css(css)
        out.head.append(style)
        style_size += len(css)
        counts[key] += 1
    for original, dest in ((source.html, out.html), (source.body, out.body)):
        if original:
            dest.attrs = {k: v for k, v in original.attrs.items() if k in BASIC_ATTRS}
            if dest.get("style"):
                dest["style"] = _offline_css(dest["style"])
    for node in list(root.contents):
        out.body.append(node.extract())
    for tag in list(out.body.find_all(True)):
        if not tag.name:
            continue
        if tag.name in REMOVED or (tag.name == "input" and tag.get("type", "").lower() == "hidden"):
            tag.decompose()
            continue
        if tag.name not in KEPT:
            tag.unwrap()
            continue
        href = _href(tag.get("href"), base or url) if tag.name == "a" else ""
        tag.attrs = {k: v for k, v in tag.attrs.items() if k in BASIC_ATTRS}
        if tag.get("style"):
            tag["style"] = _offline_css(tag["style"])
        if href:
            tag["data-sfx-href"] = href
            tag["role"] = "link"
            tag["tabindex"] = "0"
        if tag.name == "form":
            tag.name = "div"
        elif tag.name == "button":
            tag["type"] = "button"
        elif tag.name in {"input", "select", "textarea"}:
            tag["disabled"] = ""
            if tag.name == "textarea":
                tag.clear()
    for comment in out.find_all(string=lambda text: isinstance(text, Comment)):
        comment.extract()
    elements = []
    for tag in out.body.find_all(EDITABLE):
        if len(elements) == MAX_ELEMENTS:
            break
        if tag.find_parent(attrs={"hidden": True}) or tag.has_attr("hidden") or tag.get("aria-hidden") == "true":
            continue
        if tag.name in {"span", "div"} and any(isinstance(c, Tag) for c in tag.children):
            continue
        label = tag.get_text(" ", strip=True) or tag.get("aria-label") or tag.get("title")
        if not label and tag.name == "a":
            img = tag.find("img", alt=True)
            label = img["alt"] if img else ""
        if not label:
            continue
        item_id = f"sfx-{len(elements) + 1}"
        tag["data-sfx-id"] = item_id
        elements.append({"id": item_id, "tag": tag.name, "text": label[:1500], "href": tag.get("data-sfx-href", "")})
    if not elements or not out.body.get_text(" ", strip=True):
        raise CaptureError("This page has no readable content in its HTML. Choose a public page that works without scripts.")
    markup = str(out)
    if len(markup.encode()) > MAX_SNAPSHOT:
        raise CaptureError("The selected page is too large for a shopper visit. Choose a more specific page.")
    return {"html": markup, "url": url, "title": title, "captured_at": datetime.now(timezone.utc).isoformat(),
            "sha256": hashlib.sha256(markup.encode()).hexdigest(), "elements": elements, "metadata": metadata, "capture_details": counts,
            "limitations": (
                f"Saved published HTML, text and link destinations with {counts['inline_styles']} inline and "
                f"{counts['linked_styles']} linked style sheets. {counts['omitted_styles']} sheets omitted. "
                "Images, external fonts, scripts, third-party widgets and form submissions are disabled."
            )}


def _capture(url, site_url):
    allowed = _site(site_url or url)
    current = _url(url)
    seen = set()
    deadline = time.monotonic() + 20
    for _ in range(6):
        if _site(current) != allowed:
            raise CaptureError("Choose a page on the audited business’s website.")
        if not _looks_readable(current):
            raise CaptureError("Choose a public information page rather than an account or checkout action.")
        if current in seen or time.monotonic() >= deadline:
            raise CaptureError("The website could not finish loading this page.")
        seen.add(current)
        html, target = _get(current, min(8, deadline - time.monotonic()))
        if html is not None:
            return _snapshot(html, current, fetch_styles=True)
        current = _url(target)
    raise CaptureError("The website redirected too many times. Choose the final page address.")


async def capture_page(url: str, *, site_url: str | None = None) -> dict:
    try:
        return await asyncio.wait_for(asyncio.to_thread(_capture, url, site_url), timeout=29)
    except CaptureError:
        raise
    except (OSError, EOFError, http.client.HTTPException, TimeoutError, RecursionError, ValueError) as exc:
        raise CaptureError("We couldn’t read this page. Choose a public page or try again later.") from exc


def _check_destination(url):
    current = _url(url)
    deadline = time.monotonic() + 14
    response_info = {"reachable": None, "status_code": None, "url": current}
    seen = set()
    for _ in range(6):
        if not _looks_readable(current) or current in seen or time.monotonic() >= deadline:
            return response_info
        seen.add(current)
        # Some booking providers implement GET only. Read response headers, then close.
        for method in ("HEAD", "GET"):
            conn, result = _request(current, max(.1, min(5, deadline - time.monotonic())), method)
            try:
                status = result.status
                location = result.getheader("Location")
            finally:
                conn.close()
            if method == "HEAD" and status in (403, 405, 501):
                continue
            break
        response_info = {"reachable": None, "status_code": status, "url": current}
        if status in (301, 302, 303, 307, 308) and location:
            current = _url(urljoin(current, location))
            continue
        if status in (404, 410):
            response_info["reachable"] = False
        elif 200 <= status < 300:
            response_info["reachable"] = True
        return response_info
    return response_info


async def check_destination(url: str) -> dict:
    """Check that the public destination responds. A block or transient failure is inconclusive."""
    try:
        return await asyncio.wait_for(asyncio.to_thread(_check_destination, url), timeout=18)
    except (OSError, EOFError, http.client.HTTPException, TimeoutError, ValueError):
        return {"reachable": None, "status_code": None, "url": url}
