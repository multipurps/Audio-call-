"""Mock implementations for mock mode only.

Real calls are speech-to-speech (GPT-Live / Inworld); the classic
STT -> LLM -> Fish provider factories were deleted in Batch 4. Mock mode
exercises transport, protocol, session lifecycle and serializers with no
provider keys. The mock tone is never a live-call fallback.
"""

from __future__ import annotations

import math
import struct
import time
from typing import Any

from loguru import logger

from app.config import Settings, llm_reasoning_extra

# --------------------------------------------------------------------------
# Mock audio
# --------------------------------------------------------------------------


def synthesize_tone(
    text: str,
    *,
    sample_rate: int,
    duration_ms: int | None = None,
    channels: int = 1,
) -> bytes:
    """Deterministic speech-like PCM16 for a piece of text.

    Not real speech: a low fundamental with two formant-ish harmonics whose
    frequencies are derived from a hash of the text. It is audible (so a human
    can hear the call working), deterministic (so tests can assert on it), and
    never silent (so a broken mixer cannot pass by accident).
    """
    digest = sum(ord(c) * (i + 1) for i, c in enumerate(text)) if text else 1
    fundamental = 90 + (digest % 60)  # 90-150 Hz, a plausible voice range
    if duration_ms is None:
        # Roughly conversational pace: ~14 characters per second of speech.
        duration_ms = max(300, int(len(text) / 14.0 * 1000))

    frames = int(sample_rate * duration_ms / 1000)
    out = bytearray()
    for i in range(frames):
        t = i / sample_rate
        # Fade in/out so concatenated utterances do not click at the seams.
        edge = min(i, frames - 1 - i) / max(1, int(sample_rate * 0.01))
        envelope = min(1.0, edge)
        value = (
            0.6 * math.sin(2 * math.pi * fundamental * t)
            + 0.25 * math.sin(2 * math.pi * fundamental * 2.1 * t)
            + 0.1 * math.sin(2 * math.pi * fundamental * 3.3 * t)
        )
        sample = int(max(-1.0, min(1.0, value * envelope * 0.7)) * 32767)
        for _ in range(channels):
            out += struct.pack("<h", sample)
    return bytes(out)


# --------------------------------------------------------------------------
# Mock LLM
# --------------------------------------------------------------------------

#: Short, natural, non-committal phone replies. Kept to one sentence each
#: deliberately: the brief requires the assistant not be verbose, and a mock
#: that produces paragraphs would hide latency and pacing problems in the
#: audio path.
MOCK_REPLIES = (
    "Sure, let me take a look.",
    "Got it, one moment.",
    "Okay, that makes sense.",
    "Right, I see what you mean.",
    "Hmm, let me think about that.",
    "Sorry, could you say that again?",
    "Alright, I'll check on that.",
    "Yep, I'm with you.",
)

MOCK_UNCLEAR_REPLIES = (
    "Sorry, I didn't catch that.",
    "Could you repeat that? It was a bit muffled.",
)


class MockLLM:
    """Deterministic stand-in for a conversational LLM.

    Rotates through replies by turn count so successive turns differ (which
    makes it obvious in a recording whether turn-taking works), and returns an
    "I didn't catch that" reply when the transcript is empty, which is the
    silence case the brief calls out.
    """

    def __init__(self, *, sample_rate: int = 16000) -> None:
        self.sample_rate = sample_rate
        self.turn_count = 0
        self.history: list[dict[str, str]] = []

    def respond(self, user_text: str) -> str:
        self.history.append({"role": "user", "content": user_text})
        if not user_text.strip():
            reply = MOCK_UNCLEAR_REPLIES[self.turn_count % len(MOCK_UNCLEAR_REPLIES)]
        else:
            reply = MOCK_REPLIES[self.turn_count % len(MOCK_REPLIES)]
        self.turn_count += 1
        self.history.append({"role": "assistant", "content": reply})
        return reply

    def reset(self) -> None:
        self.turn_count = 0
        self.history.clear()


class MockSTT:
    """Returns a fixed transcript so pipeline flow is testable end to end."""

    def __init__(self, transcript: str = "hello there") -> None:
        self.transcript = transcript
        self.calls = 0

    def transcribe(self, pcm: bytes) -> str:
        self.calls += 1
        return self.transcript


class MockTTS:
    """Generates real PCM via `synthesize_tone`, chunked into frames."""

    def __init__(self, *, sample_rate: int = 16000, frame_ms: int = 20) -> None:
        self.sample_rate = sample_rate
        self.frame_ms = frame_ms
        self.requests = 0

    def synthesize(self, text: str) -> bytes:
        self.requests += 1
        return synthesize_tone(text, sample_rate=self.sample_rate)

    def frames(self, text: str) -> list[bytes]:
        """Produce telephony-style fixed-size frames for the given text."""
        from app.audio import chunk_pcm16, pcm16_frame_bytes

        pcm = self.synthesize(text)
        size = pcm16_frame_bytes(self.sample_rate, self.frame_ms)
        return chunk_pcm16(pcm, size)


# --------------------------------------------------------------------------
# Provider factories
