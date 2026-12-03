"""
The tools the agents can call. Every look at the web goes through Keenable, and every finding
goes through record_finding, which refuses a finding whose quote is not on a page that was read.
"""
import asyncio
import re
from urllib.parse import urljoin

from google.adk.tools import ToolContext

from . import keenable, settings
from .run import BLOCKED, CUSTOMER_PAGE, LISTING, MARKDOWN_LINK, RUNS, Page, Run, host_of, page_key, plain

# The four researchers. The key is the agent's name and the id of its card; the value is the card's title.
SECTIONS = {
    "website": "Your website",
    "social": "Your social media",
    "reviews": "Reviews and listings",
    "competitors": "What your competitors offer",
}

# What kind of thing a finding is. The screens offer a fitting action for each kind.
KINDS = {
    "website_text": "wording to add or change on the owner's own website",
    "listing": "wrong or missing information on an outside listing, map or directory, fixed at that site",
    "review": "a review or complaint to answer or act on",
    "social_post": "something to post or change on the owner's social media",
    "setup": "something to set up, such as online booking, ordering, gift cards or a profile to claim",
    "decision": "two sources disagree and the owner must say which is right",
    "insight": "worth knowing, with no single fix: what customers praise, what a competitor does",
}

SOCIAL_LINK = re.compile(
    r"https?://(?:www\.|m\.)?(?:instagram|facebook|tiktok|youtube|linkedin|x|twitter)\.com/[^\s)\]\"'<>]+", re.I
)
LOGIN_WALL = re.compile(r"log ?in.{0,400}sign ?up|sign ?up.{0,400}log ?in", re.I | re.S)


def run_of(tool_context: ToolContext) -> Run:
    return RUNS[tool_context.state["run_id"]]


def _progress(run: Run, who: str, label: str) -> None:
    if who in SECTIONS:
        run.emit({"type": "progress", "key": who, "label": f"{SECTIONS[who]}: {label}"})


def _spend(run: Run, who: str) -> str | None:
    """Counts one web call for this researcher. Returns a message instead when it has none left."""
    if run.seconds() > settings.RESEARCH_SECONDS:
        return "Time is up. Record the findings you already have evidence for, then finish."
    used = run.web_calls.get(who, 0)
    if used >= settings.WEB_CALLS_PER_SPECIALIST:
        return "No web calls left. Record the findings you already have evidence for, then finish."
    run.web_calls[who] = used + 1
    return None


def _usable(run: Run, url: str, page: dict, live: bool) -> Page | str:
    """A page Keenable returned, or the reason it is no evidence."""
    text = page["content"]
    if len(text) < 80:
        return "the page had almost no text"
    if BLOCKED.search(text.lstrip(" #\n")[:200]):
        return "the site blocked the read or the page does not exist"
    if "instagram.com" in host_of(page["url"]) and LOGIN_WALL.search(text[:1500]):
        return "Instagram shows a login wall here"
    return Page(url=page["url"], title=page["title"], text=text, read_on=run.today() if live else None)


async def _read(run: Run, url: str) -> Page | str:
    """
    Reads one page. The live read starts first; if it has not answered after a few seconds,
    Keenable's stored copy is asked for as well, and the first usable answer wins (live preferred).
    """
    async def attempt(live: bool) -> Page | str:
        try:
            return _usable(run, url, await keenable.fetch(url, live), live)
        except Exception as error:  # noqa: BLE001 - any failure means: the other way decides
            return str(error)[:160]

    live = asyncio.create_task(attempt(True))
    done, _ = await asyncio.wait({live}, timeout=settings.LIVE_HEAD_START)
    if done and isinstance(live.result(), Page):
        return live.result()
    stored = asyncio.create_task(attempt(False))
    problem = "could not be read"
    pending = {live, stored}
    while pending:
        done, pending = await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            result = task.result()
            if isinstance(result, Page):
                for other in pending:
                    other.cancel()
                return result
            problem = result
    return f"This page could not be read ({problem})."


async def load_page(run: Run, url: str) -> Page | str:
    """Reads one page once and keeps it for the quote check. A second request for the same page waits for the first."""
    key = page_key(url)
    known = run.pages.get(key)
    if known:
        return known
    task = run.loading.get(key)
    if not task:
        task = run.loading[key] = asyncio.create_task(_read(run, url))
    page = await asyncio.shield(task)
    if isinstance(page, Page):
        run.pages[key] = page
        run.pages[page_key(page.url)] = page
    return page


def site_links(page: Page, limit: int = 12) -> list[str]:
    """Links on a page that stay on the same website, the pages where customers choose, book or buy first."""
    own = host_of(page.url)
    seen: dict[str, bool] = {}
    for raw in MARKDOWN_LINK.findall(page.text):
        link = urljoin(page.url, raw).split("#")[0]
        if not link.startswith("http") or host_of(link) != own or page_key(link) == page_key(page.url):
            continue
        if re.search(r"\.(jpe?g|png|gif|webp|svg|css|js|ico)(\?|$)", link, re.I):
            continue
        seen.setdefault(link, bool(CUSTOMER_PAGE.search(link)))
    return sorted(seen, key=lambda link: not seen[link])[:limit]


async def search_web(query: str, tool_context: ToolContext, site: str = "") -> dict:
    """Searches the web and returns up to 8 results.

    Each result has url, title, snippet, published (a date, when known), names_business (true when the result
    names this business or links to its website) and kind ("own website", "listing or social", "other website").

    Args:
        query: What to look for, in plain words. Include the business name and the city.
        site: Optional. Only results from this site, for example "facebook.com" or "tripadvisor.com".
    """
    run, who = run_of(tool_context), tool_context.agent_name
    refused = _spend(run, who)
    if refused:
        return {"error": refused}
    _progress(run, who, f"searching {site or 'the web'}")
    try:
        results = await keenable.search(query, site.strip())
    except Exception as error:  # noqa: BLE001
        return {"error": f"The search failed ({str(error)[:120]}). Try other words or move on."}
    own = host_of(run.url)
    for result in results:
        site_host = host_of(result["url"])
        result["names_business"] = run.names_business(f"{result['title']} {result['snippet']}", result["url"])
        result["kind"] = "own website" if site_host == own else "listing or social" if LISTING.search(site_host) else "other website"
        if not result["published"]:
            del result["published"]
        # The search result's own text is evidence too, for sites that block a direct read.
        text = f"{result['title']}\n{result['snippet']}"
        if len(result["snippet"]) >= 40:
            run.snippets.setdefault(page_key(result["url"]), Page(
                url=result["url"], title=result["title"] or site_host, text=text, read_on=result.get("published"), snippet=True))
    return {"results": results}


async def read_page(url: str, tool_context: ToolContext) -> dict:
    """Reads one public web page and returns its text. Only pages read with this tool can be quoted in a finding.

    Args:
        url: The full address of the page, starting with https://
    """
    run, who = run_of(tool_context), tool_context.agent_name
    if not re.match(r"^https?://[^\s/]+\.[^\s/]+", url or ""):
        return {"error": "That is not a full web address."}
    if page_key(url) not in run.pages:
        refused = _spend(run, who)
        if refused:
            return {"error": refused}
    _progress(run, who, f"reading {host_of(url)}")
    page = await load_page(run, url)
    if isinstance(page, str):
        snippet = run.snippets.get(page_key(url))
        if snippet:
            return {"error": page, "search_result_text": snippet.text,
                    "note": "The page itself is blocked. You may quote from search_result_text in a finding for this address."}
        return {"error": page}
    moved = host_of(page.url) != host_of(url)
    return {
        "url": page.url,
        "title": page.title,
        "read_today": bool(page.read_on),
        "names_business": run.names_business(f"{page.title} {page.text}", page.url),
        **({"note": f"The address led to another website: {host_of(page.url)}."} if moved else {}),
        "text": page.text[: settings.PAGE_CHARS],
        "cut_off": len(page.text) > settings.PAGE_CHARS,
        "more_pages_of_this_site": site_links(page),
        "social_links": sorted(set(SOCIAL_LINK.findall(page.text)))[:8],
    }


def record_finding(
    title: str,
    source_url: str,
    quote: str,
    why_it_matters: str,
    kind: str,
    action: str,
    tool_context: ToolContext,
    suggested_text: str = "",
    on_your_side: str = "",
    steps: list[str] | None = None,
) -> dict:
    """Records one finding for the owner. It is refused unless the quote is on the page at source_url.

    Args:
        title: One sentence the owner understands at once, about them. Under 110 characters.
        source_url: The page the quote is from. Must have been read with read_page.
        quote: A passage copied exactly from that page, one continuous piece of 8 to 200 characters.
        why_it_matters: One or two plain sentences: what this costs the owner in customers or money.
        kind: What kind of thing this is. One of: website_text (wording to add or change on the owner's own website),
            listing (wrong or missing information on an outside listing, map or directory), review (a review or
            complaint to answer or act on), social_post (something to post or change on social media), setup
            (something to set up: online booking, ordering, gift cards, a profile to claim), decision (two sources
            disagree and the owner must say which is right), insight (worth knowing, no single fix).
            Choose what the finding really is. Do not turn everything into website wording.
        action: The next step, as a short instruction of at most 8 words. For an insight: what to keep in mind.
        suggested_text: Optional. Only when the fix is wording: text for the website, a post, or a reply to a
            review that the owner can paste, with blanks like [your price] for facts you do not know.
            Leave empty for every other kind.
        on_your_side: Optional. What the owner's own website or profile says about this today.
        steps: Two to four short steps the owner follows to get this done, each under 14 words and specific to
            this finding (name the site, the page, the setting). Leave empty only for an insight.
    """
    run, who = run_of(tool_context), tool_context.agent_name
    if who not in SECTIONS:
        return {"ok": False, "error": "Only the researchers record findings."}
    mine = [finding for finding in run.findings if finding["section"] == who]
    if len(mine) >= settings.FINDINGS_PER_SPECIALIST:
        return {"ok": False, "error": "You have recorded enough findings. Finish now."}
    page = run.pages.get(page_key(source_url)) or run.snippets.get(page_key(source_url))
    if not page:
        return {"ok": False, "error": "That page has not been read. Read it with read_page first, then quote from it."}
    own = host_of(run.url)
    source_host = host_of(page.url)
    if who == "competitors":
        if source_host == own or LISTING.search(source_host):
            return {"ok": False, "error": "A competitor finding must quote the competitor's own website, not a directory, a social network or the owner's site."}
    elif who in ("social", "reviews") and not run.names_business(f"{page.title} {page.text}", page.url):
        return {"ok": False, "error": "That page does not name this business or link to its website, so it may be about another business with a similar name. Leave it out."}
    quote = " ".join(quote.split())
    if not 8 <= len(quote) <= 240:
        return {"ok": False, "error": "The quote must be 8 to 200 characters."}
    if plain(quote) not in plain(page.text):
        return {"ok": False, "error": "That quote is not on the page word for word. Copy one continuous passage exactly as it is written there."}
    if any(finding["source_url"] == page.url and plain(finding["quote"]) == plain(quote) for finding in run.findings):
        return {"ok": False, "error": "This quote is already used in a finding."}
    finding = {
        "section": who,
        "title": title.strip()[:160],
        "source_url": page.url,
        "source_title": page.title or host_of(page.url),
        "read_on": page.read_on,
        "quote": quote,
        "kind": kind.strip().lower() if kind.strip().lower() in KINDS else "insight",
        "why": why_it_matters.strip()[:600],
        "action": action.strip()[:90],
        "suggested_text": suggested_text.strip()[:900],
        "on_your_side": on_your_side.strip()[:400],
        "steps": [str(step).strip()[:140] for step in (steps or []) if str(step).strip()][:4],
        "from_search": page.snippet,
    }
    run.findings.append(finding)
    finding["id"] = f"{who}.f{len(mine) + 1}"
    run.emit({"type": "finding", "key": who, "id": finding["id"], "title": finding["title"]})
    _progress(run, who, f"{len(mine) + 1} found")
    return {"ok": True, "recorded": len(mine) + 1, "room_for": settings.FINDINGS_PER_SPECIALIST - len(mine) - 1}


def save_profile(
    name: str, kind: str, area: str, summary: str, tool_context: ToolContext, social_links: list[str] | None = None
) -> dict:
    """Saves who the business is, for the researchers.

    Args:
        name: The business's name as customers know it.
        kind: What kind of business it is, in a few words, for example "Irish pub and restaurant".
        area: Where it is: neighbourhood and city.
        summary: One sentence the owner would agree with: what it sells and to whom.
        social_links: Addresses of the business's own social media profiles, if the website links to them.
    """
    run = run_of(tool_context)
    run.profile = {
        "name": name.strip()[:120],
        "kind": kind.strip()[:120],
        "area": area.strip()[:120],
        "summary": summary.strip()[:400],
        "social_links": [link for link in (social_links or []) if link.startswith("http")][:8],
    }
    run.mark("profile")
    return {"ok": True}


def set_plan(order: list[str], headline: str, tool_context: ToolContext) -> dict:
    """Saves the order in which the owner should act on the findings.

    Args:
        order: Finding ids, the one to do first at the start. Leave out findings that are weak or repeat another one.
        headline: One sentence for the owner that sums up the most important thing found.
    """
    run = run_of(tool_context)
    known = {finding["id"] for finding in run.findings}
    kept = [finding_id for finding_id in dict.fromkeys(order) if finding_id in known]
    if not kept:
        return {"ok": False, "error": "None of these ids exist. Use the ids from the list."}
    run.plan = {"order": kept, "headline": headline.strip()[:300]}
    run.mark("plan")
    return {"ok": True}
