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


@dataclass
class Page:
    url: str
    title: str
    text: str
    read_on: str | None  # set when the page was read live today


@dataclass
class Run:
    id: str
    url: str
    instagram: str = ""
    started: float = field(default_factory=time.time)
    status: str = "running"  # running | done | failed
    pages: dict[str, Page] = field(default_factory=dict)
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
