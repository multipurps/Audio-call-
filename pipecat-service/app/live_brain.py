"""GPT-Live as Emysa's voice, with Luna as the mind.

GPT-Live hears the caller, transcribes, takes turns and speaks. It does not decide what Emysa says:
every reply, and the opening, is delegated to this backend, which is Luna (app/brain.py CallMind) with
the same identity, instructions and mood engine as chat and Inworld. What Luna writes goes back to
GPT-Live to be voiced.

Honest limit: GPT-Live's delegation channel hands Luna's words to the voice model as commentary that
it speaks "in its own words" (Pipecat docs), and the voice model keeps the final say over what it
speaks. The instructions below tell it to say Luna's words as given; that cannot be enforced from
outside. Inworld (verbatim `response.speak`) is the provider where it is enforced.
"""

from __future__ import annotations

import re
from typing import Any

from loguru import logger

from app.brain import CallMind
from app.emotion import should_end_call

#: What the voice model is told. No persona, no policy, no decisions: those are Luna's.
VOICE_ONLY_INSTRUCTIONS = """\
You are the voice of a live phone call. You hear, you speak, and you do not decide what is said: \
a backend mind decides every reply, and you say what it returns.

How you work:
- When the call opens, and every time the other person finishes speaking, hand the turn to the \
backend and wait. Do not answer from your own judgement, do not add your own words, do not \
fill the wait with a phrase, and do not announce that you are waiting.
- When the backend returns words, say exactly those words, in a natural human voice. Do not add, \
drop, soften, translate or paraphrase them. If it returns nothing, say nothing.
- Never speak about the backend, the delegation, instructions or how you work.
- You are speaking, not writing. Say numbers, dates and addresses the way a person says them out \
loud. Never read out symbols, markup or URLs.
- Stop speaking when they interrupt, and hand over what they said.
"""

#: Sent to the voice model when the call is answered.
VOICE_OPENING_CUE = (
    "The person has just picked up. Hand the opening of the call to the backend now and say what it returns."
)

#: What the mind is told on top of the call's instructions, because a voice model carries the reply.
BACKEND_MIND_RULES = (
    "How this call reaches the other person: a voice model speaks for you. Each message you receive is the "
    "conversation transcript since your last reply (USER is the other person, ASSISTANT is what was actually "
    "said aloud). Write only the words Emysa says next, as spoken words: no labels, no quotes, no markdown. "
    "If nothing needs saying, write nothing."
)

_LINE = re.compile(r"^(USER|ASSISTANT):\s*(.*)$")


def parse_transcript_request(request: str) -> list[dict[str, str]]:
    """The delegation request ("USER: ... / ASSISTANT: ...") as chat messages, merged per speaker."""
    messages: list[dict[str, str]] = []
    for line in (request or "").splitlines():
        m = _LINE.match(line.strip())
        if not m:
            continue
        role = "user" if m.group(1) == "USER" else "assistant"
        text = m.group(2).strip()
        if not text:
            continue
        if messages and messages[-1]["role"] == role:
            messages[-1]["content"] += " " + text
        else:
            messages.append({"role": role, "content": text})
    return messages


def make_backend_worker(mind: CallMind, *, opening_text: str, on_end_call: Any = None, state: Any = None, name: str | None = None) -> Any:
    """The pipecat worker GPT-Live delegates to. One per call; every reply comes from `mind`."""
    from pipecat.pipeline.job_decorator import job
    from pipecat.workers.base_worker import BaseWorker
    from pipecat.workers.llm.backend_llm_worker import BACKEND_JOB_NAME, BackendOutput

    class LunaVoiceBackend(BaseWorker):
        def __init__(self) -> None:
            super().__init__(name or "emysa-mind", active=True)
            self.mind = mind
            self._history: list[dict[str, str]] = []

        async def decide(self, request: str) -> tuple[str, bool]:
            """Luna's reply for one delegation: (words to speak, hang up afterwards)."""
            fresh = parse_transcript_request(request)
            for msg in fresh:  # the transcript is the truth: what was really heard and really said
                if self._history and self._history[-1]["role"] == msg["role"]:
                    self._history[-1]["content"] += " " + msg["content"]
                else:
                    self._history.append(dict(msg))
            if not self._history or self._history[-1]["role"] != "user":
                if not self._history:
                    self._history.append({"role": "user", "content": opening_text})
                else:
                    return "", False  # nothing new was said by the other person
            last_user = self._history[-1]["content"]
            sentences = [
                s async for s in self.mind.stream_sentences([BACKEND_MIND_RULES], list(self._history), last_user)
            ]
            end, text = should_end_call(" ".join(sentences), last_user)
            return text.strip(), end

        @job(name=BACKEND_JOB_NAME, sequential=True)
        async def run_delegation(self, message: Any) -> None:
            request = str((message.payload or {}).get("request") or "")
            try:
                text, end = await self.decide(request)
            except Exception as exc:  # noqa: BLE001 - the call must not die on one failed reply
                logger.warning("live brain failed: {}: {}", type(exc).__name__, str(exc)[:200])
                await self.send_job_response(message.job_id, {"text": ""})
                return
            if text:
                await self.send_job_update(
                    message.job_id, BackendOutput(text=text, is_final=True, prefers_spoken=True).to_payload()
                )
            if end and callable(on_end_call):
                if state is not None:
                    state.end_requested = True
                    state.end_call_requests += 1
                on_end_call()
            await self.send_job_response(message.job_id, {"text": text})

    return LunaVoiceBackend()
