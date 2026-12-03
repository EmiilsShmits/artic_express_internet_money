"""One check-up run: what was read, what was found, and the events the web process follows."""
import asyncio
import re
import time
from dataclasses import dataclass, field
from datetime import date
from urllib.parse import urlsplit


def page_key(url: str) -> str:
    """The same page under slightly different addresses gets the same key."""
    parts = urlsplit(url if "//" in url else f"https://{url}")
    host = parts.netloc.lower().removeprefix("www.")
    return f"{host}{parts.path.rstrip('/')}{'?' + parts.query if parts.query else ''}"


def host_of(url: str) -> str:
    return urlsplit(url if "//" in url else f"https://{url}").netloc.lower().removeprefix("www.")


def plain(text: str) -> str:
    """For comparing a quote with a page: case, quotes, markdown marks and spacing do not count."""
    text = text.lower().translate(str.maketrans("‘’“”–—", "''\"\"--"))
    text = re.sub(r"[*_#>`\[\]()|\\]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


# Directories, maps, social networks and marketplaces: never a competitor's own website.
LISTING = re.compile(
    r"(^|\.)(google|facebook|instagram|tiktok|linkedin|youtube|x|twitter|tripadvisor|yelp|foursquare|wolt|foodora|bolt|"
    r"fresha|treatwell|booksy|trustpilot|keenable|wikipedia|reddit|pinterest|apple|bing|yellowpages|finder|fonecta|"
    r"teatmik|inforegister|visittallinn|visitestonia|myhelsinki|timeout|restaurantguru|thefork|lonelyplanet|booking|"
    r"airbnb|untappd|eat|menu|kartta)\."
)

# What a blocked or missing page starts with. Such a page is no evidence.
BLOCKED = re.compile(
    r"^(access denied|403 forbidden|404 not found|page not found|just a moment|checking your browser|"
    r"attention required|verify you are human|are you a robot|enable javascript)\b", re.I
)

# Pages of the owner's own site where customers choose, book or buy.
CUSTOMER_PAGE = re.compile(
    r"book|reserv|menu|service|pricing|price|shop|product|collection|offer|contact|hours|event|lunch|food|drink|"
    r"tuote|kauppa|hinnasto|palvelu|ajanvaraus|yhteys|varaa|ruoka|juoma|lounas|tapahtum|aukiolo", re.I
)
MARKDOWN_LINK = re.compile(r"\[[^\]]*\]\(([^\s)]+)\)")


def letters(text: str) -> str:
    """Only letters and digits, lower case: "Psh-ka" and "PSH KA" become the same."""
    return re.sub(r"[\W_]+", "", text.lower())


def mentions(text: str, name: str) -> bool:
    """True when the text names the business, however it is spaced or hyphenated."""
    wanted = letters(re.sub(r"^(the|a)\s+", "", name.strip(), flags=re.I))
    return len(wanted) >= 3 and wanted in letters(text)


@dataclass
class Page:
    url: str
    title: str
    text: str
    read_on: str | None  # set when the page was read live today
    snippet: bool = False  # only the search result's short text, not the page itself


@dataclass
class Run:
    id: str
    url: str
    instagram: str = ""
    started: float = field(default_factory=time.time)
    status: str = "running"  # running | done | failed
    pages: dict[str, Page] = field(default_factory=dict)
    snippets: dict[str, Page] = field(default_factory=dict)  # search results, usable as evidence when a page is blocked
    preread: set[str] = field(default_factory=set)  # addresses of the owner's pages read before the researchers start
    loading: dict[str, asyncio.Task] = field(default_factory=dict)  # pages being read right now, so nobody reads one twice
    marks: dict[str, float] = field(default_factory=dict)  # when each step ended, in seconds from the start
    findings: list[dict] = field(default_factory=list)
    web_calls: dict[str, int] = field(default_factory=dict)
    model_calls: int = 0
    profile: dict = field(default_factory=dict)
    plan: dict = field(default_factory=dict)
    events: list[dict] = field(default_factory=list)
    result: dict | None = None
    error: str | None = None
    _changed: asyncio.Condition = field(default_factory=asyncio.Condition)

    def seconds(self) -> float:
        return time.time() - self.started

    def mark(self, step: str) -> None:
        self.marks.setdefault(step, round(self.seconds(), 1))

    def names_business(self, text: str, url: str = "") -> bool:
        """True when a page or search result is about this business: it names it or links to its website."""
        own = host_of(self.url)
        if url and host_of(url) == own:
            return True
        label = own.split(".")[0]
        haystack = f"{text} {url}"
        if own in haystack.lower() or (len(label) >= 5 and label in letters(haystack)):
            return True
        name = self.profile.get("name") or ""
        return bool(name) and mentions(haystack, name)

    def emit(self, event: dict) -> None:
        self.events.append(event)
        asyncio.get_running_loop().create_task(self._wake())

    async def _wake(self) -> None:
        async with self._changed:
            self._changed.notify_all()

    async def stream(self, after: int = 0):
        """Every event from number `after` on, then new ones as they happen, until the run is over."""
        sent = after
        while True:
            while sent < len(self.events):
                yield self.events[sent]
                sent += 1
            if self.status != "running" and sent >= len(self.events):
                return
            async with self._changed:
                try:
                    await asyncio.wait_for(self._changed.wait(), timeout=10)
                except asyncio.TimeoutError:
                    pass

    def today(self) -> str:
        return date.today().isoformat()


RUNS: dict[str, Run] = {}
