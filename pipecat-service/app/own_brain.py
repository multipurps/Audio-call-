"""Our own language model (Luna) as the brain of a speech-to-speech call.

The speech-to-speech provider (Inworld) keeps the parts it is good at: hearing the caller, taking
turns, the transcript, and speaking in the caller's cloned voice. It is not asked to think. When the
caller finishes a turn, the transcript comes here, Luna writes the reply, and the reply goes back to
the provider to be spoken verbatim (Inworld's `response.speak`). So the provider's own model, and
whether a given plan allows it, never matters.

The reply is streamed and cut into sentences as it arrives, so the first sentence can be spoken while
the rest is still being written.
"""

from __future__ import annotations

import re
from collections.abc import AsyncIterator
from typing import Any

from app.config import Settings, llm_reasoning_extra

#: A short first sentence starts the audio sooner; later ones are kept longer so speech is not choppy.
MIN_FIRST_CHARS = 8
MIN_NEXT_CHARS = 24
#: Only the most recent turns are sent, so a long call does not grow the request (and the cost) forever.
MAX_HISTORY_MESSAGES = 40

# A sentence ends at . ! ? or an ellipsis, optionally followed by a closing quote or bracket, and then
# whitespace. Requiring the whitespace keeps "3.5" and "e.g.x" whole while the text is still arriving.
_BOUNDARY = re.compile(r"(?<=[.!?\u2026])[\"')\]]*\s+")
_EMOJI = re.compile(
    "[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]",
)
_MARKDOWN = re.compile(r"[*_`#~]+")

#: How Luna ends a call. She only writes the words to be spoken, so she cannot call a tool: like the
#: classic pipeline, she adds this token at the very end of her goodbye. It is never spoken; the call
#: conversation strips it and hangs up once the goodbye has been said.
END_CALL_TAG = "[[END_CALL]]"
_END_CALL_TAG = re.compile(r"\[\[\s*END[_ ]?CALL\s*\]\]", re.I)

#: Appended to the instructions Luna is given on a Custom voice call. It also overrides the shared
#: instructions' mention of an end_call action, which only GPT-Live has.
HANGUP_RULES = (
    "Ending the call: you are on a live phone call and you write only the words to be spoken aloud. "
    "You hang up by writing the exact token " + END_CALL_TAG + " at the very end of your last line. "
    "Do that when the conversation is finished and you are saying your final goodbye, or when the "
    "person clearly asks you to hang up or end the call (say a brief goodbye first, then the token). "
    "The token is never spoken. Never write it while the person is still asking or talking, never "
    "write it on a line that is not a goodbye, and never mention it. For you the token is the "
    "end_call action: ignore any other instruction about handing an action to a backend."
)


def split_ready(buffer: str, min_chars: int) -> tuple[list[str], str]:
    """The complete sentences at the front of `buffer` (each at least `min_chars` long), and the rest."""
    ready: list[str] = []
    start = 0
    for match in _BOUNDARY.finditer(buffer):
        piece = buffer[start : match.end()].strip()
        if len(piece) >= min_chars:
            ready.append(piece)
            start = match.end()
    return ready, buffer[start:]


def clean_for_speech(text: str) -> str:
    """Text as it should be spoken: no markdown marks or emoji, one space between words.

    Square-bracket tags such as [laughs] are left alone: the voice reads those as delivery cues.
    The end-of-call token is kept whole (the markdown pass would otherwise eat its underscore) so the
    call conversation can see it and hang up; it is never spoken."""
    text = _END_CALL_TAG.sub("\x00", text)
    text = _MARKDOWN.sub("", text)
    text = _EMOJI.sub("", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text.replace("\x00", END_CALL_TAG)


class LlmBrain:
    """Streams one reply from an OpenAI-compatible chat model, as speakable sentences."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        base_url: str | None = None,
        extra: dict[str, Any] | None = None,
        client: Any = None,
        max_history: int = MAX_HISTORY_MESSAGES,
    ) -> None:
        self.model = model
        self._extra = dict(extra or {})
        self._max_history = max_history
        if client is None:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=api_key, base_url=base_url or None, timeout=30.0, max_retries=0)
        self._client = client

    @classmethod
    def from_settings(cls, settings: Settings) -> LlmBrain | None:
        """The brain for this deployment's configured model (Luna), or None if no key is set."""
        key = getattr(settings, "resolved_llm_api_key", lambda: "")()
        if not key or getattr(settings, "mock_mode", False):
            return None
        model = settings.resolved_llm_model()
        return cls(
            api_key=key,
            model=model,
            base_url=settings.resolved_llm_base_url(),
            extra=llm_reasoning_extra(model, settings.llm_reasoning_effort),
        )

    async def complete(
        self, system_prompt: str, history: list[dict[str, str]], *, json_mode: bool = False,
        max_tokens: int = 280, temperature: float | None = None,
    ) -> str:
        """One whole (non-streamed) reply: the same model, key and reasoning settings as a call."""
        messages = [{"role": "system", "content": system_prompt}, *history[-self._max_history :]]
        kwargs: dict[str, Any] = {**self._extra, "max_completion_tokens": max_tokens}
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        if temperature is not None and not self._extra:  # reasoning models reject a temperature
            kwargs["temperature"] = temperature
        resp = await self._client.chat.completions.create(model=self.model, messages=messages, **kwargs)
        choices = getattr(resp, "choices", None) or []
        return (choices[0].message.content or "") if choices else ""

    async def stream_sentences(self, system_prompt: str, history: list[dict[str, str]]) -> AsyncIterator[str]:
        messages = [{"role": "system", "content": system_prompt}, *history[-self._max_history :]]
        stream = await self._client.chat.completions.create(
            model=self.model, messages=messages, stream=True, **self._extra,
        )
        buffer = ""
        first = True
        try:
            async for chunk in stream:
                choices = getattr(chunk, "choices", None)
                delta = choices[0].delta.content if choices else None
                if not delta:
                    continue
                buffer += delta
                ready, buffer = split_ready(buffer, MIN_FIRST_CHARS if first else MIN_NEXT_CHARS)
                for sentence in ready:
                    spoken = clean_for_speech(sentence)
                    if spoken:
                        first = False
                        yield spoken
            tail = clean_for_speech(buffer)
            if tail:
                yield tail
        finally:
            close = getattr(stream, "close", None)
            if close is not None:
                try:
                    await close()
                except Exception:  # noqa: BLE001 - closing a finished or cancelled stream
                    pass
