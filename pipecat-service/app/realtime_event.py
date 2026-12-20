"""Shared realtime-agent event type (Inworld speech-to-speech)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RealtimeEvent:
    """What the other side reported. `audio` holds decoded PCM; `text` holds transcript or error text."""

    kind: str  # audio | interrupted | user_transcript | agent_transcript | error | other
    audio: bytes = b""
    text: str = ""
    raw_type: str = ""
    call_id: str = ""
