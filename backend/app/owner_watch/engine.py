"""Durable daily competitor checks. The database, not the web worker, owns the lease."""
from __future__ import annotations

import asyncio
import ipaddress
import json
import logging
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from app.services.keenable_client import KeenableResearchClient

DAY = 86400
RETRY = 3600
LEASE = 1800
MAX_ACTIVE = 2
DEFAULT_DB = Path(__file__).resolve().parents[2] / ".data" / "owner_watches.sqlite3"
log = logging.getLogger(__name__)


def _iso(value):
    return datetime.fromtimestamp(value, timezone.utc).isoformat() if value is not None else None


def _targets(items, limit):
    selected = []
    seen = set()
    for item in items:
        name = str(item["name"]).strip()
        url = str(item["url"]).strip()
        parsed = urlsplit(url)
        host = (parsed.hostname or "").lower().rstrip(".")
        if (not name or len(name) > 250 or len(url) > 2048 or parsed.scheme not in {"http", "https"}
                or not host or "." not in host or host.endswith((".localhost", ".local", ".internal"))
                or parsed.username is not None or parsed.password is not None or parsed.port not in (None, 80, 443)):
            raise ValueError("Choose a competitor with a public website.")
        try:
            addr = ipaddress.ip_address(host)
        except ValueError:
            addr = None
        if addr and not addr.is_global:
            raise ValueError("Choose a competitor with a public website.")
        if url not in seen:
            selected.append({"name": name, "url": url})
            seen.add(url)
    if len(selected) > limit:
        raise ValueError(f"Choose up to {limit} competitors.")
    return selected


def _delta(before, after):
    # Bound the data sent to Hermes while preserving text around the actual edit.
    left, right = before.split(), after.split()
    previous, current = [], []
    for tag, a, b, c, d in SequenceMatcher(None, left, right).get_opcodes():
        if tag == "equal":
            continue
        previous.append(" ".join(left[max(0, a-8):min(b+8, a+100)]))
        current.append(" ".join(right[max(0, c-8):min(d+8, c+100)]))
        if len(current) == 3:
            break
    return " … ".join(previous)[:1200], " … ".join(current)[:1200]


async def _summarize(settings, preferences, changes):
    from .hermes import summarize
    return await summarize(settings, preferences, changes)


class OwnerWatches:
    def __init__(self, settings, db_path=None):
        self.settings = settings
        api_base = getattr(settings, "creem_api_base", "").rstrip("/")
        self.live = api_base == "https://api.creem.io/v1"
        self._test_creem = (
            "test-api" in api_base.lower()
            or getattr(settings, "creem_api_key", "").strip().startswith("creem_test_")
        )
        self.path = Path(db_path or os.environ.get("OWNER_WATCH_DB") or DEFAULT_DB)
        self._wake = asyncio.Event()
        self._scheduler = None
        self._tasks = {}
        self._initialized = False
        self._fetcher = None

    @contextmanager
    def _db(self, *, write=False):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        try:
            if not self._initialized:
                db.executescript("""
                CREATE TABLE IF NOT EXISTS watch (
                    job TEXT PRIMARY KEY, business TEXT NOT NULL, targets TEXT NOT NULL,
                    available TEXT NOT NULL, preferences TEXT NOT NULL, enabled INTEGER NOT NULL,
                    revision INTEGER NOT NULL DEFAULT 1, due REAL, checked REAL, message TEXT NOT NULL,
                    error INTEGER NOT NULL DEFAULT 0, lease TEXT, expires REAL,
                    snapshots TEXT NOT NULL DEFAULT '{}', feed TEXT NOT NULL DEFAULT '[]',
                    subscription_id TEXT
                );
                CREATE INDEX IF NOT EXISTS watch_due ON watch(enabled,due);
                CREATE TABLE IF NOT EXISTS billing(job TEXT PRIMARY KEY, entitled INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS paid_reports(job TEXT PRIMARY KEY, report TEXT NOT NULL, dossier TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS pro_setup(job TEXT PRIMARY KEY, lease_until REAL NOT NULL, telemetry TEXT);
                CREATE TABLE IF NOT EXISTS checkout_bindings(id TEXT PRIMARY KEY, job TEXT NOT NULL, plan TEXT NOT NULL,
                    product TEXT NOT NULL, paid INTEGER NOT NULL DEFAULT 0, subscription TEXT UNIQUE,
                    active INTEGER NOT NULL DEFAULT 0, terminal INTEGER NOT NULL DEFAULT 0);
                CREATE INDEX IF NOT EXISTS checkout_job ON checkout_bindings(job,plan);
                """)
                if "subscription_id" not in {col[1] for col in db.execute("PRAGMA table_info(watch)")}:
                    db.execute("ALTER TABLE watch ADD COLUMN subscription_id TEXT")
                self._initialized = True
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db
            db.commit()
        finally:
            db.close()

    def read(self, job_id):
        if not self.path.exists():
            return None
        with self._db() as db:
            r = db.execute("""SELECT w.*, coalesce(b.entitled,1) entitled FROM watch w
                           LEFT JOIN billing b ON b.job=w.job WHERE w.job=?""", (job_id,)).fetchone()
        if not r:
            return None
        unbound = self.live and not r["subscription_id"]
        checking = bool(r["lease"] and r["expires"] > time.time())
        if not r["enabled"] or unbound:
            status = "paused"
        elif checking:
            status = "checking"
        elif r["error"]:
            status = "error"
        elif r["checked"] and r["due"] > time.time():
            status = "ready"
        else:
            status = "scheduled"
        return dict(job_id=r["job"], business=r["business"], targets=json.loads(r["targets"]),
                    available=json.loads(r["available"]), entitled=bool(r["entitled"]) and not unbound,
                    preferences=r["preferences"], enabled=bool(r["enabled"]) and not unbound, status=status,
                    last_checked_at=_iso(r["checked"]), next_check_at=None if unbound else _iso(r["due"]),
                    message=("Confirm your monthly payment to start your watch." if unbound else
                             "Checking the selected websites." if status == "checking" else r["message"]),
                    alerts=json.loads(r["feed"]))

    def set_entitled(self, job_id, entitled):
        with self._db(write=True) as db:
            db.execute("INSERT INTO billing VALUES(?,?) ON CONFLICT(job) DO UPDATE SET entitled=excluded.entitled",
                       (job_id, bool(entitled)))
            if not entitled:
                db.execute("""UPDATE watch SET enabled=0, due=NULL, error=0, revision=revision+1,
                           message='Your watch is paused because your monitoring plan is inactive.' WHERE job=?""",
                           (job_id,))
        self._wake.set()
        return self.read(job_id)

    def save(self, job_id, business, targets, preferences, enabled, *, available=None, subscription_id=None):
        selected = _targets(targets, 5)
        preferences = preferences.strip()
        if len(preferences) > 800:
            raise ValueError("Keep your instructions under 801 characters.")
        if enabled and not selected:
            raise ValueError("Choose at least one competitor to start your watch.")
        now = time.time()
        with self._db(write=True) as db:
            billing = db.execute("SELECT entitled FROM billing WHERE job=?", (job_id,)).fetchone()
            if enabled and billing and not billing[0]:
                raise PermissionError("An active monitoring plan is needed to start this watch.")
            old = db.execute("SELECT * FROM watch WHERE job=?", (job_id,)).fetchone()
            if self.live and enabled and not (subscription_id or (old and old["subscription_id"])):
                raise PermissionError("Confirm your monthly payment before starting this watch.")
            options = _targets(available, 100) if available is not None else (
                json.loads(old["available"]) if old else selected)
            allowed = {item["url"] for item in options}
            if any(item["url"] not in allowed for item in selected):
                raise ValueError("Select competitors from this report.")
            targets_json, options_json = json.dumps(selected), json.dumps(options)
            if old and old["targets"] == targets_json and old["preferences"] == preferences and bool(old["enabled"]) == enabled:
                db.execute("UPDATE watch SET available=?, business=? WHERE job=?", (options_json, business, job_id))
            else:
                # Edits invalidate in-flight work and retain history only for continuously watched targets.
                snapshots = json.loads(old["snapshots"]) if old and old["enabled"] and enabled else {}
                snapshots = {t["url"]: snapshots[t["url"]] for t in selected if t["url"] in snapshots}
                message = "Your next check is queued." if enabled else "Your watch is paused."
                db.execute("""INSERT INTO watch(job,business,targets,available,preferences,enabled,due,message,snapshots)
                           VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(job) DO UPDATE SET
                           business=excluded.business, targets=excluded.targets, available=excluded.available,
                           preferences=excluded.preferences, enabled=excluded.enabled, due=excluded.due,
                           message=excluded.message, snapshots=excluded.snapshots, revision=watch.revision+1, error=0""",
                           (job_id, business, targets_json, options_json, preferences, bool(enabled),
                            now if enabled else None, message, json.dumps(snapshots)))
            if subscription_id and (not old or subscription_id != old["subscription_id"]):
                db.execute("UPDATE watch SET subscription_id=?, revision=revision+1 WHERE job=?", (subscription_id, job_id))
        self._wake.set()
        return self.read(job_id)

    def _claim(self, job_id):
        if not self.path.exists():
            return None
        now = time.time()
        with self._db(write=True) as db:
            active = db.execute("SELECT COUNT(*) FROM watch WHERE expires>?", (now,)).fetchone()[0]
            if active >= MAX_ACTIVE:
                return None
            condition = "job=?" if job_id is not None else "due<=?"
            row = db.execute(f"""SELECT * FROM watch WHERE enabled=1 AND {condition}
                             AND (expires IS NULL OR expires<=?) ORDER BY due LIMIT 1""",
                             (job_id if job_id is not None else now, now)).fetchone()
            if not row:
                return None
            token = secrets.token_urlsafe(18)
            db.execute("UPDATE watch SET lease=?, expires=? WHERE job=?", (token, now+LEASE, row["job"]))
            return dict(row), token

    def _enqueue(self, claim):
        row, token = claim
        task = asyncio.create_task(self._work(*claim))
        self._tasks[task] = (row["job"], token)
        task.add_done_callback(lambda done: self._tasks.pop(done, None))

    async def check(self, job_id):
        watch = self.read(job_id)
        if not watch or not watch["enabled"]:
            raise ValueError("Start your watch before checking for changes.")
        claim = self._claim(job_id)
        if claim:
            self._enqueue(claim)
        elif watch["status"] != "checking":
            with self._db(write=True) as db:
                db.execute("""UPDATE watch SET due=?, error=0, message='Your next check is queued.'
                           WHERE job=? AND enabled=1 AND (lease IS NULL OR expires<=?)""",
                           (time.time(), job_id, time.time()))
            self._wake.set()
        return self.read(job_id)

    async def _collect(self, row):
        targets = json.loads(row["targets"])
        if self._fetcher is None:
            self._fetcher = KeenableResearchClient(self.settings)
        pages = await self._fetcher.fetch_pages([t["url"] for t in targets], max_chars=16000, include_links=0)
        now = time.time()
        snapshots = json.loads(row["snapshots"])
        baseline_count = 0
        changes = []
        missing = []
        for target in targets:
            url = target["url"]
            content = " ".join((pages.get(url, {}).get("content") or "").split())[:16000]
            if not content:
                missing.append(target["name"])
                continue
            prev = snapshots.get(url)
            if not prev:
                baseline_count += 1
            elif prev["text"] != content:
                before, after = _delta(prev["text"], content)
                changes.append({**target, "before": before, "after": after,
                                "previously_seen_at": _iso(prev["at"])})
            snapshots[url] = {"text": content, "at": now}
        results = await _summarize(self.settings, row["preferences"], changes) if changes else []
        distinct = set()
        alerts = []
        for result in results:
            index = result["index"]
            if type(index) is not int or not 0 <= index < len(changes):
                raise ValueError("Unmatched change")
            if index in distinct:
                continue
            reason, action = result["reason"].strip(), result["action"].strip()
            if not reason or not action:
                raise ValueError("Incomplete alert")
            distinct.add(index)
            alerts.append({**changes[index], "reason": reason[:900], "action": action[:900],
                           "observed_at": _iso(now)})
        if missing:
            message = "Couldn’t read " + ", ".join(missing) + ". We’ll try again in an hour."
        elif alerts:
            message = f"{len(alerts)} new update{'s' if len(alerts) != 1 else ''} for your business."
        elif baseline_count:
            message = "Starting pages saved. Future checks will look for changes."
        else:
            message = "No new changes matched your instructions."
        return snapshots, alerts, message, bool(missing), len(missing) < len(targets)

    async def _work(self, row, token):
        try:
            try:
                if ((self.live and not row["subscription_id"]) or
                        (not self._test_creem and row["subscription_id"] and not await self._billing_active(row["subscription_id"]))):
                    with self._db(write=True) as db:
                        if db.execute("SELECT 1 FROM watch WHERE job=? AND revision=? AND lease=?",
                                      (row["job"], row["revision"], token)).fetchone():
                            db.execute("UPDATE checkout_bindings SET active=0 WHERE job=? AND subscription=?",
                                       (row["job"], row["subscription_id"]))
                            other = db.execute("""SELECT subscription FROM checkout_bindings WHERE job=? AND active=1
                                                  ORDER BY rowid DESC LIMIT 1""", (row["job"],)).fetchone()
                            if other:
                                db.execute("UPDATE watch SET subscription_id=?,due=?,revision=revision+1 WHERE job=?",
                                           (other[0], time.time(), row["job"]))
                            else:
                                db.execute("""UPDATE watch SET enabled=0,due=NULL,error=0,revision=revision+1,
                                     message='Your watch is paused because your monitoring plan is inactive.'
                                     WHERE job=?""", (row["job"],))
                                db.execute("INSERT OR REPLACE INTO billing VALUES (?,0)", (row["job"],))
                    return
                snapshots, alerts, message, retry, checked_any = await asyncio.wait_for(
                    self._collect(row), timeout=LEASE-120)
            except Exception as exc:
                log.warning("Competitor watch check could not finish (%s)", type(exc).__name__)
                snapshots, alerts, retry, checked_any = json.loads(row["snapshots"]), [], True, False
                message = "We couldn’t finish checking your competitors. We’ll try again in an hour."
            now = time.time()
            feed = (alerts + json.loads(row["feed"]))[:50]
            with self._db(write=True) as db:
                db.execute("""UPDATE watch SET snapshots=?, feed=?, due=?, checked=?, message=?, error=?
                           WHERE job=? AND revision=? AND enabled=1 AND lease=?""",
                           (json.dumps(snapshots), json.dumps(feed), now+(RETRY if retry else DAY),
                            now if checked_any else row["checked"], message, retry, row["job"], row["revision"], token))
        finally:
            with self._db(write=True) as db:
                db.execute("UPDATE watch SET lease=NULL,expires=NULL WHERE job=? AND lease=?", (row["job"], token))
            self._wake.set()

    async def _billing_active(self, subscription_id):
        async with httpx.AsyncClient(timeout=12, trust_env=False) as client:
            result = await client.get("https://api.creem.io/v1/subscriptions",
                                      params={"subscription_id": subscription_id},
                                      headers={"x-api-key": self.settings.creem_api_key})
        result.raise_for_status()
        subscription = result.json()
        if subscription.get("id") != subscription_id or subscription.get("mode") != "prod":
            raise ValueError("Unable to verify subscription")
        if subscription.get("status") in {"active", "trialing", "scheduled_cancel"}:
            return True
        if subscription.get("status") in {"canceled", "expired", "unpaid", "paused", "past_due"}:
            return False
        raise ValueError("Subscription state is unresolved")

    async def _schedule(self):
        while True:
            self._wake.clear()
            try:
                while claim := self._claim(None):
                    self._enqueue(claim)
            except sqlite3.Error as exc:
                log.warning("Competitor watch scheduler will retry (%s)", type(exc).__name__)
            try:
                await asyncio.wait_for(self._wake.wait(), timeout=30)
            except asyncio.TimeoutError:
                pass

    async def start_scheduler(self):
        if not self._scheduler or self._scheduler.done():
            self._scheduler = asyncio.create_task(self._schedule())

    async def stop_scheduler(self):
        owned = list(self._tasks.values())
        tasks = list(self._tasks)
        if self._scheduler:
            tasks.append(self._scheduler)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        # Tasks cancelled before their first coroutine step never enter _work's finally.
        if owned:
            with self._db(write=True) as db:
                db.executemany("UPDATE watch SET lease=NULL,expires=NULL WHERE job=? AND lease=?", owned)
        if isinstance(self._fetcher, KeenableResearchClient) and self._fetcher._sdk:
            await self._fetcher._sdk.aclose()
            self._fetcher = None
        self._scheduler = None
