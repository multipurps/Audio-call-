"""One Emysa brain: every channel and every provider gets its response decisions from Luna through
app/brain.py. Only the model provider is faked (one FakeLuna shared by every path), so these tests
prove WHO decides, not how the voices sound.
"""

from __future__ import annotations

import asyncio
import json

import pytest

from app import brain_core
from app.brain import Brain, CallMind, ChatTurn, compose_chat_instructions
from app.live_brain import VOICE_ONLY_INSTRUCTIONS, make_backend_worker, parse_transcript_request


class FakeLuna:
    """The single model. Every decision any channel or provider makes is recorded here."""

    model = "gpt-6-luna"

    def __init__(self, text="Sure, hang on.", json_reply=None):
        self.text = text
        self.json_reply = json_reply or {"action": "reply", "reply": "Hello there.", "mood": None}
        self.calls: list[tuple[str, str, str]] = []  # (path, system prompt, last user text)

    async def stream_sentences(self, system, history):
        self.calls.append(("stream", system, history[-1]["content"] if history else ""))
        yield self.text

    async def complete(self, system, history, **kw):
        self.calls.append(("complete", system, str(history[-1]["content"]) if history else ""))
        return json.dumps(self.json_reply) if kw.get("json_mode") else self.text


# ---- chat ---------------------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_chat_decision_is_made_by_the_brain_with_the_shared_identity_and_mood():
    luna = FakeLuna()
    brain = Brain(luna)
    turn = ChatTurn(history=[{"role": "user", "content": "I'm so stressed and scared today"}],
                    memory_block="MEMORY: likes tea", contacts_list="- Sam", global_block="House rule X")
    decision = await brain.decide_chat(turn)
    (path, system, _), = luna.calls
    assert path == "complete"
    assert system.startswith(brain_core.companion_identity())
    assert brain_core.banned_phrases() in system
    assert "MEMORY: likes tea" in system and "- Sam" in system and "House rule X" in system
    assert "<emotion_state>" in system  # the mood engine ran before Luna decided
    assert decision.intent["reply"] == "Hello there."
    assert decision.emotion_state["userAffect"] == "distressed"  # advanced by the brain, returned to be stored


@pytest.mark.asyncio
async def test_chat_hangup_and_mood_tags_are_decided_by_the_brain_not_the_channel():
    luna = FakeLuna(json_reply={"action": "reply", "reply": "Bye now! [[MOOD:warm:0.7]] [[END_CALL]]"})
    decision = await Brain(luna).decide_chat(
        ChatTurn(history=[{"role": "user", "content": "ok goodbye"}], mode="chat_voice"))
    assert decision.intent["endCall"] is True
    assert "[[" not in decision.intent["reply"]
    assert decision.emotion_state["primaryEmotion"] == "warm"
    # not while the person is still asking something
    keep = await Brain(FakeLuna(json_reply={"action": "reply", "reply": "See you [[END_CALL]]"})).decide_chat(
        ChatTurn(history=[{"role": "user", "content": "wait, one more thing?"}], mode="chat_voice"))
    assert keep.intent["endCall"] is False


def test_chat_and_voice_chat_are_task_modes_of_one_personality():
    t_chat = compose_chat_instructions(ChatTurn(history=[], mode="chat"), "<e/>")
    t_voice = compose_chat_instructions(ChatTurn(history=[], mode="chat_voice"), "<e/>")
    for t in (t_chat, t_voice):
        assert t.startswith(brain_core.companion_identity())
    assert "live voice call" in t_voice and "live voice call" not in t_chat


# ---- every provider decides through the same brain ---------------------------------------------

@pytest.mark.asyncio
async def test_gpt_live_replies_come_from_luna_through_the_brain():
    luna = FakeLuna(text="Yeah, Thursday works for me.")
    mind = CallMind(luna, "CALL INSTRUCTIONS: ask Sam about Thursday")
    worker = make_backend_worker(mind, opening_text="open the call")
    text, end = await worker.decide("Voice conversation so far:\nUSER: Hello?\n\nAct on it.")
    assert text == "Yeah, Thursday works for me." and end is False
    (path, system, last), = luna.calls
    assert path == "stream" and last == "Hello?"
    assert system.startswith("CALL INSTRUCTIONS") and "<emotion_state>" in system  # same mood engine as chat
    assert mind.decisions == 1


@pytest.mark.asyncio
async def test_gpt_live_opening_and_goodbye_are_decided_by_luna():
    luna = FakeLuna(text="Hey Sam, quick one about Thursday.")
    ended = []
    worker = make_backend_worker(CallMind(luna, "INS"), opening_text="The person just picked up.", on_end_call=lambda: ended.append(1))
    text, _ = await worker.decide("")  # nothing has been said yet: the opening is Luna's too
    assert text.startswith("Hey Sam") and luna.calls[0][2] == "The person just picked up."
    luna.text = "Take care! [[END_CALL]]"
    text, end = await worker.decide("Voice conversation since the previous delegation:\nASSISTANT: Hey Sam\nUSER: ok bye then\n\nAct.")
    assert end is True and "[[" not in text


@pytest.mark.asyncio
async def test_gpt_live_voice_model_is_given_no_persona_and_no_decision_rights():
    for banned in ("You are Emysa", "Private brief", "OPENING STYLE", "end_call"):
        assert banned not in VOICE_ONLY_INSTRUCTIONS
    assert "say exactly those words" in VOICE_ONLY_INSTRUCTIONS
    assert "do not decide" in VOICE_ONLY_INSTRUCTIONS


@pytest.mark.asyncio
async def test_inworld_and_gpt_live_and_chat_share_one_model_one_identity():
    """One FakeLuna instance serves all three; every prompt it sees carries the same identity rules."""
    luna = FakeLuna()
    brain = Brain(luna)
    await brain.decide_chat(ChatTurn(history=[{"role": "user", "content": "hi"}]))
    inworld_mind = CallMind(luna, "CALL INSTRUCTIONS")
    _ = [s async for s in inworld_mind.stream_sentences([], [{"role": "user", "content": "hello"}], "hello")]
    live = make_backend_worker(CallMind(luna, "CALL INSTRUCTIONS"), opening_text="open")
    await live.decide("USER: hello there\n")
    assert [c[0] for c in luna.calls] == ["complete", "stream", "stream"]
    chat_prompt, inworld_prompt, live_prompt = (c[1] for c in luna.calls)
    assert brain_core.banned_phrases() in chat_prompt  # chat carries the identity rules itself
    # calls carry them through the call instructions (persona.py / conversation_policy.py), identical for both providers
    assert inworld_prompt.split("\n\n")[0] == live_prompt.split("\n\n")[0] == "CALL INSTRUCTIONS"
    assert inworld_prompt.count("Ending the call") == live_prompt.count("Ending the call") == 1


def test_call_instructions_come_from_the_shared_identity_rules():
    from app.persona import DEFAULT_SYSTEM_PROMPT
    assert brain_core.banned_phrases() in DEFAULT_SYSTEM_PROMPT
    assert brain_core.stock_acknowledgements() in DEFAULT_SYSTEM_PROMPT


def test_notes_reach_the_mind_not_the_voice_model():
    from app.live import send_private_note

    class Llm:  # a live service: the note must never be sent to it
        _emysa_mind = CallMind(FakeLuna(), "INS")

        async def send_client_event(self, *_a, **_k):
            raise AssertionError("the voice model must not receive operator notes")

    assert asyncio.run(send_private_note(Llm, "[Private note] mention the invoice")) is True
    assert "mention the invoice" in Llm._emysa_mind.compose()


def test_parse_transcript_request_merges_speakers():
    msgs = parse_transcript_request("Voice conversation so far:\nUSER: hi\nUSER: there\nASSISTANT: hello\n\nAct.")
    assert msgs == [{"role": "user", "content": "hi there"}, {"role": "assistant", "content": "hello"}]


# ---- the real Pipecat Live service, with only OpenAI faked --------------------------------------

@pytest.mark.asyncio
async def test_gpt_live_is_independent_by_default_and_delegates_to_our_mind_only_when_opted_in(monkeypatch):
    from app.config import load_settings
    from app.live import build_live_service
    import app.own_brain as ob

    monkeypatch.setattr(ob.LlmBrain, "from_settings", classmethod(lambda cls, s: FakeLuna()))
    env = {"ASSISTANT_BRIDGE_SECRET": "x" * 32, "OPENAI_API_KEY": "sk-test-key-value-123456"}
    from app.live import build_live_system_prompt
    settings = load_settings({**env, "ASSISTANT_LIVE_BRAIN": "luna"})
    prompt = build_live_system_prompt(settings)
    llm = build_live_service(settings, system_instruction=prompt, on_end_call=lambda: None)
    assert llm._emysa_mind is not None, "opt-in central-brain mode"
    assert llm._emysa_instructions == VOICE_ONLY_INSTRUCTIONS
    assert type(llm._delegation).__name__ == "ClientDelegation"

    rollback = load_settings(env)  # the default: GPT-Live answers by itself, no added delay
    llm2 = build_live_service(rollback, system_instruction=prompt, on_end_call=lambda: None)
    assert llm2._emysa_mind is None
    assert type(llm2._delegation).__name__ == "ResponsesDelegation"


# ---- the HTTP door the web app and the phone relay use ------------------------------------------

SECRET = "s" * 32


def _client(monkeypatch, luna):
    from fastapi.testclient import TestClient

    import app.main as main
    from app.config import Settings

    monkeypatch.setattr(main, "_brain_singleton", {"brain": Brain(luna)})
    return TestClient(main.create_app(Settings(bridge_secret=SECRET)))


def test_brain_endpoint_requires_the_bridge_secret(monkeypatch):
    c = _client(monkeypatch, FakeLuna())
    body = {"history": [{"role": "user", "content": "hi"}]}
    assert c.post("/brain/turn", json=body).status_code == 401
    assert c.post("/brain/turn", json=body, headers={"Authorization": "Bearer nope"}).status_code == 401


def test_brain_endpoint_chat_call_and_photo_all_decide_through_the_same_luna(monkeypatch):
    luna = FakeLuna(text="Sure, give me a sec.", json_reply={"action": "reply", "reply": "Hi, Sam."})
    c = _client(monkeypatch, luna)
    h = {"Authorization": f"Bearer {SECRET}"}
    chat = c.post("/brain/turn", headers=h, json={"history": [{"role": "user", "content": "hello"}], "emotionState": None}).json()
    assert chat["intent"]["reply"] == "Hi, Sam." and chat["emotionState"]["turnCount"] == 1
    call = c.post("/brain/turn", headers=h, json={"mode": "call", "instructions": "CALL TASK", "history": [{"role": "user", "content": "Who is this?"}]}).json()
    assert call["reply"] == "Sure, give me a sec." and call["emotionState"]["turnCount"] == 1
    photo = c.post("/brain/turn", headers=h, json={"mode": "photo", "imageUrl": "data:image/png;base64,AA==", "caption": "look"}).json()
    assert photo["reply"] == "Sure, give me a sec."
    assert [x[0] for x in luna.calls] == ["complete", "complete", "complete"]
    assert luna.calls[1][1].startswith("CALL TASK")
    assert all(brain_core.assistant_identity() in x[1] or brain_core.companion_identity() in x[1] or x[1].startswith("CALL TASK") for x in luna.calls)


def test_brain_endpoint_reports_a_failing_model_as_502_not_a_made_up_reply(monkeypatch):
    class Broken(FakeLuna):
        async def complete(self, *a, **k):
            raise RuntimeError("model down")

    c = _client(monkeypatch, Broken())
    r = c.post("/brain/turn", headers={"Authorization": f"Bearer {SECRET}"}, json={"history": [{"role": "user", "content": "hi"}]})
    assert r.status_code == 502
