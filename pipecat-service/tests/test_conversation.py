"""Audio pipeline tests: greeting on answer, two-way audio, pacing, errors.

The real Pipecat live pipeline runs here with an offline stand-in for the
speech-to-speech service (injected via `live_llm=`), so the wiring
(aggregators, transcript notes, bridge output, pacing, ACAF serialization)
is exercised without provider keys. The provider itself is not exercised;
only a live call can do that. There is no classic STT/LLM/TTS pipeline any
more — a fake must go in the live slot or it would silently become a real
provider call.
"""

from __future__ import annotations

import asyncio
import json
import math
import struct
import time

import pytest
from fastapi.testclient import TestClient
from pipecat.frames.frames import (
    InputAudioRawFrame,
    LLMContextFrame,
    LLMFullResponseEndFrame,
    LLMFullResponseStartFrame,
    LLMTextFrame,
    SpeechOutputAudioRawFrame,
    TranscriptionFrame,
)
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

from app.config import load_settings
from app.conversation import CallConversation, PacedAudioSender, clog
from app.main import create_app
from app.protocol import CONTROL_CALL_ACTIVE, AudioFrame
from app.serializer import TelegramFrameSerializer
from tests.test_integration_bridge import audio_frame, hello, receive_control

RATE = 16000


class FakeLiveLLM(FrameProcessor):
    """Stand-in speech-to-speech service: speaks on the opening cue and
    after a burst of caller audio, like the real live model would."""

    def __init__(self, reply_chunks=None) -> None:
        super().__init__(name="FakeLiveLLM")
        self.contexts: list[list[str]] = []
        self.heard_frames = 0
        self.spoken_chunks: list[str] = []
        self._reply_chunks = reply_chunks or ["Sure, happy to help with that."]
        self._replied_to_audio = False

    async def _speak(self) -> None:
        await self.push_frame(LLMFullResponseStartFrame())
        for chunk in self._reply_chunks:
            self.spoken_chunks.append(chunk)
            await self.push_frame(LLMTextFrame(chunk))
        pcm = b"".join(
            struct.pack("<h", int(8000 * math.sin(2 * math.pi * 200 * i / RATE)))
            for i in range(RATE // 2)
        )
        await self.push_frame(
            SpeechOutputAudioRawFrame(audio=pcm, sample_rate=RATE, num_channels=1)
        )
        await self.push_frame(LLMFullResponseEndFrame())

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if isinstance(frame, LLMContextFrame):
            self.contexts.append([m.get("content") for m in frame.context.get_messages()])
            await self._speak()
            return
        if isinstance(frame, InputAudioRawFrame):
            self.heard_frames += 1
            if self.heard_frames == 10 and not self._replied_to_audio:
                self._replied_to_audio = True
                # The caller's final transcript travels upstream, as with
                # the real live service; the reply comes back as speech.
                await self.push_frame(
                    TranscriptionFrame(text="hello there", user_id="caller", timestamp=str(time.time())),
                    FrameDirection.UPSTREAM,
                )
                await self._speak()
            return
        await self.push_frame(frame, direction)


def make_conversation(greeting="Hello from test", extra_env=None, llm=None):
    env = {
        "ASSISTANT_BRIDGE_SECRET": "x" * 32,
        "OPENAI_API_KEY": "ok_test_key_value_123456",
        "ASSISTANT_GREETING": greeting,
    }
    if extra_env:
        env.update(extra_env)
    settings = load_settings(env)
    ser = TelegramFrameSerializer(
        "s1",
        params=TelegramFrameSerializer.InputParams(
            bridge_sample_rate=RATE, bridge_channels=1, auto_hang_up=False
        ),
    )
    out: list[bytes] = []
    ctl: list[str] = []

    async def send_audio(b: bytes) -> None:
        out.append(b)

    async def send_control(t: str) -> None:
        ctl.append(t)

    llm = llm or FakeLiveLLM()
    conv = CallConversation(
        settings=settings,
        session_id="s1",
        serializer=ser,
        send_audio=send_audio,
        send_control=send_control,
        live_llm=llm,
    )
    return conv, out, ctl, llm


def caller_frame() -> InputAudioRawFrame:
    return InputAudioRawFrame(audio=b"\x10\x00" * 320, sample_rate=RATE, num_channels=1)


class TestGreetingOnAnswer:
    async def test_no_audio_before_the_call_is_answered(self):
        conv, out, _, _ = make_conversation()
        await conv.start()
        try:
            await asyncio.sleep(0.4)
            assert out == [], "assistant must not speak while the phone is still ringing"
            assert not conv.call_active
        finally:
            await conv.stop("test")

    async def test_greeting_is_spoken_once_the_call_is_active(self):
        conv, out, _, _ = make_conversation()
        await conv.start()
        try:
            assert await conv.note_call_active("relay-signal") is True
            await asyncio.sleep(1.2)
            assert len(out) >= 20, "half a second of speech is 25 x 20 ms frames"
            frame = AudioFrame.decode(out[0])
            assert frame.sample_rate == RATE
            assert len(frame.payload) == RATE // 50 * 2  # 20 ms of pcm16
        finally:
            await conv.stop("test")

    async def test_greeting_is_not_repeated(self):
        conv, out, _, _ = make_conversation()
        await conv.start()
        try:
            assert await conv.note_call_active("relay-signal") is True
            assert await conv.note_call_active("first-inbound-audio") is False
            await asyncio.sleep(1.2)
            assert conv.stats()["framesEnqueued"] == 25
        finally:
            await conv.stop("test")

    async def test_first_inbound_audio_does_not_fabricate_an_answer(self):
        # The provider's answer event (ACAF call_active) is the source of
        # truth. Early audio must never mark the call answered — that is what
        # started the conversation timer while the phone was still ringing.
        conv, out, _, _ = make_conversation()
        await conv.start()
        try:
            await conv.push_audio(caller_frame())
            assert conv.call_active_source is None
            assert conv.talk_seconds() == 0
            await asyncio.sleep(0.6)
            assert out == [], "no greeting before the real answer event"
        finally:
            await conv.stop("test")

    async def test_first_inbound_audio_answers_only_when_opted_in(self):
        # Legacy relays that cannot send the answer event can opt back in.
        conv, out, _, _ = make_conversation(
            extra_env={"ASSISTANT_ANSWER_ON_FIRST_AUDIO": "true"}
        )
        await conv.start()
        try:
            await conv.push_audio(caller_frame())
            assert conv.call_active_source == "first-inbound-audio"
            await asyncio.sleep(1.2)
            assert out
        finally:
            await conv.stop("test")

    async def test_talk_duration_runs_from_the_answer_not_from_dial(self):
        conv, _, _, _ = make_conversation()
        await conv.start()
        try:
            assert conv.talk_seconds() == 0
            await conv.note_call_active("relay-signal")
            await asyncio.sleep(0.35)
            assert 0 <= conv.talk_seconds() <= 2
            assert conv.ring_seconds() >= 0
        finally:
            await conv.stop("test")

    async def test_greeting_is_in_the_llm_context(self):
        conv, _, _, llm = make_conversation("Hi, it is Emysa")
        await conv.start()
        try:
            await conv.note_call_active("relay-signal")
            await asyncio.sleep(1.0)
            assert llm.contexts, "the opening cue never reached the live model"
            assert any(
                "Open with something close to: Hi, it is Emysa" in (m or "")
                for m in llm.contexts[0]
            )
        finally:
            await conv.stop("test")


class TestTwoWayAudio:
    async def test_caller_speech_produces_a_spoken_reply(self):
        conv, out, _, llm = make_conversation()
        await conv.start()
        try:
            await conv.note_call_active("relay-signal")
            await asyncio.sleep(1.2)
            before = len(out)
            for _ in range(30):
                await conv.push_audio(caller_frame())
                await asyncio.sleep(0.02)
            await asyncio.sleep(1.5)
            assert llm.heard_frames == 30, "caller audio never reached the live model"
            assert len(out) - before >= 20, "no reply audio after the caller spoke"
            assert conv.stats()["inboundFrames"] == 30
        finally:
            await conv.stop("test")

    async def test_stop_is_prompt_and_idempotent(self):
        conv, _, _, _ = make_conversation()
        await conv.start()
        await conv.note_call_active("relay-signal")
        started = time.monotonic()
        await conv.stop("test")
        await conv.stop("test")
        assert time.monotonic() - started < 3.0


class TestPacedSender:
    def _sender(self, out, errors=None):
        ser = TelegramFrameSerializer(
            "s1",
            params=TelegramFrameSerializer.InputParams(
                bridge_sample_rate=RATE, bridge_channels=1, auto_hang_up=False
            ),
        )

        async def send_audio(b):
            if errors is not None and len(out) == 1 and not errors:
                errors.append(1)
                raise RuntimeError("socket write failed")
            out.append(b)

        async def send_control(t):
            pass

        # Pin the lead: these tests assert the pacing arithmetic, which must
        # not shift when the production default cushion is tuned.
        return PacedAudioSender(
            session_id="s1",
            serializer=ser,
            send_audio=send_audio,
            send_control=send_control,
            lead_secs=0.06,
        )

    async def test_audio_is_released_at_real_time_speed(self):
        out: list[bytes] = []
        sender = self._sender(out)
        sender.start()
        try:
            await sender.enqueue(b"\x01\x00" * (RATE // 2), RATE)  # 0.5 s
            await asyncio.sleep(0.25)
            assert 5 < len(out) < 22, f"expected roughly half released, got {len(out)}"
            await asyncio.sleep(0.5)
            assert len(out) == 25
        finally:
            await sender.stop()

    async def test_default_lead_is_a_real_jitter_cushion(self):
        # 60 ms (3 frames) caused audible skipping on the callee side; the
        # default must give the relay a real cushion, and be tunable by env.
        from app.conversation import SEND_LEAD_SECS, UNDERRUN_RESET_SECS

        assert SEND_LEAD_SECS >= 0.15
        assert UNDERRUN_RESET_SECS > SEND_LEAD_SECS
        base = {"ASSISTANT_MOCK_MODE": "true"}
        assert load_settings(base).send_lead_secs == SEND_LEAD_SECS
        assert load_settings({**base, "ASSISTANT_SEND_LEAD_SECS": "0.3"}).send_lead_secs == 0.3

    async def test_interrupt_drops_queued_audio(self):
        out: list[bytes] = []
        sender = self._sender(out)
        sender.start()
        try:
            await sender.enqueue(b"\x01\x00" * (RATE * 2), RATE)  # 2 s
            await asyncio.sleep(0.2)
            dropped = await sender.interrupt()
            assert dropped > 50
            sent = len(out)
            await asyncio.sleep(0.3)
            assert len(out) - sent <= 1
        finally:
            await sender.stop()

    async def test_a_failed_send_does_not_kill_the_stream(self):
        out: list[bytes] = []
        sender = self._sender(out, errors=[])
        sender.start()
        try:
            await sender.enqueue(b"\x01\x00" * (RATE // 5), RATE)  # 10 frames
            await asyncio.sleep(0.6)
            assert sender.send_errors == 1
            assert len(out) == 9
        finally:
            await sender.stop()


def test_clog_puts_fields_in_the_message_and_never_needs_extra(capfd):
    from loguru import logger

    lines: list[str] = []
    handle = logger.add(lambda m: lines.append(str(m)), level="INFO")
    try:
        clog("INFO", "sess-1", "stt transcript received", chars=12)
    finally:
        logger.remove(handle)
    assert "[call sess-1] stt transcript received chars=12" in lines[0]


class TestBridgeEndToEnd:
    """Through the real WebSocket bridge, in mock mode."""

    def test_relay_call_active_signal_makes_the_bridge_speak(self):
        app = create_app(load_settings({"ASSISTANT_MOCK_MODE": "true"}))
        with TestClient(app) as client:
            with client.websocket_connect("/stream") as ws:
                ws.send_text(hello(platform="whatsapp"))
                assert json.loads(ws.receive_text())["type"] == "ready"
                ws.send_text(json.dumps({"type": CONTROL_CALL_ACTIVE}))
                message = ws.receive()
                assert message.get("bytes"), "no greeting audio after call_active"
                assert AudioFrame.decode(message["bytes"]).sample_rate == 16000

    def test_bridge_stays_silent_until_answered(self):
        app = create_app(load_settings({"ASSISTANT_MOCK_MODE": "true"}))
        with TestClient(app) as client:
            with client.websocket_connect("/stream") as ws:
                ws.send_text(hello(platform="whatsapp"))
                ws.receive_text()
                ws.send_text(json.dumps({"type": "ping"}))
                # The first thing back is the pong, not audio.
                assert json.loads(ws.receive_text())["type"] == "pong"

    def test_caller_audio_alone_never_triggers_the_greeting(self):
        # Default: only the provider's answer event counts as an answer.
        app = create_app(load_settings({"ASSISTANT_MOCK_MODE": "true"}))
        with TestClient(app) as client:
            with client.websocket_connect("/stream") as ws:
                ws.send_text(hello(platform="whatsapp"))
                ws.receive_text()
                ws.send_bytes(audio_frame(b"\x10\x00" * 320, seq=0))
                ws.send_text(json.dumps({"type": "ping"}))
                # The next thing back is the pong — no greeting audio.
                message = ws.receive()
                if message.get("bytes"):
                    pytest.fail("greeting fired on first audio without an answer event")
                assert json.loads(message["text"])["type"] == "pong"

    def test_caller_audio_triggers_greeting_for_relays_without_the_signal(self):
        app = create_app(
            load_settings(
                {
                    "ASSISTANT_MOCK_MODE": "true",
                    "ASSISTANT_ANSWER_ON_FIRST_AUDIO": "true",
                }
            )
        )
        with TestClient(app) as client:
            with client.websocket_connect("/stream") as ws:
                ws.send_text(hello(platform="whatsapp"))
                ws.receive_text()
                ws.send_bytes(audio_frame(b"\x00\x00" * 320, seq=0))
                assert ws.receive().get("bytes")

    def test_peer_hangup_releases_the_session(self):
        app = create_app(load_settings({"ASSISTANT_MOCK_MODE": "true"}))
        with TestClient(app) as client:
            with client.websocket_connect("/stream") as ws:
                ws.send_text(hello(platform="whatsapp"))
                ws.receive_text()
                ws.send_text(json.dumps({"type": "hangup"}))
            deadline = time.monotonic() + 3
            while time.monotonic() < deadline and len(app.state.service.registry):
                time.sleep(0.05)
            assert len(app.state.service.registry) == 0


class TestStreamedReplyKeepsItsSpaces:
    async def test_streamed_text_chunks_join_with_word_spacing(self):
        # The live model streams word tokens with their leading space; the
        # transcript/context join must not eat them ("happytohelpyou").
        llm = FakeLiveLLM(
            reply_chunks=["Sure,", " happy", " to", " help", " you", " out."]
        )
        conv, out, _, _ = make_conversation(greeting="", llm=llm)
        await conv.start()
        try:
            await conv.note_call_active("relay-signal")
            await asyncio.sleep(1.5)
            assert "".join(llm.spoken_chunks) == "Sure, happy to help you out."
            contents = [m.get("content") or "" for m in conv._context.get_messages()]
            assert any("happy to help you out" in c for c in contents), contents
        finally:
            await conv.stop("test")
