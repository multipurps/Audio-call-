"""A call on the Inworld speech-to-speech agent (the user's cloned voice).

Used when the user has chosen their Custom voice (table user_agents,
provider=inworld, active = true). Same instructions GPT-Live gets (one
brain); our own model writes replies, Inworld hears/turns/speaks. The
greeting is held until the callee answers (note_call_active) so it is never
spoken into ringing and lost. Caller audio goes up as it arrives once
answered; agent audio is paced back; an interruption drops queued agent
audio; transcripts go to the call record. Grok was dropped (2026-12-20):
a non-Inworld agent row is an honest error, never a silent reroute.
"""

from __future__ import annotations

import asyncio
import re
import logging
import time
from dataclasses import dataclass
from typing import Any, Awaitable, Callable

from app.audio import PCM16Resampler
from app.call_context import _Rest
from app.config import Settings
from app.conversation import PacedAudioSender
from app.call_wrapup import is_hard_cue
from app.emotion import should_end_call
from app.inworld_realtime import InworldRealtimeClient, build_inworld_session
from app.monitor import DIRECTION_CALLER, DIRECTION_EMYSA, get_hub
from app.own_brain import HANGUP_RULES as BRAIN_HANGUP_RULES

logger = logging.getLogger("emysa.agent")

_KEY_CACHE: dict[str, Any] = {"value": None, "at": 0.0}
_KEY_TTL_SECS = 60.0
# The agent provider can refuse every reply (a model the account may not use, no credits). Such a
# call hears the first line and then nothing, while the provider keeps billing for listening. After
# this many failed replies in a row, with no speech between them, the call ends and says why.
MAX_CONSECUTIVE_AGENT_ERRORS = 3
# With our own brain: how long to wait for the line being spoken to finish before sending the next one.
SPEAK_DONE_TIMEOUT_SECS = 12.0
# An error right after we cancelled speech is the provider answering the cancel, not a failed reply.
CANCEL_ERROR_GRACE_SECS = 1.5
# Silence: after this long with no caller turn and nothing being spoken, a
# gentle check-in; after max_silent_turns check-ins, wrap up and hang up.
SILENCE_CHECKIN_SECS = 12.0
SILENCE_CHECKIN_LINES = (
    "Hello? Are you still there?",
    "I can wait a moment — just say when you're ready.",
    "I'll let you go for now. Talk soon.",
)
# The greeting is not interrupted by anything the caller's microphone picks up: call start-up noise and
# the greeting's own echo used to be heard as the caller talking, which cancelled the greeting before a
# word was played and produced a made-up first turn. Caller audio is held back until the greeting has
# played out (or this long has passed, so a missing end-of-greeting signal can never leave the call deaf).
GREETING_HOLD_MAX_SECS = 6.0
# Last resort when the model has no way to write the opening: a person picking up says this.
OPENING_FALLBACK = "Hello?"
GREETING_HOLD_TAIL_SECS = 0.35
# Said once if the brain fails to write a reply, so the caller is not left in silence.
BRAIN_FALLBACK_LINE = "Sorry, I lost my train of thought. Could you say that again?"


@dataclass(frozen=True)
class AgentLink:
    voice_id: str | None
    provider: str  # always 'inworld' (Custom clones); Grok was dropped


async def fetch_agent_link(settings: Settings, user_id: str | None, session_id: str) -> AgentLink | None:
    """The user's Custom (Inworld clone) choice, or None for Standard. A failed read raises."""
    url = getattr(settings, "supabase_url", None)
    service_key = getattr(settings, "supabase_service_role_key", None)
    if getattr(settings, "mock_mode", False) or not user_id or not url or not service_key:
        return None
    rest = _Rest(url, service_key, timeout_secs=4.0)
    try:
        filters = {"user_id": f"eq.{user_id}", "active": "eq.true"}
        try:
            rows = await rest.select("user_agents", select="voice_id,active,provider", filters=filters, limit=1)
        except Exception as exc:  # noqa: BLE001
            # This lookup runs on EVERY call. If the provider column has not been added to the
            # database yet (HTTP 400, "column ... does not exist"), read without it; such a
            # row predates Inworld clones, so it is treated as dropped-provider below.
            if "HTTP 400" not in str(exc) or "provider" not in str(exc):
                raise
            logger.warning("user_agents.provider column missing; reading without it session=%s", session_id)
            rows = await rest.select("user_agents", select="voice_id,active", filters=filters, limit=1)
    except Exception as exc:  # noqa: BLE001 - the Custom voice must not silently become GPT-Live
        logger.error("agent lookup failed session=%s error=%s; call not connected", session_id, type(exc).__name__)
        raise RuntimeError("the Custom voice could not be checked; call not connected") from None
    finally:
        await rest.aclose()
    if not rows:
        return None
    if rows[0].get("provider") != "inworld":
        # Grok presets were dropped. Never silently reroute a chosen voice to
        # GPT-Live or resurrect Grok: fail honestly so the user reselects.
        logger.error("agent provider %r was dropped session=%s; call not connected", rows[0].get("provider"), session_id)
        raise RuntimeError("the chosen voice provider was dropped; choose your cloned voice or a Standard voice")
    return AgentLink(voice_id=str(rows[0]["voice_id"]) if rows[0].get("voice_id") else None, provider="inworld")


async def resolve_inworld_key(settings: Settings) -> str | None:
    """The Inworld key: saved in admin (app_secrets) first, then the server setting. Cached a minute."""
    cache = _KEY_CACHE
    now = time.monotonic()
    if cache["value"] and now - cache["at"] < _KEY_TTL_SECS:
        return cache["value"]
    saved = None
    url = getattr(settings, "supabase_url", None)
    service_key = getattr(settings, "supabase_service_role_key", None)
    if not getattr(settings, "mock_mode", False) and url and service_key:
        rest = _Rest(url, service_key, timeout_secs=4.0)
        try:
            rows = await rest.select("app_secrets", select="value", filters={"name": "eq.INWORLD_API_KEY"}, limit=1)
            if rows and rows[0].get("value"):
                saved = str(rows[0]["value"]).strip()
        except Exception:  # noqa: BLE001 - fall back to the server setting
            saved = None
        finally:
            await rest.aclose()
    value = saved or getattr(settings, "inworld_api_key", None) or None
    cache.update(value=value, at=now)
    return value


class AgentConversation:
    """One call on the Inworld cloned-voice agent. Same shape as the other conversations."""

    def __init__(
        self,
        *,
        settings: Settings,
        session_id: str,
        serializer: Any,
        send_audio: Callable[[bytes], Awaitable[None]],
        send_control: Callable[[str], Awaitable[None]],
        on_ended: Callable[[str], Awaitable[None]] | None,
        prompt: str,
        greeting: str | None,
        voice_id: str | None,
        opening_cue: str | None = None,
        transcript: Any = None,
        provider: str = "inworld",
        language: str | None = None,
        brain: Any = None,
        on_end_call: Callable[[], None] | None = None,
    ) -> None:
        if provider != "inworld":
            raise ValueError(f"agent provider {provider!r} was dropped; only Inworld clones remain")
        self._settings = settings
        self._provider = provider
        self._session_id = session_id
        self._on_ended = on_ended
        self._transcript = transcript
        self._greeting = greeting
        # With no fixed greeting, the model opens the call itself, guided by this stage direction and its brief.
        self._opening_cue = opening_cue
        # Our own model writes the replies when one is given (Inworld only hears, takes turns and speaks).
        self._brain = brain
        self._prompt = prompt
        # Hanging up: the call conversation passes this in; it ends the call once the goodbye has played.
        self._on_end_call = on_end_call
        self._hangup_requested = False
        self._last_user_text = ""
        self._cues: list[str] = []          # wrap-up cues for Luna's next reply (time budget)
        self._cue_task: asyncio.Task[None] | None = None
        self._spoke_this_response = False   # the response in progress has produced audio (a goodbye)
        model = getattr(settings, "inworld_model", None)
        extra = {"model": model} if model else {}
        self._session_update = build_inworld_session(
            instructions=prompt, voice_id=voice_id, rate=settings.bridge_sample_rate,
            own_llm=self._brain is not None, language=language, **extra,
        )
        self._client: InworldRealtimeClient | None = None
        self._greeted = False
        self._answered_at: float | None = None
        self._last_activity_at: float | None = None
        self._silent_checks = 0
        self._silence_task: asyncio.Task[None] | None = None
        self._task: asyncio.Task[None] | None = None
        self._stopped = False
        self._warned_rate = False
        self._upsampler: PCM16Resampler | None = None
        # Reply timing: from the moment the caller stops talking to the first agent audio.
        self._turn_ended_at: float | None = None
        self._opened_at: float | None = None
        self._greeting_timed = False
        self._latencies_ms: list[int] = []
        self._errors_in_row = 0
        # Own-brain state: what has been said, the reply being written/spoken, and what Inworld is still speaking.
        self._history: list[dict[str, str]] = []
        self._turn_task: asyncio.Task[None] | None = None
        self._inflight = 0          # lines sent to be spoken whose response.done has not arrived
        self._stale_dones = 0       # response.done events still owed by lines we cancelled
        self._idle = asyncio.Event()
        self._idle.set()
        self._drop_audio = False    # after a barge-in, audio of the cut-off line is not played
        self._cancel_sent_at: float | None = None
        self._brain_failures = 0
        # Caller audio is held while the greeting plays (own-brain calls only; see GREETING_HOLD_MAX_SECS).
        self._hold_caller_audio = False
        self._hold_deadline = 0.0
        self._greeting_done_at: float | None = None
        self.call_active = False
        self.sender = PacedAudioSender(
            session_id=session_id,
            serializer=serializer,
            send_audio=send_audio,
            send_control=send_control,
            on_chunk=lambda pcm, rate, channels: get_hub().publish(session_id, DIRECTION_EMYSA, rate, pcm),
        )

    async def start(self) -> None:
        key = await resolve_inworld_key(self._settings)
        if not key:
            raise RuntimeError("the Inworld key is not set")
        self._client = InworldRealtimeClient(api_key=key, session_update=self._session_update)
        await self._client.start()
        self._opened_at = time.monotonic()
        self.sender.start()
        if self._brain is not None:
            logger.info("agent brain=own model=%s session=%s", getattr(self._brain, "model", "?"), self._session_id)
        # Greeting/opening is held until note_call_active(): speaking it now
        # would play into ringing and the callee would answer to silence.
        self._task = asyncio.create_task(self._pump(), name=f"agent-events-{self._session_id}")
        if self.call_active:
            await self._greet()

    async def _open_with_model(self) -> None:
        """No fixed line: the model opens the call from the person's private brief, starting with hello."""
        cue = (self._opening_cue or "").strip()
        send_opening = getattr(self._client, "send_opening", None)
        if self._brain is not None and cue:
            # The cue is a stage direction in the model's context, not something the caller said.
            self._history.append({"role": "user", "content": cue})
            self._hold_caller_audio = True
            self._hold_deadline = time.monotonic() + GREETING_HOLD_MAX_SECS
            self._turn_task = asyncio.create_task(self._run_turn(), name=f"agent-opening-{self._session_id}")
            logger.info("agent model opening the call session=%s", self._session_id)
        elif send_opening is not None and cue:
            await send_opening(cue)
            logger.info("agent model opening the call session=%s", self._session_id)
        else:
            await self._client.send_greeting(OPENING_FALLBACK)  # nothing to write it with: a plain hello

    async def push_audio(self, frame: Any) -> None:
        """Caller audio, sent as it arrives."""
        if self._client is None or self._stopped:
            return
        rate = getattr(frame, "sample_rate", None)
        audio = frame.audio
        target = self._settings.bridge_sample_rate
        if rate != target:
            # Phone carriers send 8 kHz; the agent wants the bridge rate. Resample instead of dropping.
            if not rate or rate > target:
                if not self._warned_rate:
                    self._warned_rate = True
                    logger.warning("agent needs %s Hz caller audio, got %s; dropping", target, rate)
                return
            if self._upsampler is None or self._upsampler.in_rate != rate:
                self._upsampler = PCM16Resampler(rate, target)
                logger.info("agent upsampling caller audio %s->%s Hz session=%s", rate, target, self._session_id)
            audio = self._upsampler.process(audio)
            if not audio:
                return
        # Monitor first: the user hears the callee live even while caller
        # audio is held back from the agent during the greeting.
        get_hub().publish(self._session_id, DIRECTION_CALLER, target, audio)
        if self._hold_caller_audio and not self._greeting_finished():
            return
        if not self.call_active:
            return  # ringing audio must not trigger the agent before answer
        await self._client.send_caller_audio(audio)

    async def note_call_active(self, source: str) -> bool:
        first = not self.call_active
        self.call_active = True
        if first:
            self._answered_at = time.monotonic()
            self._last_activity_at = self._answered_at
            await self._greet()
            self._silence_task = asyncio.create_task(
                self._silence_watcher(), name=f"agent-silence-{self._session_id}"
            )
        return True

    async def _greet(self) -> None:
        """Speak the opening exactly once, only after the callee answered."""
        if self._greeted or self._client is None or self._stopped:
            return
        self._greeted = True
        if self._answered_at is not None:
            logger.info(
                "agent greeting on answer session=%s answer_to_greet_ms=%d",
                self._session_id, int((time.monotonic() - self._answered_at) * 1000),
            )
        if self._greeting:
            if self._brain is not None:
                self._history.append({"role": "assistant", "content": self._greeting})
                self._hold_caller_audio = True
                self._hold_deadline = time.monotonic() + GREETING_HOLD_MAX_SECS
                await self._speak(self._greeting)
            else:
                await self._client.send_greeting(self._greeting)
        elif (self._opening_cue or "").strip():
            await self._open_with_model()

    async def _silence_watcher(self) -> None:
        """Gentle check-ins on a silent line, then wrap up (max_silent_turns)."""
        max_checks = max(1, int(getattr(self._settings, "max_silent_turns", 3) or 3))
        try:
            while not self._stopped and not self._hangup_requested:
                await asyncio.sleep(2.0)
                if not self.call_active or self._brain is None:
                    continue
                if self._inflight > 0 or self.is_speaking() or self._turn_task is not None and not self._turn_task.done():
                    self._last_activity_at = time.monotonic()
                    continue
                last = self._last_activity_at or self._answered_at or time.monotonic()
                if time.monotonic() - last < SILENCE_CHECKIN_SECS:
                    continue
                self._silent_checks += 1
                line = SILENCE_CHECKIN_LINES[min(self._silent_checks - 1, len(SILENCE_CHECKIN_LINES) - 1)]
                logger.info("agent silence check-in %d/%d session=%s", self._silent_checks, max_checks, self._session_id)
                self._history.append({"role": "assistant", "content": line})
                await self._speak(line)
                self._last_activity_at = time.monotonic()
                if self._silent_checks >= max_checks:
                    await self._wait_idle()
                    self._request_hangup("silence")
                    return
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - watcher must never kill a call
            logger.warning("agent silence watcher ended session=%s error=%s", self._session_id, type(exc).__name__)

    async def _pump(self) -> None:
        """Agent events in, agent audio out. Ends when the agent side closes, or gives up on it."""
        ended_reason = "agent-ended"
        try:
            assert self._client is not None
            async for event in self._client.events():
                if event.kind == "user_transcript" and event.text:
                    self._last_user_text = event.text
                    self._last_activity_at = time.monotonic()
                    self._silent_checks = 0
                if event.kind == "audio":
                    if self._drop_audio:
                        continue  # the tail of a line the caller cut off
                    self._errors_in_row = 0
                    self._spoke_this_response = True
                    self._note_first_audio()
                    await self.sender.enqueue(event.audio, self._settings.bridge_sample_rate)
                elif event.kind == "interrupted":
                    await self.sender.interrupt()
                    self._last_activity_at = time.monotonic()
                    self._silent_checks = 0
                    if self._brain is not None:
                        await self._barge_in()
                elif event.kind == "response_done":
                    self._line_done()
                    logger.info("agent event type=response.done session=%s", self._session_id)
                elif event.kind == "user_transcript" and event.text and self._transcript is not None:
                    self._transcript.note("contact", event.text)
                    if self._brain is not None:
                        await self._start_turn(event.text)
                elif event.kind == "user_transcript" and event.text and self._brain is not None:
                    await self._start_turn(event.text)
                elif event.kind == "agent_transcript" and event.text and self._transcript is not None and self._brain is None:
                    # With our own brain the spoken lines are noted as they are sent (see _speak).
                    self._transcript.note("ai", event.text)
                elif event.kind == "error":
                    if self._cancel_sent_at is not None and time.monotonic() - self._cancel_sent_at < CANCEL_ERROR_GRACE_SECS:
                        logger.info("agent error right after cancel, not counted session=%s message=%s", self._session_id, event.text)
                        continue
                    self._errors_in_row += 1
                    logger.warning("agent error session=%s message=%s", self._session_id, event.text)
                    if self._errors_in_row >= MAX_CONSECUTIVE_AGENT_ERRORS:
                        logger.error(
                            "agent gave up session=%s after %d failed replies in a row; ending the call. Last error: %s",
                            self._session_id, self._errors_in_row, event.text,
                        )
                        ended_reason = "agent-error"
                        break
                elif event.kind == "other":
                    if event.raw_type == "response.created":
                        self._spoke_this_response = False
                    elif event.raw_type == "response.done":
                        self._spoke_this_response = False
                    if event.raw_type == "input_audio_buffer.speech_stopped":
                        self._turn_ended_at = time.monotonic()
                    logger.info("agent event type=%s session=%s", event.raw_type or "-", self._session_id)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - reported; the call is then hung up
            logger.warning("agent event loop ended session=%s error=%s", self._session_id, type(exc).__name__)
        finally:
            if not self._stopped and self._on_ended is not None:
                await self._on_ended(ended_reason)

    # -- own brain ---------------------------------------------------------------------------

    async def _speak(self, text: str) -> None:
        """Send one line to be spoken. Lines go one at a time: the next waits for this one's response.done."""
        assert self._client is not None
        self._drop_audio = False
        self._inflight += 1
        self._idle.clear()
        if self._brain is not None and self._transcript is not None:
            self._transcript.note("ai", text)  # lets the goodbye detector see what Emysa said
        await self._client.send_speak(text)

    def _line_done(self) -> None:
        if self._stale_dones > 0:
            self._stale_dones -= 1  # the end of a line we cancelled
        else:
            self._inflight = max(0, self._inflight - 1)
        if self._inflight == 0:
            self._idle.set()
            if self._hold_caller_audio and self._greeting_done_at is None:
                self._greeting_done_at = time.monotonic()  # generated; it may still be playing out

    def _greeting_finished(self) -> bool:
        """True once the caller's audio may flow: the greeting has played out, or the hold ran out."""
        now = time.monotonic()
        played = (
            self._greeting_done_at is not None
            and self.sender.pending_frames() == 0
            and now - self._greeting_done_at >= GREETING_HOLD_TAIL_SECS
        )
        if played or now >= self._hold_deadline:
            self._hold_caller_audio = False
            return True
        return False

    async def _wait_idle(self) -> None:
        try:
            await asyncio.wait_for(self._idle.wait(), SPEAK_DONE_TIMEOUT_SECS)
        except asyncio.TimeoutError:
            logger.warning("agent line never finished; sending the next anyway session=%s", self._session_id)
            self._inflight = 0
            self._stale_dones = 0
            self._idle.set()

    async def _cancel_turn(self) -> None:
        task, self._turn_task = self._turn_task, None
        if task is None or task.done() or task is asyncio.current_task():
            return  # a turn that is ending the call is already finishing: never cancel it from inside
        task.cancel()
        try:
            await task
        except (asyncio.CancelledError, Exception):  # noqa: BLE001 - its own errors were handled in the task
            pass

    async def _barge_in(self) -> None:
        """The caller started talking: stop writing the reply, stop what is being spoken."""
        self._drop_audio = True
        await self._cancel_turn()
        if self._inflight > 0 and self._client is not None:
            self._stale_dones += self._inflight
            self._inflight = 0
            self._idle.set()
            self._cancel_sent_at = time.monotonic()
            try:
                await self._client.send_cancel()
            except Exception:  # noqa: BLE001 - the socket may be closing
                pass

    async def _start_turn(self, text: str) -> None:
        """The caller finished a turn: Luna writes the reply."""
        if len(re.sub(r"[\W_]+", "", text)) < 2:
            logger.info("agent ignored an empty transcript session=%s text=%r", self._session_id, text)
            return  # a breath or a click heard as a word is not a turn
        await self._cancel_turn()  # the previous reply (and its partial history) is settled first
        if self._turn_ended_at is not None:
            logger.info("agent stt ms=%d session=%s", int((time.monotonic() - self._turn_ended_at) * 1000), self._session_id)
        self._last_user_text = text
        self._history.append({"role": "user", "content": text})
        self._turn_task = asyncio.create_task(self._run_turn(), name=f"agent-brain-{self._session_id}")

    def _brain_prompt(self, cues: list[str]) -> str:
        """The instructions Luna gets: the app's, how to hang up, and any time-budget cue for this reply."""
        parts = [self._prompt, BRAIN_HANGUP_RULES, *cues]
        return "\n\n".join(parts)

    async def _run_turn(self) -> None:
        started = time.monotonic()
        queue: asyncio.Queue[str | None] = asyncio.Queue()
        spoken: list[str] = []
        cues, self._cues = self._cues, []
        prompt = self._brain_prompt(cues)
        end_requested = False

        async def produce() -> None:
            try:
                first = True
                async for sentence in self._brain.stream_sentences(prompt, list(self._history)):
                    if first:
                        first = False
                        logger.info("agent brain first_sentence_ms=%d session=%s", int((time.monotonic() - started) * 1000), self._session_id)
                    await queue.put(sentence)
            finally:
                await queue.put(None)

        producer = asyncio.create_task(produce())
        failed = False
        try:
            while True:
                sentence = await queue.get()
                if sentence is None:
                    break
                # Luna hangs up with [[END_CALL]] at the end of her goodbye. It is never spoken. The same
                # guard as the classic engine applies: not while the caller is still asking or talking.
                end, sentence = should_end_call(sentence, self._last_user_text)
                if end:
                    end_requested = True
                if not sentence:
                    continue
                await self._wait_idle()
                await self._speak(sentence)
                spoken.append(sentence)
            await producer  # surfaces a failure of the model call
            self._brain_failures = 0
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - reported; after repeated failures the call ends
            failed = True
            self._brain_failures += 1
            logger.warning("agent brain failed session=%s count=%d error=%s: %s", self._session_id,
                           self._brain_failures, type(exc).__name__, str(exc)[:200])
        finally:
            producer.cancel()
            if spoken:
                self._history.append({"role": "assistant", "content": " ".join(spoken)})
        if end_requested and not failed:
            await self._wait_idle()  # the goodbye has been spoken in full
            self._request_hangup("assistant-ended-call")
            return
        if failed:
            if self._brain_failures >= MAX_CONSECUTIVE_AGENT_ERRORS:
                logger.error("agent gave up session=%s after %d failed replies in a row; ending the call", self._session_id, self._brain_failures)
                if not self._stopped and self._on_ended is not None:
                    await self._on_ended("agent-error")
            elif not spoken:
                await self._wait_idle()
                await self._speak(BRAIN_FALLBACK_LINE)

    # -- hanging up --------------------------------------------------------------------------

    def _request_hangup(self, reason: str) -> None:
        """Ask the call to end. It waits for the goodbye audio to play out before hanging up."""
        if self._hangup_requested or self._stopped:
            return
        self._hangup_requested = True
        logger.info("agent requested hangup session=%s reason=%s", self._session_id, reason)
        if self._on_end_call is not None:
            self._on_end_call()

    def is_speaking(self) -> bool:
        """True while a line is still being spoken or its audio is still being played to the caller."""
        return self._inflight > 0 or bool(getattr(self.sender, "speaking", False))

    async def inject_cue(self, text: str) -> None:
        """A wrap-up cue from the time budget. Luna sees it in her next reply; "time is up" starts that reply now."""
        if self._stopped:
            return
        if self._brain is None:
            logger.info("agent wrap-up cue not delivered (no own brain) session=%s", self._session_id)
            return
        self._cues.append(text)
        if is_hard_cue(text):
            if self._cue_task is not None:
                self._cue_task.cancel()
            self._cue_task = asyncio.create_task(self._run_cue_turn(), name=f"agent-cue-{self._session_id}")

    async def _run_cue_turn(self) -> None:
        prev = self._turn_task
        if prev is not None and not prev.done():
            await asyncio.wait({prev})  # let the reply being spoken finish; never cut it off
        if self._stopped or self._hangup_requested or not self._cues:
            return
        await self._wait_idle()
        if self._turn_task is not None and not self._turn_task.done():
            return  # the caller spoke meanwhile; that reply carries the cue
        self._turn_task = asyncio.create_task(self._run_turn(), name=f"agent-brain-{self._session_id}")

    def _note_first_audio(self) -> None:
        """Log how long the agent took: the opening line after connect, and each reply after the caller stopped."""
        now = time.monotonic()
        if self._turn_ended_at is not None:
            ms = int((now - self._turn_ended_at) * 1000)
            self._turn_ended_at = None
            self._latencies_ms.append(ms)
            logger.info("agent latency ms=%d kind=reply session=%s", ms, self._session_id)
        elif not self._greeting_timed and self._opened_at is not None:
            self._greeting_timed = True
            logger.info("agent latency ms=%d kind=greeting session=%s", int((now - self._opened_at) * 1000), self._session_id)

    async def stop(self, reason: str = "stopped") -> None:
        self._stopped = True
        for helper in (self._silence_task, self._cue_task):
            if helper is not None and helper is not asyncio.current_task():
                helper.cancel()
        await self._cancel_turn()
        task = self._task
        if task is not None and task is not asyncio.current_task():
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass
        elif task is not None:
            task.cancel()
        if self._client is not None:
            try:
                await self._client.close()
            except Exception:  # noqa: BLE001 - closing a dead socket is not an error
                pass
        await self.sender.stop()
        get_hub().close_room(self._session_id)
        logger.info("agent conversation stopped session=%s reason=%s", self._session_id, reason)

    def stats(self) -> dict[str, Any]:
        out: dict[str, Any] = {"engine": "agent", **self.sender.stats()}
        if self._latencies_ms:
            out["replyLatencyMsLast"] = self._latencies_ms[-1]
            out["replyLatencyMsAvg"] = int(sum(self._latencies_ms) / len(self._latencies_ms))
            out["replies"] = len(self._latencies_ms)
        return out
