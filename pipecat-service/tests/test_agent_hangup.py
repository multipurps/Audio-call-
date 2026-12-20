"""The Custom voice (Inworld + Luna) hangs up by itself. Grok presets were dropped."""

import asyncio
import json
import types

import pytest

from app import agent_conversation as gc
from app import own_brain as ob
from app.call_wrapup import FarewellTracker, is_hard_cue, wrapup_cue
from app.realtime_event import RealtimeEvent
from tests.test_conversation import make_conversation


async def settle(n=60):
    for _ in range(n):
        await asyncio.sleep(0)


# --------------------------------------------------------------------------------------- fakes


class FakeClient:
    """Stands in for the Inworld socket."""

    def __init__(self, session_update):
        self.session_update = session_update
        self.spoken, self.cancels, self.results, self.response_creates = [], 0, [], 0
        self.q: asyncio.Queue = asyncio.Queue()

    async def start(self): ...
    async def send_caller_audio(self, pcm): ...
    async def send_speak(self, text): self.spoken.append(text)
    async def send_greeting(self, text): self.spoken.append(text)
    async def send_cancel(self): self.cancels += 1
    async def send_function_result(self, call_id, output): self.results.append((call_id, output))
    async def send_response_create(self): self.response_creates += 1
    async def close(self): ...

    async def events(self):
        while True:
            ev = await self.q.get()
            if ev is None:
                return
            yield ev

    def push(self, kind, **kw):
        self.q.put_nowait(RealtimeEvent(kind, **kw))


class FakeSender:
    def __init__(self, **_):
        self.speaking = False

    def start(self): ...
    async def enqueue(self, pcm, rate, channels=1): ...
    async def interrupt(self): return 0
    async def stop(self): ...
    def stats(self): return {}


class FakeBrain:
    model = "gpt-6-luna"

    def __init__(self, replies):
        self.replies, self.prompts, self.histories = list(replies), [], []

    async def stream_sentences(self, prompt, history):
        self.prompts.append(prompt)
        self.histories.append([dict(m) for m in history])
        for sentence in self.replies.pop(0):
            yield sentence


class Notes:
    def __init__(self): self.lines = []
    def note(self, who, text, *, interrupted=False): self.lines.append((who, text))


@pytest.fixture
def rig(monkeypatch):
    made = {}

    def make_client(*, api_key, session_update, **_):
        made["client"] = FakeClient(session_update)
        return made["client"]

    async def key(_settings): return "key"

    monkeypatch.setattr(gc, "InworldRealtimeClient", make_client)
    monkeypatch.setattr(gc, "resolve_inworld_key", key)
    monkeypatch.setattr(gc, "PacedAudioSender", FakeSender)
    return made


def make(provider, *, brain=None, ends=None, greeting=None, transcript=None):
    settings = types.SimpleNamespace(bridge_sample_rate=16000, mock_mode=False, inworld_model=None,
                                     inworld_api_key="k", supabase_url=None, supabase_service_role_key=None)
    return gc.AgentConversation(
        settings=settings, session_id="call-1", serializer=None, send_audio=None, send_control=None,
        on_ended=None, prompt="THE INSTRUCTIONS", greeting=greeting, voice_id="v1",
        transcript=transcript, provider=provider, brain=brain,
        on_end_call=(lambda: ends.append(1)) if ends is not None else None,
    )


# ------------------------------------------------------------ Custom voice: Inworld + Luna


@pytest.mark.asyncio
async def test_luna_ends_the_call_with_the_token_after_the_goodbye_has_been_spoken(rig):
    ends = []
    conv = make("inworld", brain=FakeBrain([["Take care, goodbye!", "[[END_CALL]]"]]), ends=ends)
    await conv.start()
    client = rig["client"]
    client.push("user_transcript", text="Okay that's everything, thanks")
    await settle()
    assert client.spoken == ["Take care, goodbye!"]      # the token is never spoken
    assert ends == []                                      # and the call stays up while the goodbye is playing
    client.push("response_done")                           # the goodbye has been spoken in full
    await settle()
    assert ends == [1]
    await conv.stop()


@pytest.mark.asyncio
async def test_the_token_stuck_to_the_goodbye_is_stripped_and_still_hangs_up(rig):
    ends = []
    conv = make("inworld", brain=FakeBrain([["Talk soon, bye![[END_CALL]]"]]), ends=ends)
    await conv.start()
    client = rig["client"]
    client.push("user_transcript", text="Alright then")
    await settle()
    assert client.spoken == ["Talk soon, bye!"]
    client.push("response_done")
    await settle()
    assert ends == [1]
    await conv.stop()


@pytest.mark.asyncio
async def test_a_reply_without_the_token_never_hangs_up(rig):
    ends = []
    conv = make("inworld", brain=FakeBrain([["Sure, I can do that.", "Anything else you need?"]]), ends=ends)
    await conv.start()
    client = rig["client"]
    client.push("user_transcript", text="Can you book it for Friday")
    await settle()
    client.push("response_done")
    await settle()
    client.push("response_done")
    await settle()
    assert ends == []
    await conv.stop()


@pytest.mark.asyncio
async def test_the_token_is_ignored_while_the_caller_is_still_asking(rig):
    ends = []
    conv = make("inworld", brain=FakeBrain([["Of course, goodbye for now. [[END_CALL]]"]]), ends=ends)
    await conv.start()
    client = rig["client"]
    client.push("user_transcript", text="Wait, can you also call me tomorrow?")
    await settle()
    client.push("response_done")
    await settle()
    assert client.spoken == ["Of course, goodbye for now."]    # still never read aloud
    assert ends == []                                            # but the caller was not done: no hangup
    await conv.stop()


@pytest.mark.asyncio
async def test_asked_to_hang_up_a_goodbye_alone_ends_the_call(rig):
    ends = []
    conv = make("inworld", brain=FakeBrain([["Okay, goodbye!"]]), ends=ends)   # Luna forgot the token
    await conv.start()
    client = rig["client"]
    client.push("user_transcript", text="Please hang up now")
    await settle()
    client.push("response_done")
    await settle()
    assert ends == [1]
    await conv.stop()


@pytest.mark.asyncio
async def test_the_caller_talking_over_the_goodbye_cancels_the_hangup(rig):
    ends = []
    brain = FakeBrain([["Goodbye then. [[END_CALL]]"], ["Sure, go ahead."]])
    conv = make("inworld", brain=brain, ends=ends)
    await conv.start()
    client = rig["client"]
    client.push("user_transcript", text="Okay thanks")
    await settle()
    assert ends == []
    client.push("interrupted")                      # "bye... oh, one more thing"
    client.push("user_transcript", text="Oh, one more thing")
    await settle()
    client.push("response_done")
    client.push("response_done")
    await settle()
    assert ends == []
    assert client.spoken[-1] == "Sure, go ahead."
    await conv.stop()


@pytest.mark.asyncio
async def test_what_emysa_says_reaches_the_transcript_so_the_goodbye_backstop_can_see_it(rig):
    notes = Notes()
    conv = make("inworld", brain=FakeBrain([["Take care, goodbye!"]]), greeting="Hi, Emysa here.", transcript=notes)
    await conv.start()
    await conv.note_call_active("test")  # greeting is held until answer
    client = rig["client"]
    client.push("response_done")                                    # the greeting finished playing
    client.push("user_transcript", text="That's all, bye")
    await settle()
    assert ("ai", "Hi, Emysa here.") in notes.lines and ("ai", "Take care, goodbye!") in notes.lines
    client.push("agent_transcript", text="Take care, goodbye!")     # the provider's own copy is not added twice
    await settle()
    assert notes.lines.count(("ai", "Take care, goodbye!")) == 1
    await conv.stop()


def test_luna_is_told_how_to_hang_up_and_to_ignore_the_backend_action():
    assert "[[END_CALL]]" in ob.HANGUP_RULES and "end_call" in ob.HANGUP_RULES
    prompt = make("inworld", brain=FakeBrain([[]]))._brain_prompt([])
    assert prompt.startswith("THE INSTRUCTIONS") and ob.HANGUP_RULES in prompt


def test_the_end_token_survives_the_speech_cleaner_in_every_spelling():
    for raw in ("Bye! [[END_CALL]]", "Bye! [[ end call ]]", "Bye! [[ENDCALL]]", "Bye! [[end_call]]"):
        assert ob.clean_for_speech(raw) == "Bye! [[END_CALL]]"
    assert ob.clean_for_speech("Okay [laughs] sure_thing") == "Okay [laughs] surething"   # other cleaning unchanged


@pytest.mark.asyncio
async def test_the_token_is_found_even_when_the_model_streams_it_in_pieces():
    class Chunk:
        def __init__(self, text):
            self.choices = [types.SimpleNamespace(delta=types.SimpleNamespace(content=text))]

    class Stream:
        def __aiter__(self): return self._gen()

        async def _gen(self):
            for part in ("Take care! [[END", "_CALL]]"):
                yield Chunk(part)

        async def close(self): ...

    async def create(**kw): return Stream()

    client = types.SimpleNamespace(chat=types.SimpleNamespace(completions=types.SimpleNamespace(create=create)))
    brain = ob.LlmBrain(api_key="k", model="m", client=client)
    assert [s async for s in brain.stream_sentences("sys", [])] == ["Take care!", "[[END_CALL]]"]


