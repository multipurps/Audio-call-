"""Pre-call context resolution and live persistence against the app database.

The ACAF handshake only carries ids (`sessionId` = ``call-{platform_call_id}``,
``platform``, ``userId``). Everything the model needs for a *person-centred*
call — who is being called, the user's objective, what was discussed last
time — already lives in the app's ``calls`` row (sql/017) and the ``memories``
table. This module is the single place that talks to Supabase REST with the
service-role key:

  * :func:`resolve_call_context` — called once at call start. The row is
    written by Vercel just before the carrier dials, so the lookup retries
    against a bounded deadline (``ASSISTANT_CONTEXT_TIMEOUT_SECS``, default
    20s) instead of failing the call over a few hundred milliseconds of race.
    Returns ``None`` (call proceeds with the default prompt, no persistence)
    in mock mode or without Supabase credentials.
  * :class:`CallContext` — the resolved row plus everything written back:
    status transitions (queued/ringing -> in_progress -> terminal) and the
    end-of-call report that triggers the app's shared summary pipeline.
  * :class:`TranscriptLog` — live transcript for one call. Entries are
    appended per turn (speaker + text + timestamp) and flushed as a debounced
    full-array ``PATCH``: idempotent, so a retried write can never duplicate
    a turn, and the app's realtime channel picks up every flush for the
    live-call screen.

Secrets: only ever sent as headers to Supabase/the app API. Never logged;
log lines carry ids, counts and statuses only.
"""

from __future__ import annotations

import asyncio
import contextlib
import re
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

import httpx
from loguru import logger
from app import brain_core

from app.call_state import (
    ATTEMPT_WINDOW_SECS,
    AttemptContext,
    derive_attempts,
    in_chain,
    is_diagnostic_text,
    is_retry_command,
)
from app.config import Settings

#: Statuses after which a call is finished. Mirrors the app's vocabulary
#: (api/social-calling.js + lib/callSession.js).
TERMINAL_STATUSES = ("completed", "no_answer", "failed", "busy", "canceled")

#: How long to wait after the pipeline ends before checking whether the
#: carrier already reported the outcome. WaCalls/mp-relay post their own
#: reportRelayOutcome within about a second of hangup; waiting briefly means
#: we normally skip ours entirely and the carrier's (more accurate) status
#: wins. We only report when nothing else did, so the row cannot sit on
#: "ringing" forever.
END_REPORT_DELAY_SECS = 2.5

#: Transcript entries beyond this are dropped (oldest first out of the
#: prompt-relevant window): a 30-minute call with a chatty caller must not
#: grow an unbounded jsonb row on every flush.
MAX_TRANSCRIPT_ENTRIES = 400
MAX_ENTRY_CHARS = 2000

#: Cheap defence against secrets that were stored as "memories" by mistake —
#: the JS side sanitises on write, this catches older rows on read.
_SECRET_PATTERNS = re.compile(
    r"(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|"
    r"(api[_-]?key|secret|password|token)\s*[:=]\s*\S+)",
    re.IGNORECASE,
)


def _log(level: str, session_id: str, event: str, **fields: Any) -> None:
    """Session-scoped log line; ids/counts only, never content or secrets."""
    parts = " ".join(f"{key}={value}" for key, value in fields.items())
    logger.log(level, f"[call {session_id}] {event}" + (f" {parts}" if parts else ""))


def _iso_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def _is_uuid(value: str) -> bool:
    try:
        import uuid

        uuid.UUID(value)
        return True
    except (ValueError, AttributeError, TypeError):
        return False


class _Rest:
    """Minimal Supabase/PostgREST client (service role, REST only).

    Deliberately not supabase-py: the service needs three verbs (select,
    patch, and one app-API POST) and httpx is already a transitive dependency
    of the stack. Fewer moving parts in the call path.
    """

    def __init__(self, base_url: str, service_key: str, timeout_secs: float = 5.0) -> None:
        self._base = base_url.rstrip("/")
        self._headers = {
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
        }
        self._client = httpx.AsyncClient(timeout=timeout_secs)

    async def aclose(self) -> None:
        with contextlib.suppress(Exception):
            await self._client.aclose()

    async def select(
        self,
        table: str,
        *,
        select: str,
        filters: dict[str, str],
        limit: int | None = None,
        order: str | None = None,
    ) -> list[dict[str, Any]]:
        params: list[tuple[str, str]] = [("select", select)]
        for key, value in filters.items():
            params.append((key, value))
        if order:
            params.append(("order", order))
        if limit is not None:
            params.append(("limit", str(limit)))
        resp = await self._client.get(
            f"{self._base}/rest/v1/{table}", params=params, headers=self._headers
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"select {table} failed: HTTP {resp.status_code} {_err_snippet(resp)}")
        data = resp.json()
        return data if isinstance(data, list) else []

    async def patch(self, table: str, *, match: dict[str, str], body: dict[str, Any]) -> None:
        params = [(key, value) for key, value in match.items()]
        resp = await self._client.patch(
            f"{self._base}/rest/v1/{table}",
            params=params,
            headers={**self._headers, "Prefer": "return=minimal"},
            json=body,
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"patch {table} failed: HTTP {resp.status_code} {_err_snippet(resp)}")


def _err_snippet(resp: Any) -> str:
    """PostgREST's error body ("column calls.answered_at does not exist") says
    exactly what is wrong and holds no secrets; the bare status code did not."""
    try:
        return (resp.text or "")[:200]
    except Exception:  # noqa: BLE001
        return ""


#: Mirrors lib/callLanguages.js (the app's Settings language list).
LANGUAGE_NAMES = {
    "en": "English", "es": "Spanish", "fr": "French", "pt": "Portuguese", "de": "German",
    "ha": "Hausa", "yo": "Yoruba", "ig": "Igbo", "sw": "Swahili", "ar": "Arabic",
    "hi": "Hindi", "zh": "Chinese",
}


async def _fetch_profile(rest, *, user_id) -> dict[str, str]:
    """Language, name and country of the person the call speaks as.

    Best-effort and tolerant of an un-migrated schema: ``country`` only exists
    after sql/022, and PostgREST rejects a select naming a missing column, so
    fall back to fewer columns rather than losing the name or the language.
    """
    for columns in ("language,name,country", "language,name", "language"):
        try:
            rows = await rest.select("profiles", select=columns, filters={"user_id": f"eq.{user_id}"}, limit=1)
        except Exception:  # noqa: BLE001 - try with fewer columns
            continue
        row = rows[0] if rows else {}
        code = str(row.get("language") or "en").lower()
        return {
            "language": code if code in LANGUAGE_NAMES else "en",
            "name": str(row.get("name") or "").strip(),
            "country": str(row.get("country") or "").strip(),
        }
    return {"language": "en", "name": "", "country": ""}


async def _fetch_remaining_credits(rest, *, user_id) -> float | None:
    """Credits left (limit + bonus - used), mirroring lib/billing.js
    remainingMinutes. None when unreadable: placement already failed closed
    on an unreadable balance, so the engine must not invent a cap here."""
    if not user_id:
        return None
    try:
        rows = await rest.select(
            "user_usage",
            select="call_minutes_used, monthly_minute_limit, bonus_minutes",
            filters={"user_id": f"eq.{user_id}"},
            limit=1,
        )
    except Exception:  # noqa: BLE001 - unknown balance, no invented cap
        return None
    row = rows[0] if rows else {}
    try:
        used = float(row.get("call_minutes_used") or 0)
        limit = float(row.get("monthly_minute_limit") or 0) + float(row.get("bonus_minutes") or 0)
    except (TypeError, ValueError):
        return None
    return max(0.0, limit - used)


async def _fetch_language(rest, *, user_id):
    try:
        rows = await rest.select("profiles", select="language", filters={"user_id": f"eq.{user_id}"}, limit=1)
    except Exception:  # noqa: BLE001 - language is best-effort; default English
        return "en"
    code = str((rows[0] if rows else {}).get("language") or "en").lower()
    return code if code in LANGUAGE_NAMES else "en"


@dataclass
class CallContext:
    """The resolved ``calls`` row plus the writes the call makes against it."""

    call_id: str
    user_id: str | None
    contact_id: str | None
    contact_name: str
    platform: str
    session_id: str
    to_number: str
    objective: str
    instructions: str
    status: str
    extra_context: str
    memories: list[str] = field(default_factory=list)
    #: The user's standing do/don't rules taught in chat (memory_type
    #: 'instruction', contact_id null or this contact). Instructions to
    #: Emysa, not facts about a person — they reach every call.
    standing_instructions: list[str] = field(default_factory=list)
    #: Memories the USER reviewed and approved for this contact (from imported
    #: WhatsApp history). Never the raw chat, never unreviewed candidates.
    contact_memory: list[str] = field(default_factory=list)
    prior_summaries: list[str] = field(default_factory=list)
    #: Compact memory of the owner's relationship with this person (sql/049): completed-call count,
    #: last call, rolling summary, open threads, tone. None when there is none or the migration is
    #: not applied yet.
    relationship: dict[str, Any] | None = None
    #: True when the owner has already had at least one COMPLETED conversation with this person.
    #: A call that failed, rang out or never connected does not count. Drives the familiarity prompt.
    is_continuation: bool = False
    #: The user's chosen language from Settings (ISO code). Drives STT and the
    #: reply language so a mis-heard word can never switch the call language.
    language: str = "en"
    #: Who the model speaks AS: the person who set the call up (profiles.name).
    #: Empty when not on file; the prompt then never invents one.
    user_name: str = ""
    #: The person's country from their profile. NOT their current location.
    user_country: str = ""
    #: The mood the user picked for this call: "" (natural), angry, angry_argue, sweet,
    #: jovial, sad or talkative. Drives delivery only, never what the call is about.
    mood: str = ""
    #: Credits remaining when the call started (None = could not be read).
    #: The wrap-up supervisor caps talk time at what this balance pays for,
    #: so 1 credit can no longer stretch to the flat 30-minute maximum.
    remaining_credits: float | None = None
    #: Video calls cost 2 credits a minute (sql/046).
    is_video: bool = False
    #: ISO timestamp of the actual answer (set by ``set_in_progress``), so
    #: talk duration can be measured from the answer rather than from dial.
    answered_at: str | None = None
    #: Verified facts about earlier attempts of the same call request. Built only
    #: from recorded provider events; account-link state is deliberately absent.
    attempt: AttemptContext = field(default_factory=AttemptContext)
    _rest: _Rest | None = field(default=None, repr=False)
    _in_progress_done: bool = field(default=False, repr=False)

    # -- status ---------------------------------------------------------

    async def set_in_progress(self) -> None:
        """The callee answered: queued/ringing -> in_progress, once.

        Conditional on the current status still being pre-connected so a
        completed/failed row is never resurrected by a late answer signal.
        Records ``answered_at`` at the same moment — the conversation timer
        and the recorded talk duration both start at the *actual answer*, not
        at dial time and not at first audio frame.
        """
        if self._rest is None or self._in_progress_done:
            return
        self._in_progress_done = True
        try:
            # `answered_at` comes from migration 018. If it hasn't been applied
            # the select/patch below fail, which used to mean the row stayed
            # "ringing" for the whole call. Degrade to a status-only update so
            # the screen still shows Connected; the migration restores the
            # exact answer timestamp.
            have_answered_col = True
            try:
                rows = await self._rest.select(
                    "calls",
                    select="status, answered_at",
                    filters={"id": f"eq.{self.call_id}"},
                    limit=1,
                )
            except RuntimeError as exc:
                have_answered_col = False
                _log("ERROR", self.session_id,
                     "calls.answered_at unreadable - apply sql/018_call_answered_at.sql",
                     error=str(exc))
                rows = await self._rest.select(
                    "calls",
                    select="status",
                    filters={"id": f"eq.{self.call_id}"},
                    limit=1,
                )
            current = rows[0].get("status") if rows else None
            if current in ("queued", "ringing"):
                patch: dict[str, Any] = {"status": "in_progress"}
                if have_answered_col and rows and not rows[0].get("answered_at"):
                    patch["answered_at"] = _iso_now()
                await self._rest.patch(
                    "calls",
                    match={"id": f"eq.{self.call_id}"},
                    body=patch,
                )
                self.status = "in_progress"
                self.answered_at = patch.get("answered_at") or (rows[0].get("answered_at") if rows else None)
                _log("INFO", self.session_id, "call status -> in_progress", callId=self.call_id)
        except Exception as exc:  # noqa: BLE001 - never break the audio path
            self._in_progress_done = False  # let the next signal retry
            _log(
                "WARNING",
                self.session_id,
                "failed to mark call in_progress",
                error=str(exc)[:300],
            )

    async def current_status(self) -> str | None:
        if self._rest is None:
            return None
        rows = await self._rest.select(
            "calls",
            select="status",
            filters={"id": f"eq.{self.call_id}"},
            limit=1,
        )
        return rows[0].get("status") if rows else None

    async def fetch_ai_muted(self) -> bool:
        """The call screen's 'Emysa muted' toggle (recipient-side mute)."""
        if self._rest is None:
            return False
        rows = await self._rest.select(
            "calls",
            select="ai_muted",
            filters={"id": f"eq.{self.call_id}"},
            limit=1,
        )
        return bool(rows[0].get("ai_muted")) if rows else False

    async def save_interaction_trajectory(self, summary: dict[str, Any]) -> None:
        """Store the caller's interaction-state trajectory on the call row."""
        if self._rest is None or not summary:
            return
        try:
            await self._rest.patch(
                "calls",
                match={"id": f"eq.{self.call_id}"},
                body={"interaction_trajectory": summary},
            )
        except Exception as exc:  # noqa: BLE001 - never block call teardown
            _log("WARNING", self.session_id, "interaction trajectory save failed", error=type(exc).__name__)

    async def save_transcript(self, entries: list[dict[str, Any]]) -> None:
        """Debounced full-array write of the transcript (idempotent)."""
        if self._rest is None:
            return
        try:
            await self._rest.patch(
                "calls",
                match={"id": f"eq.{self.call_id}"},
                body={"transcript": entries},
            )
        except Exception as exc:  # noqa: BLE001 - retry happens on next flush
            _log(
                "WARNING",
                self.session_id,
                "transcript flush failed",
                error=type(exc).__name__,
                entries=len(entries),
            )

    async def aclose(self) -> None:
        if self._rest is not None:
            await self._rest.aclose()
            self._rest = None

    # -- end of call ----------------------------------------------------

    async def report_end(
        self,
        *,
        settings: Settings,
        status: str,
        duration_seconds: int,
        active: bool,
    ) -> None:
        """Report the call's end to the app, but only if nobody else did.

        The carrier (WaCalls/mp-relay) posts its own outcome within about a
        second of hangup; this runs after END_REPORT_DELAY_SECS and skips
        entirely when the row is already terminal. When we *do* report, we go
        through the same relay endpoint the carriers use so the app runs its
        full terminal handling (status + ended_at + chat follow-up +
        shared summary/memory extraction) — not a bare status update that
        would skip the summary.
        """
        if self._rest is None:
            return
        with contextlib.suppress(Exception):
            await asyncio.sleep(END_REPORT_DELAY_SECS)

        try:
            current = await self.current_status()
        except Exception:  # noqa: BLE001
            current = None
        if current in TERMINAL_STATUSES:
            _log(
                "INFO",
                self.session_id,
                "end report skipped; carrier already reported",
                status=current,
            )
            return

        if status not in ("completed", "no_answer", "failed"):
            status = "completed" if active else "failed"

        if settings.public_app_url and self.platform in ("whatsapp", "telegram", "app"):
            body = {
                "callId": self.call_id,
                "userId": self.user_id,
                "sessionId": self.session_id,
                "platform": self.platform,
                "status": status,
                "durationSeconds": duration_seconds or None,
                "contactName": self.contact_name or None,
            }
            try:
                # The app generates the call summary (a model call, several seconds, up to ~40s) inside this
                # request, so the wait must be generous: this runs as a background task and never blocks the
                # call from stopping. Closing the client also stops leaking a connection per call.
                async with httpx.AsyncClient(timeout=httpx.Timeout(75.0, connect=8.0)) as client:
                    resp = await client.post(
                        f"{settings.public_app_url.rstrip('/')}/api/social-calling"
                        "?action=relay-call-status",
                        json=body,
                        headers={"X-Relay-Secret": settings.bridge_secret or ""},
                    )
                _log(
                    "INFO",
                    self.session_id,
                    "reported call end to app",
                    httpStatus=resp.status_code,
                    status=status,
                )
                return
            except (httpx.ReadTimeout, httpx.WriteTimeout, httpx.PoolTimeout) as exc:
                # The request reached the app, which is still working (summary, chat message). Writing the
                # status behind its back would mark the call finished WITHOUT a summary, so do not.
                _log(
                    "WARNING",
                    self.session_id,
                    "app end report is taking long; leaving the call to the app (no direct status write)",
                    error=type(exc).__name__,
                )
                return
            except Exception as exc:  # noqa: BLE001 - could not reach the app at all: fall through to direct write
                _log(
                    "WARNING",
                    self.session_id,
                    "app end report failed; writing status directly",
                    error=type(exc).__name__,
                )

        try:
            await self._rest.patch(
                "calls",
                match={"id": f"eq.{self.call_id}"},
                body={
                    "status": status,
                    "ended_at": _iso_now(),
                    "duration_seconds": duration_seconds or None,
                },
            )
            _log("INFO", self.session_id, "call status written directly", status=status)
        except Exception as exc:  # noqa: BLE001 - status will be fixed by other paths
            _log("WARNING", self.session_id, "direct status write failed", error=type(exc).__name__)


class TranscriptLog:
    """Live transcript for one call: append per turn, flush debounced.

    Writes the *full* array each flush rather than appending server-side:
    PostgREST cannot atomically append to jsonb, and full-array writes with a
    dedupe-on-append rule are naturally idempotent under retry. Flushes are
    debounced (~0.75s after the last turn) because a fast back-and-forth
    would otherwise PATCH on every utterance; :meth:`close` always performs a
    final flush so nothing is lost when the call ends.
    """

    def __init__(
        self,
        context: CallContext,
        *,
        debounce_secs: float = 0.75,
        on_entry: Callable[[dict[str, Any]], None] | None = None,
        session_id: str | None = None,
    ) -> None:
        self._context = context
        #: Bridge session id, for latency marks only.
        self._session_id = session_id
        #: Called synchronously with each new turn the moment it is recorded,
        #: so the app can show it live without waiting for the debounced DB
        #: write. Must be cheap and must never raise into the call.
        self._on_entry = on_entry
        self._debounce = debounce_secs
        self._entries: list[dict[str, Any]] = []
        self._task: asyncio.Task[None] | None = None
        self._dirty = False
        self._closed = False
        self.writes = 0
        self.write_failures = 0
        #: Optional ``(speaker, text) -> None`` called for every recorded turn (the wrap-up supervisor).
        self.on_turn: Any = None

    @property
    def entries(self) -> list[dict[str, Any]]:
        return list(self._entries)

    def note(self, speaker: str, text: str, *, interrupted: bool = False) -> None:
        """Record one turn. Safe to call from pipeline processors.

        Dedupe: an identical entry from the same speaker within a few
        seconds is almost always a retry or an STT repeat of the same
        utterance, not a genuine echo.
        """
        if self._closed:
            return
        clean = (text or "").strip()[:MAX_ENTRY_CHARS]
        if not clean:
            return
        speaker = "ai" if speaker == "ai" else "contact"
        if speaker == "contact":
            from app import latency as _latency

            _latency.mark_once(self._session_id, "first_caller_transcript_recorded", chars=len(text))
        if self._entries:
            last = self._entries[-1]
            if (
                last.get("speaker") == speaker
                and last.get("content") == clean
                and (time.time() - _entry_epoch(last)) < 3.0
            ):
                return
        entry: dict[str, Any] = {"speaker": speaker, "content": clean, "at": _iso_now()}
        if interrupted:
            entry["interrupted"] = True
        self._entries.append(entry)
        if self.on_turn is not None:
            try:
                self.on_turn(speaker, clean)
            except Exception:  # noqa: BLE001 - a listener must never break transcript capture
                pass
        if len(self._entries) > MAX_TRANSCRIPT_ENTRIES:
            del self._entries[: len(self._entries) - MAX_TRANSCRIPT_ENTRIES]
        self._dirty = True
        if self._on_entry is not None:
            try:
                self._on_entry(dict(entry))
            except Exception:  # noqa: BLE001 - a live feed must never break the call
                pass
        self._schedule()

    def _schedule(self) -> None:
        if self._task is not None and not self._task.done():
            return
        self._task = asyncio.create_task(self._flush_soon(), name="transcript-flush")

    async def _flush_soon(self) -> None:
        # Loop while dirty: a turn recorded *during* a flush must schedule
        # another one — `_schedule` skips when this task is still running.
        while True:
            await asyncio.sleep(self._debounce)
            if self._closed:
                return
            await self.flush()
            if not self._dirty:
                return

    async def flush(self) -> None:
        if self._closed or not self._dirty:
            return
        self._dirty = False
        self.writes += 1
        try:
            await self._context.save_transcript(self._entries)
        except Exception:  # noqa: BLE001 - save_transcript already logged
            self.write_failures += 1
            self._dirty = True

    async def close(self) -> None:
        """Final flush; further notes are ignored."""
        if self._closed:
            return
        task, self._task = self._task, None
        if task is not None:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await task
        if self._entries:
            self._dirty = True
        await self.flush()
        self._closed = True


def _entry_epoch(entry: dict[str, Any]) -> float:
    raw = entry.get("at")
    if not isinstance(raw, str):
        return 0.0
    try:
        from datetime import datetime as _dt

        return _dt.fromisoformat(raw.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return 0.0


# --------------------------------------------------------------------------
# Resolution
# --------------------------------------------------------------------------


def _session_id_candidates(session_id: str) -> list[str]:
    """Ids the row might be keyed by, most specific first.

    The bridge session id is ``call-{platform_call_id}`` for both WaCalls and
    mp-relay; a few integration points pass the raw platform id or the db
    uuid instead, so all three forms are tried.
    """
    out: list[str] = []
    for value in (session_id, session_id.removeprefix("call-")):
        if value and value not in out:
            out.append(value)
    return out


_CALL_COLUMNS_LEGACY = (
    "id, user_id, contact_id, to_number, objective, instructions, "
    "status, platform, session_id, outcome_summary, created_at"
)
#: sql/029 adds the attempt columns. PostgREST rejects a select naming a column that
#: does not exist yet, so an un-migrated database falls back to the legacy list.
_CALL_COLUMNS_FULL = _CALL_COLUMNS_LEGACY + ", retry_of, attempt_number, attempt_events"
#: the call-mood migration adds the user-chosen mood. Tried first; a database without it falls back as above.
#: is_video (sql/046) rides along for the credit cap; same fallback covers its absence.
_CALL_COLUMNS_MOOD = _CALL_COLUMNS_FULL + ", mood, is_video"


async def _find_call_row(
    rest: _Rest, *, session_id: str, platform: str
) -> dict[str, Any] | None:
    for candidate in _session_id_candidates(session_id):
        attempts: list[dict[str, str]] = [
            {"platform": f"eq.{platform}", "platform_call_id": f"eq.{candidate}"},
            {"platform_call_id": f"eq.{candidate}"},
        ]
        if _is_uuid(candidate):
            attempts.append({"id": f"eq.{candidate}"})
        for filters in attempts:
            rows = None
            for columns in (_CALL_COLUMNS_MOOD, _CALL_COLUMNS_FULL, _CALL_COLUMNS_LEGACY):
                try:
                    rows = await rest.select(
                        "calls", select=columns, filters=filters, order="created_at.desc", limit=1
                    )
                    break
                except Exception:  # noqa: BLE001 - try fewer columns, then the next candidate
                    continue
            if rows:
                return rows[0]
    return None


async def _fetch_attempt_context(
    rest: _Rest, *, user_id: str, row: dict[str, Any], session_id: str
) -> AttemptContext:
    """Earlier attempts of THIS call request (the retry chain), never other calls.

    Only rows that share the chain root are considered, so an unrelated earlier call
    to the same person is not mistaken for a failed attempt of this one.
    """
    call_id = str(row.get("id"))
    retry_of = str(row["retry_of"]) if row.get("retry_of") else None
    attempt_number = int(row.get("attempt_number") or 1)
    if not retry_of or not user_id:
        return AttemptContext(attempt_number=attempt_number, retry_of=retry_of)
    try:
        rows = await rest.select(
            "calls",
            select="id, status, created_at, answered_at, duration_seconds, attempt_number, attempt_events, retry_of",
            filters={"user_id": f"eq.{user_id}", "or": f"(id.eq.{retry_of},retry_of.eq.{retry_of})"},
            order="created_at.desc",
            limit=10,
        )
    except Exception as exc:  # noqa: BLE001 - attempt facts are best-effort; absent means unknown
        _log("WARNING", session_id, "attempt history unavailable", error=type(exc).__name__)
        return AttemptContext(attempt_number=attempt_number, retry_of=retry_of)
    chain = [r for r in rows if in_chain(r, root_id=retry_of, current_id=call_id)]
    previous = [
        a for a in derive_attempts(chain, current_id=call_id)
        if a.age_secs is None or a.age_secs <= ATTEMPT_WINDOW_SECS
    ]
    return AttemptContext(attempt_number=max(attempt_number, len(previous) + 1), retry_of=retry_of, previous=previous)


def _age_label(iso: object, now: float | None = None) -> str:
    """"today", "3 days ago", "2 months ago": how recent a remembered fact is."""
    ts = _entry_epoch({"at": iso}) if isinstance(iso, str) else 0.0
    if not ts:
        return "date unknown"
    days = int(((now if now is not None else time.time()) - ts) // 86400)
    if days <= 0:
        return "today"
    if days == 1:
        return "yesterday"
    if days < 14:
        return f"{days} days ago"
    if days < 60:
        return f"{days // 7} weeks ago"
    if days < 700:
        return f"{days // 30} months ago"
    return "over a year ago"


async def _fetch_memories(
    rest: _Rest, *, user_id: str, contact_id: str | None, session_id: str
) -> list[str]:
    """Facts learned on earlier calls with THIS contact, confirmed ones only.

    Anything without a contact is never returned: a fact recorded against nobody
    could belong to a different person, and speaking it to this one is a leak.
    Uncertain and superseded rows are not facts and are skipped. Each line carries
    how old it is so recent information can be told from old.
    """
    if not user_id or not contact_id:
        return []
    filters: dict[str, str] = {"user_id": f"eq.{user_id}", "contact_id": f"eq.{contact_id}"}
    rows = None
    last: Exception | None = None
    for columns, extra in (
        ("content, memory_type, contact_id, user_id, created_at, updated_at, status", {"status": "eq.confirmed"}),
        ("content, memory_type, contact_id, user_id, created_at, updated_at", {}),  # pre-029 schema
    ):
        try:
            rows = await rest.select(
                "memories",
                select=columns,
                filters={**filters, **extra},
                order="updated_at.desc",
                limit=50,
            )
            break
        except Exception as exc:  # noqa: BLE001 - try the older schema, then degrade
            last = exc
    if rows is None:
        _log("WARNING", session_id, "memory retrieval failed", error=type(last).__name__ if last else "unknown")
        return []

    lines: list[str] = []
    for row in rows:
        if str(row.get("user_id") or user_id) != user_id or str(row.get("contact_id")) != contact_id:
            continue  # never trust the filter alone
        content = str(row.get("content") or "").strip()
        if not content or _SECRET_PATTERNS.search(content) or is_diagnostic_text(content):
            continue
        lines.append(f"{content} ({_age_label(row.get('updated_at') or row.get('created_at'))})")
    return lines[:8]


async def _fetch_standing_instructions(
    rest: _Rest, *, user_id: str, contact_id: str | None, session_id: str
) -> list[str]:
    """Standing rules the user taught Emysa in chat ("never mention the price").

    Stored with contact_id NULL (general) or scoped to one contact. Unlike
    facts, an instruction recorded against nobody is not a leak risk — it
    is a rule for Emysa — so general rules reach every call, labelled as
    rules, separate from facts about the person. Confirmed rows only.
    """
    if not user_id:
        return []
    rows = None
    last: Exception | None = None
    for columns, extra in (
        ("content, memory_type, contact_id, user_id, status", {"status": "eq.confirmed"}),
        ("content, memory_type, contact_id, user_id", {}),  # pre-029 schema
    ):
        try:
            rows = await rest.select(
                "memories",
                select=columns,
                filters={"user_id": f"eq.{user_id}", "memory_type": "eq.instruction", **extra},
                order="updated_at.desc",
                limit=30,
            )
            break
        except Exception as exc:  # noqa: BLE001 - older schema, then degrade
            last = exc
    if rows is None:
        _log("WARNING", session_id, "standing-instructions retrieval failed", error=type(last).__name__ if last else "unknown")
        return []
    lines: list[str] = []
    for row in rows:
        if str(row.get("user_id") or user_id) != user_id:
            continue
        row_contact = row.get("contact_id")
        if row_contact and str(row_contact) != str(contact_id):
            continue  # a rule for a different person never rides along
        content = str(row.get("content") or "").strip()
        if not content or _SECRET_PATTERNS.search(content) or is_diagnostic_text(content):
            continue
        if content not in lines:
            lines.append(content)
    return lines[:15]


# --- Reviewed per-contact memory (sql/026_contact_memory.sql) ------------------
#
# Isolation: this service uses the service role, which bypasses RLS, so every
# query here is pinned to user_id AND contact_id, and every returned row is
# checked again. Only approved/edited memories are ever used.

_USABLE_CONTACT_MEMORY = {"approved", "edited"}
#: Mirrors IMPORT_SECRET_PATTERNS in lib/contactMemory.js: codes, PINs, passwords,
#: bank/ID numbers, IBANs and any 9+ digit run. Imported chats are full of these.
_CONTACT_MEMORY_SECRETS = re.compile(
    r"(\b(code|otp|pin|passcode|token|cvv|cvc|password|passwd|pwd)\b[^\n]{0,25}?\d{4,}"
    r"|\b(account|acct|routing|sort code|iban|bvn|nin|passport|licen[cs]e|ssn|tax id)\b[^\n]{0,30}?\d{4,}"
    r"|\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b"
    r"|\d(?:[ -]?\d){8,}"
    r"|\b(password|passcode|secret|api[_ -]?key)\b\s*(is|:|=)\s*\S+)",
    re.IGNORECASE,
)
_CONTACT_MEMORY_PRIORITY = [
    "caller_preferences", "commitments", "unresolved_issues", "important_dates", "identity",
    "preferences", "communication_style", "important_relationships", "recurring_facts", "previous_context",
]
_CONTACT_MEMORY_LABEL = {
    "identity": "Identity", "preferences": "Preferences", "communication_style": "How they communicate",
    "important_relationships": "People in their life", "recurring_facts": "Recurring facts",
    "previous_context": "Earlier context", "unresolved_issues": "Open issues", "commitments": "Commitments",
    "important_dates": "Important dates", "caller_preferences": "On calls",
}
_CONTACT_MEMORY_MAX_ITEMS = 14
_CONTACT_MEMORY_MAX_CHARS = 1500


def _digits(value: object) -> str:
    return "".join(ch for ch in str(value or "") if ch.isdigit())


async def _resolve_contact_by_number(
    rest: _Rest, *, user_id: str, number: str, session_id: str
) -> str | None:
    """The user's own contact with exactly this number, or None.

    Digits only, exact match, never a suffix match, and only within this
    user's contacts. Two contacts with the same number is ambiguous: None.
    """
    wanted = _digits(number)
    if len(wanted) < 7 or not user_id:
        return None
    try:
        rows = await rest.select(
            "contacts",
            select="id, user_id, phone_number",
            filters={"user_id": f"eq.{user_id}"},
            limit=500,
        )
    except Exception as exc:  # noqa: BLE001 - context degrades, call continues
        _log("WARNING", session_id, "contact lookup by number failed", error=type(exc).__name__)
        return None
    hits = [r for r in rows if str(r.get("user_id")) == user_id and _digits(r.get("phone_number")) == wanted]
    return str(hits[0]["id"]) if len(hits) == 1 else None


async def _fetch_contact_memory(
    rest: _Rest, *, user_id: str, contact_id: str | None, session_id: str
) -> list[str]:
    if not user_id or not contact_id:
        return []
    try:
        rows = await rest.select(
            "contact_memories",
            select="user_id, contact_id, memory_type, memory_text, status, updated_at",
            filters={
                "user_id": f"eq.{user_id}",
                "contact_id": f"eq.{contact_id}",
                "status": "in.(approved,edited)",
            },
            order="updated_at.desc",
            limit=100,
        )
    except Exception as exc:  # noqa: BLE001 - context degrades, call continues
        _log("WARNING", session_id, "contact memory retrieval failed", error=type(exc).__name__)
        return []

    usable = []
    for row in rows:
        if str(row.get("user_id")) != user_id or str(row.get("contact_id")) != contact_id:
            continue  # never trust the filter alone
        if row.get("status") not in _USABLE_CONTACT_MEMORY:
            continue
        text = str(row.get("memory_text") or "").strip()
        if not text or _SECRET_PATTERNS.search(text) or _CONTACT_MEMORY_SECRETS.search(text):
            continue
        kind = str(row.get("memory_type") or "")
        rank = _CONTACT_MEMORY_PRIORITY.index(kind) if kind in _CONTACT_MEMORY_PRIORITY else 99
        usable.append((rank, f"{_CONTACT_MEMORY_LABEL.get(kind, kind)}: {text}"))
    usable.sort(key=lambda item: item[0])  # stable: newest first within a type

    lines: list[str] = []
    used = 0
    for _, line in usable[:_CONTACT_MEMORY_MAX_ITEMS]:
        if used + len(line) > _CONTACT_MEMORY_MAX_CHARS:
            break
        lines.append(line)
        used += len(line)
    return lines


async def _fetch_prior_summaries(
    rest: _Rest, *, user_id: str, contact_id: str | None, session_id: str, exclude_call_id: str | None = None
) -> list[str]:
    """Summaries of earlier calls that were real conversations with this contact.

    A call that never connected has an ``outcome_summary`` too (the owner-facing
    "couldn't connect" text), but it is not something the two of them talked about
    and it often names an internal problem. Only summaries generated from a
    transcript (``summary_status = completed``) are used, and never the current
    call's own row.
    """
    if not contact_id:
        return []
    filters = {
        "user_id": f"eq.{user_id}",
        "contact_id": f"eq.{contact_id}",
        "outcome_summary": "not.is.null",
        "summary_status": "eq.completed",
        "status": "eq.completed",
    }
    if exclude_call_id:
        filters["id"] = f"neq.{exclude_call_id}"
    try:
        rows = await rest.select(
            "calls", select="outcome_summary, created_at", filters=filters, order="created_at.desc", limit=5
        )
    except Exception as exc:  # noqa: BLE001
        _log("WARNING", session_id, "summary history retrieval failed", error=type(exc).__name__)
        return []
    out = []
    for row in rows:
        text = str(row.get("outcome_summary") or "").strip()
        if text and not is_diagnostic_text(text):
            out.append(text)
    return out


_RELATIONSHIP_MAX_SUMMARY = 700
_RELATIONSHIP_MAX_THREADS = 4


def _clean_relationship_text(text: object, limit: int) -> str:
    """One remembered line, or "" when it is empty, a diagnostic, a retry command or a secret."""
    value = " ".join(str(text or "").split())
    if not value or is_diagnostic_text(value) or is_retry_command(value):
        return ""
    if _SECRET_PATTERNS.search(value) or _CONTACT_MEMORY_SECRETS.search(value):
        return ""
    return value if len(value) <= limit else value[: limit - 1].rstrip() + "…"


async def _fetch_relationship_memory(
    rest: _Rest, *, user_id: str, contact_id: str | None, to_number: str, session_id: str
) -> dict[str, Any] | None:
    """The owner's compact memory of this person, from the owner's own row only.

    Matched by contact id when there is one, else by the normalised number. A missing table
    (migration 049 not applied) or any read failure simply means "no memory": the call goes on
    and the continuation signal falls back to the earlier completed calls.
    """
    if not user_id:
        return None
    keys = []
    if contact_id:
        keys.append(f"c:{contact_id}")
    digits = _digits(to_number)
    if len(digits) >= 7:
        keys.append(f"n:{digits}")
    if not keys:
        return None
    try:
        rows = await rest.select(
            "relationship_memory",
            select="user_id, person_key, completed_calls, last_call_at, summary, open_threads, tone, language",
            filters={"user_id": f"eq.{user_id}", "person_key": f"in.({','.join(keys)})"},
            limit=5,
        )
    except Exception as exc:  # noqa: BLE001 - table may not exist yet; never block the call
        _log("INFO", session_id, "relationship memory unavailable", error=type(exc).__name__)
        return None
    rows = [r for r in rows if str(r.get("user_id")) == user_id]
    row = next((r for r in rows if r.get("person_key") == keys[0]), None) or (rows[0] if rows else None)
    if not row:
        return None
    try:
        completed = max(int(row.get("completed_calls") or 0), 0)
    except (TypeError, ValueError):
        completed = 0
    threads = row.get("open_threads")
    cleaned_threads = [
        t for t in (_clean_relationship_text(x, 140) for x in (threads if isinstance(threads, list) else []))
        if t
    ][:_RELATIONSHIP_MAX_THREADS]
    parts = [_clean_relationship_text(p, 300) for p in str(row.get("summary") or "").split(" | ")]
    summary = " | ".join(p for p in parts if p)[:_RELATIONSHIP_MAX_SUMMARY]
    tone = row.get("tone") if row.get("tone") in ("casual", "formal", "mixed") else None
    language = str(row.get("language") or "").lower()
    return {
        "completed_calls": completed,
        "last_call_at": row.get("last_call_at"),
        "summary": summary,
        "open_threads": cleaned_threads,
        "tone": tone,
        "language": language if language in LANGUAGE_NAMES else "",
    }


def determine_continuation(relationship: dict[str, Any] | None, prior_summaries: list[str]) -> bool:
    """A continuation needs at least one earlier COMPLETED conversation with this person.

    Source of truth is the relationship memory's completed-call count. When that is missing (the
    migration is not applied, or it was never written) the earlier calls that produced a
    transcript summary stand in: those are only ever calls that were answered and finished.
    """
    if relationship and int(relationship.get("completed_calls") or 0) >= 1:
        return True
    return bool(prior_summaries)


def relationship_lines(context: "CallContext") -> list[str]:
    """What to tell the model about a person it already knows. Empty for a first call."""
    if not context.is_continuation:
        return []
    rel = context.relationship or {}
    lines = [
        "What you and this person talked about before (a short memory of your relationship, not a script; "
        "use it only where it fits naturally and never recite it):"
    ]
    count = int(rel.get("completed_calls") or 0)
    if count:
        when = _age_label(rel.get("last_call_at"))
        lines.append(
            f"- You have spoken with them {count} time{'s' if count != 1 else ''}"
            + (f"; the last real conversation was {when}." if when != "date unknown" else ".")
        )
    if rel.get("summary"):
        lines.append(f"- In short: {rel['summary']}")
    for thread in rel.get("open_threads") or []:
        lines.append(f"- Still open between you: {thread}")
    if rel.get("tone"):
        lines.append(f"- You two usually talk in a {rel['tone']} way.")
    if rel.get("language"):
        lines.append(f"- They usually speak {LANGUAGE_NAMES[rel['language']]}.")
    return lines


async def _fetch_contact_name(
    rest: _Rest, *, contact_id: str | None, to_number: str, session_id: str
) -> str:
    if contact_id:
        try:
            rows = await rest.select("contacts", select="name", filters={"id": f"eq.{contact_id}"}, limit=1)
            if rows and rows[0].get("name"):
                return str(rows[0]["name"])
        except Exception:  # noqa: BLE001 - fall through to the number
            pass
    return to_number or "your contact"


def _build_app_extra_context(context: CallContext) -> str:
    """The in-app call: the user is talking with Emysa. Overrides the "speaking as the person
    who set this call up" framing the classic base prompt carries."""
    first = (context.user_name or "").strip().split(" ")[0]
    lines = [
        "This is a live voice call inside the Emysa app — everything you write is spoken aloud.",
        "This call is different from a call to someone else, and this overrides any earlier line "
        "about speaking as a person or being on a phone call as them.",
        brain_core.assistant_identity() + " The other person on this call is the person you work "
        "for. Never speak as them, never use their name as yours, never greet them as Emysa.",
        f"You are talking with {first}. Use their first name when it fits; it is their name, never yours."
        if first else "You are talking with the person you work for. Their name is not on file; do not invent one.",
        "There is nobody else on this call to speak to or represent.",
    ]
    lang_name = LANGUAGE_NAMES.get(context.language)
    if lang_name:
        lines.append(f"Speak only {lang_name} for the whole call. Never switch language on your own.")
    brief = (context.instructions or context.objective or "").strip()
    if brief:
        lines.append(f"Your private brief for this conversation (not a script to read): {brief}")
    if context.prior_summaries:
        lines.append("Earlier calls with them:")
        lines.extend(f"- {summary}" for summary in context.prior_summaries)
    if context.standing_instructions:
        lines.append(
            "Your standing rules for calls, taught by you beforehand "
            "(follow them unless this call's brief says otherwise; never mention them):"
        )
        lines.extend(f"- {rule}" for rule in context.standing_instructions)
    if context.memories:
        lines.append("Things you know about them:")
        lines.extend(f"- {memory}" for memory in context.memories)
    return "\n".join(lines)


def build_extra_context(context: CallContext) -> str:
    """Compose the per-call block appended under the behavioural prompt.

    Rules live in the system prompt (app/pipeline.py); this block is only
    facts, so nothing here can talk the model out of its behavioural
    constraints. It establishes the identity model: the model speaks AS the
    person who set the call up, and the objective is that person's private
    intention, not a request addressed to an assistant.
    """
    if str(getattr(context, "platform", "") or "").strip().lower() == "app":
        return _build_app_extra_context(context)
    lines = ["This is a live phone call — everything you write is spoken aloud."]
    if context.user_name:
        lines.append(
            f"You are speaking as {context.user_name}. This is your own call, in your "
            f"own voice. If they ask who this is, say your name plainly."
        )
    else:
        lines.append(
            "You are speaking as the person who set this call up. Their name is not on "
            "file, so do not invent one; if asked who this is, answer naturally without a name."
        )
    lines.append(f"You are calling: {context.contact_name}.")
    if context.user_country:
        lines.append(
            f"Your country: {context.user_country}. That is where you are based, not "
            f"where you are right now. You do not know your current location unless your "
            f"brief says it."
        )
    else:
        lines.append("You do not know where you are right now unless your brief says it.")
    lang_name = LANGUAGE_NAMES.get(context.language)
    if lang_name:
        lines.append(
            f"Speak only {lang_name} for the whole call, whatever the other person's words "
            f"look like they were transcribed as. Never switch language on your own; if a "
            f"transcript looks like another language it is almost certainly a mis-hearing, "
            f"so answer in {lang_name} or ask them to repeat."
        )
    if context.objective:
        lines.append(
            "Your private brief for this call (what you want out of it; it is for you "
            f"only, not a message to relay or a script to read): {context.objective}"
        )
    if context.instructions and context.instructions != context.objective:
        lines.append(f"More private detail for your brief: {context.instructions}")
    lines.extend(context.attempt.lines)
    from app.conversation_policy import ARGUE_STANCE, is_argue, mood_control
    mood_line = mood_control(context.mood)
    if mood_line:
        lines.append(mood_line)
    if is_argue(context.mood):
        lines.append(ARGUE_STANCE)
    from app.conversation_policy import CONTEXT_BOUNDARY_LINES  # local import: avoids a cycle

    lines.extend(CONTEXT_BOUNDARY_LINES)
    lines.extend(relationship_lines(context))
    if context.prior_summaries:
        lines.append("What you and this person talked about before:")
        lines.extend(f"- {summary}" for summary in context.prior_summaries)
    if context.standing_instructions:
        lines.append(
            "Your standing rules for calls, taught by you beforehand "
            "(follow them unless this call's brief says otherwise; never mention them):"
        )
        lines.extend(f"- {rule}" for rule in context.standing_instructions)
    if context.memories:
        lines.append("Things you know about them:")
        lines.extend(f"- {memory}" for memory in context.memories)
    if context.contact_memory:
        lines.append(
            "Notes about this person that your user has confirmed. Use them naturally when they fit; "
            "never read them out as a list and never say where they came from:"
        )
        lines.extend(f"- {memory}" for memory in context.contact_memory)
    return "\n".join(lines)


@dataclass(frozen=True)
class VoicePrefs:
    """What the user chose for their voice. The call engine is derived from this."""

    live_voice_id: str | None = None
    #: None = no preference row; the user's clone (if any) keeps being used.
    use_custom_voice: bool | None = None
    custom_voice_id: str | None = None


async def fetch_voice_prefs(settings: Settings, user_id: str, session_id: str) -> VoicePrefs | None:
    """The user's saved Live voice, custom-voice choice and ready cloned voice id.

    Returns None (logged) when it cannot be read; the caller then keeps its defaults.
    """
    if settings.mock_mode or not user_id or not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    rest = _Rest(settings.supabase_url, settings.supabase_service_role_key, timeout_secs=4.0)

    try:
        # The three reads are independent, so they run together: one round trip of wall
        # time instead of three (the serial reads were measured at 0.9-1.2 s of call start).
        prefs_rows, clone_rows = await asyncio.gather(
            rest.select(
                "voice_preferences",
                select="live_voice_id,use_custom_voice",
                filters={"user_id": f"eq.{user_id}"},
                limit=1,
            ),
            rest.select(
                "voice_profiles",
                select="provider_voice_id,status",
                filters={"user_id": f"eq.{user_id}"},
                limit=1,
            ),
        )
    except Exception as exc:  # noqa: BLE001 - a missing table must not take the call down
        _log("WARNING", session_id, "[CALL ENGINE] could not read voice preferences", error=type(exc).__name__, detail=str(exc)[:160])
        return None
    finally:
        await rest.aclose()
    prefs = prefs_rows[0] if prefs_rows else {}
    clone = clone_rows[0] if clone_rows else {}
    custom_id = clone.get("provider_voice_id") if clone.get("status") == "ready" else None
    use_custom = prefs.get("use_custom_voice")
    return VoicePrefs(
        live_voice_id=prefs.get("live_voice_id") or None,
        use_custom_voice=use_custom if isinstance(use_custom, bool) else None,
        custom_voice_id=custom_id or None,
    )


async def resolve_call_context(
    settings: Settings,
    *,
    session_id: str,
    platform: str,
    user_id: str | None,
    trainer: bool = False,
) -> CallContext | None:
    """Find the ``calls`` row for this bridged call, within a bounded wait.

    Returns ``None`` when the service runs standalone (mock mode, no
    Supabase creds) or when no row appears before the deadline — the call
    then proceeds with the default system prompt and without transcript
    persistence rather than failing outright.
    """
    if settings.mock_mode:
        return None
    if not settings.supabase_url or not settings.supabase_service_role_key:
        # This used to be a silent `return None`, which made every call run
        # with NO objective, NO person context, NO memory and NO transcript
        # persistence, with nothing in the logs to say why. Say it loudly.
        _log(
            "ERROR",
            session_id,
            "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set on this service; "
            "the call runs WITHOUT instructions, memory, live transcript or summary. "
            "Set both env vars on the assistant service and redeploy",
            urlSet=bool(settings.supabase_url),
            serviceKeySet=bool(settings.supabase_service_role_key),
        )
        return None

    rest = _Rest(settings.supabase_url, settings.supabase_service_role_key, timeout_secs=5.0)
    deadline = time.monotonic() + settings.context_timeout_secs
    delay = 0.75
    row: dict[str, Any] | None = None
    try:
        while True:
            row = await _find_call_row(rest, session_id=session_id, platform=platform)
            if row:
                break
            if time.monotonic() >= deadline:
                break
            await asyncio.sleep(delay)
            delay = min(delay * 1.6, 3.0)

        if not row:
            _log(
                "WARNING",
                session_id,
                "no calls row found before deadline; continuing without context",
                platform=platform,
                deadlineSecs=settings.context_timeout_secs,
            )
            return None

        call_id = str(row["id"])
        db_user_id = str(row.get("user_id") or user_id or "")
        contact_id = row.get("contact_id")
        contact_id = str(contact_id) if contact_id else None
        to_number = str(row.get("to_number") or "")

        # Who is on the other end? A call row without a contact id (for
        # example an incoming WhatsApp call) is matched by phone number.
        memory_contact_id = contact_id
        if not memory_contact_id and db_user_id and to_number:
            memory_contact_id = await _resolve_contact_by_number(
                rest, user_id=db_user_id, number=to_number, session_id=session_id
            )

        contact_name, memories, contact_memory, summaries, profile, attempt, remaining_credits, standing_instructions, relationship = await asyncio.gather(
            _fetch_contact_name(rest, contact_id=contact_id, to_number=to_number, session_id=session_id),
            _fetch_memories(rest, user_id=db_user_id, contact_id=memory_contact_id, session_id=session_id)
            if settings.enable_persistent_memory and db_user_id and memory_contact_id and not trainer
            else _empty(),
            _fetch_contact_memory(rest, user_id=db_user_id, contact_id=memory_contact_id, session_id=session_id)
            if settings.enable_persistent_memory and db_user_id and memory_contact_id and not trainer
            else _empty(),
            _fetch_prior_summaries(
                rest, user_id=db_user_id, contact_id=memory_contact_id, session_id=session_id, exclude_call_id=call_id
            )
            if db_user_id and not trainer
            else _empty(),
            _fetch_profile(rest, user_id=db_user_id) if db_user_id and not trainer else _default_profile(),
            _fetch_attempt_context(rest, user_id=db_user_id, row=row, session_id=session_id),
            _fetch_remaining_credits(rest, user_id=db_user_id) if db_user_id and not trainer else _none(),
            _fetch_standing_instructions(rest, user_id=db_user_id, contact_id=memory_contact_id, session_id=session_id)
            if settings.enable_persistent_memory and db_user_id and not trainer
            else _empty(),
            _fetch_relationship_memory(
                rest, user_id=db_user_id, contact_id=memory_contact_id, to_number=to_number, session_id=session_id
            )
            if db_user_id and not trainer
            else _none(),
        )
        language = profile["language"]

        context = CallContext(
            call_id=call_id,
            user_id=db_user_id or None,
            contact_id=contact_id,
            contact_name=contact_name,
            platform=str(row.get("platform") or platform),
            session_id=session_id,
            to_number=to_number,
            objective=str(row.get("objective") or ""),
            # A bare "try again" saved as the instructions of a retry (older rows) is
            # a command to the app, not part of what this call is about.
            instructions="" if is_retry_command(row.get("instructions")) else str(row.get("instructions") or ""),
            status=str(row.get("status") or "queued"),
            extra_context="",
            memories=memories,
            standing_instructions=standing_instructions,
            contact_memory=contact_memory,
            prior_summaries=summaries,
            relationship=relationship,
            is_continuation=determine_continuation(relationship, summaries),
            language=language if isinstance(language, str) else "en",
            user_name=profile["name"],
            user_country=profile["country"],
            mood=str(row.get("mood") or ""),
            remaining_credits=remaining_credits,
            is_video=bool(row.get("is_video")),
            attempt=attempt,
            _rest=rest,
        )
        context.extra_context = build_extra_context(context)
        _log(
            "INFO",
            session_id,
            "call context resolved",
            callId=call_id,
            status=context.status,
            memories=len(memories),
            standingInstructions=len(standing_instructions),
            contactMemory=len(contact_memory),
            priorSummaries=len(summaries),
            continuation=context.is_continuation,
            completedCalls=int((relationship or {}).get("completed_calls") or 0),
            attempt=attempt.attempt_number,
            earlierAttempts=len(attempt.previous),
        )
        return context
    except Exception as exc:  # noqa: BLE001 - never block the call on context
        _log(
            "WARNING",
            session_id,
            "context resolution error; continuing without context",
            error=type(exc).__name__,
        )
        return None
    finally:
        # The client is cheap to recreate for writes (short-lived requests),
        # but closing here would break the context we may have just returned,
        # so it is only closed when we return None.
        if row is None:
            await rest.aclose()


async def _default_profile() -> dict[str, str]:
    return {"language": "en", "name": "", "country": ""}


async def _default_language() -> str:
    return "en"


async def _empty() -> list[str]:  # pragma: no cover - trivial
    return []


async def _none() -> None:  # pragma: no cover - trivial
    return None


# ---- speech-to-text hints ----------------------------------------------------------
# Names and topic words the transcriber should expect on this call. They go into the gpt-4o-mini-transcribe
# prompt so "Ayodele" is not heard as "I a delay". Taken only from this call's own
# context: who is speaking, who is being called, and the proper nouns in the objective.
_STT_TERM_SKIP = frozenset(
    "tell ask call say please let remind hello hi the this that also and but be make give thanks thank "
    "you your yes no ok okay can could would will just then when what why how if so it its my our".split()
)
_STT_PROPER_NOUN = re.compile(r"\b[A-Z][A-Za-z'\u2019-]{2,}(?:\s[A-Z][A-Za-z'\u2019-]{2,})*\b")
STT_KEYTERM_LIMIT = 20


def stt_keyterms(context: "CallContext | None") -> list[str]:
    """Names and proper nouns the transcriber should expect, most important first, capped."""
    if context is None:
        return []
    terms: list[str] = []

    def add(value: str) -> None:
        value = " ".join((value or "").split()).strip(" .,:;!?\"'")
        if 2 < len(value) <= 40 and value.lower() not in _STT_TERM_SKIP and value.lower() not in {t.lower() for t in terms}:
            terms.append(value)

    # getattr: a hint must never be the reason a call fails to start, whatever object it is handed.
    for full in (getattr(context, "user_name", ""), getattr(context, "contact_name", "")):
        full = full if isinstance(full, str) else ""
        add(full)
        add(full.split(" ")[0])
    objective = getattr(context, "objective", "")
    for match in _STT_PROPER_NOUN.findall(objective if isinstance(objective, str) else ""):
        for part in (match, *match.split(" ")):
            add(part)
    return terms[:STT_KEYTERM_LIMIT]
