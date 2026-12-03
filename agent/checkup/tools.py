"""
The tools the agents can call. Every look at the web goes through Keenable, and every finding
goes through record_finding, which refuses a finding whose quote is not on a page that was read.
"""
import re

from google.adk.tools import ToolContext

from . import keenable, settings
from .run import RUNS, Page, Run, host_of, page_key, plain

# The four researchers. The key is the agent's name and the id of its card; the value is the card's title.
SECTIONS = {
    "website": "Your website",
    "social": "Your social media",
    "reviews": "Reviews and listings",
    "competitors": "What your competitors offer",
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


async def load_page(run: Run, url: str) -> Page | str:
    """Reads one page (live first, then Keenable's stored copy) and keeps it for the quote check."""
    known = run.pages.get(page_key(url))
    if known:
        return known
    problem = "could not be read"
    for live in (True, False):
        try:
            page = await keenable.fetch(url, live)
        except Exception as error:  # noqa: BLE001 - any failure means: try the other way, then give up
            problem = str(error)[:160]
            continue
        text = page["content"]
        if len(text) < 80:
            problem = "the page had almost no text"
            continue
        if "instagram.com" in host_of(page["url"]) and LOGIN_WALL.search(text[:1500]):
            return "Instagram shows a login wall here. This page cannot be read."
        saved = Page(url=page["url"], title=page["title"], text=text, read_on=run.today() if live else None)
        run.pages[page_key(url)] = saved
        run.pages[page_key(page["url"])] = saved
        return saved
    return f"This page could not be read ({problem})."


async def search_web(query: str, tool_context: ToolContext, site: str = "") -> dict:
    """Searches the web and returns up to 6 results (url, title, snippet).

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
        return {"results": await keenable.search(query, site.strip())}
    except Exception as error:  # noqa: BLE001
        return {"error": f"The search failed ({str(error)[:120]}). Try other words or move on."}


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
        return {"error": page}
    return {
        "url": page.url,
        "title": page.title,
        "read_today": bool(page.read_on),
        "text": page.text[: settings.PAGE_CHARS],
        "cut_off": len(page.text) > settings.PAGE_CHARS,
        "social_links": sorted(set(SOCIAL_LINK.findall(page.text)))[:8],
    }


def record_finding(
    title: str,
    source_url: str,
    quote: str,
    why_it_matters: str,
    action: str,
    tool_context: ToolContext,
    suggested_text: str = "",
    on_your_side: str = "",
) -> dict:
    """Records one finding for the owner. It is refused unless the quote is on the page at source_url.

    Args:
        title: One sentence the owner understands at once, about them. Under 110 characters.
        source_url: The page the quote is from. Must have been read with read_page.
        quote: A passage copied exactly from that page, one continuous piece of 8 to 200 characters.
        why_it_matters: One or two plain sentences: what this costs the owner in customers or money.
        action: What to do, as a short instruction of at most 8 words.
        suggested_text: Optional. Text the owner can paste, or concrete steps. Use blanks like [your price] for facts you do not know.
        on_your_side: Optional. What the owner's own website or profile says about this today.
    """
    run, who = run_of(tool_context), tool_context.agent_name
    if who not in SECTIONS:
        return {"ok": False, "error": "Only the researchers record findings."}
    mine = [finding for finding in run.findings if finding["section"] == who]
    if len(mine) >= settings.FINDINGS_PER_SPECIALIST:
        return {"ok": False, "error": "You have recorded enough findings. Finish now."}
    page = run.pages.get(page_key(source_url))
    if not page:
        return {"ok": False, "error": "That page has not been read. Read it with read_page first, then quote from it."}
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
        "why": why_it_matters.strip()[:600],
        "action": action.strip()[:90],
        "suggested_text": suggested_text.strip()[:900],
        "on_your_side": on_your_side.strip()[:400],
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
    return {"ok": True}
