"""The one Emysa brain.

Every conversational decision Emysa makes is made here, by Luna: what to say, what to do, how she
feels. Chat, the avatar, phone / WhatsApp / Telegram / Signal calls and in-app calls all send their
input and context to this module. The voice providers are not brains:

  * GPT-Live hears, transcribes and speaks. By default it answers by itself with these same instructions
    (no extra hop, no added delay). With ASSISTANT_LIVE_BRAIN=luna it hands every reply to Luna (the
    delegation backend in live_brain.py) and voices what Luna returns.
  * Inworld hears, takes turns and speaks in a cloned voice. Luna writes each reply and Inworld says
    it verbatim (agent_conversation.py).
  * Chat posts to /brain/turn (main.py) and gets the decision back.

Channels differ only by task mode (the TASK_MODES below and the call-prompt builders in
conversation_policy.py): what the conversation is for, never who Emysa is. Identity, the style rules
and the mood engine are shared: brain_core.py (generated from brain/emysa-brain.json) and emotion.py.
"""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from typing import Any

from app import brain_core
from app.emotion import (
    apply_inline_mood,
    appraise_turn,
    emotion_state_from_json,
    emotion_state_to_json,
    format_emotion_state_block,
    parse_mood_tag,
    should_end_call,
)
from app.own_brain import HANGUP_RULES, LlmBrain

#: What each channel's conversation is for. The text for a call comes from conversation_policy.py;
#: chat and the in-app voice chat come from _chat_task_text below. None of these says who Emysa is.
TASK_MODES = ("chat", "chat_voice", "photo", "call", "app_call")

CHAT_MAX_TOKENS = 280
CHAT_TEMPERATURE = 0.35


@dataclass
class ChatTurn:
    """One conversation turn sent by a channel: the input plus the context the channel loaded."""

    history: list[dict[str, str]]  # oldest first, ends with the user's message
    language: str = "English"
    contacts_list: str = ""
    memory_block: str = ""
    global_block: str = ""
    emotion_state: dict | None = None  # the stored blob, passed through untouched
    mode: str = "chat"  # chat | chat_voice | photo
    image_url: str = ""  # photo mode: a data: URL of the picture the user shared


@dataclass
class ChatDecision:
    intent: dict[str, Any]
    emotion_state: dict[str, Any]
    model: str = ""
    ms: int = 0
    raw: str = field(default="", repr=False)


def global_section(block: str) -> str:
    text = (block or "").strip()
    return (
        "House guidance from the Emysa team (applies to every call; the instructions for this call "
        f"still take priority):\n{text}" if text else ""
    )


def _chat_task_text(mode: str) -> str:
    voice = mode == "chat_voice"
    stock = brain_core.stock_acknowledgements()
    banned = brain_core.banned_phrases()
    lines = [
        "HUMAN PERSONALITY & CONVERSATION STYLE:",
        "- Speak like a perceptive, caring human friend — never a scripted corporate bot. Use natural contractions and rhythm.",
        "- Adapt to the user's emotional state: be gentle and unhurried if they are stressed or sad, playful when they are joking, and crisp when they are in a hurry.",
        f"- Never sound like a scripted assistant. Banned phrases: {banned}.",
        "- VOCAL EXPRESSION: when your reply is spoken aloud you may include occasional, contextual vocalisation markers — "
        f"{brain_core.vocal_marker_list()}. They become real sounds in your voice. A genuinely funny joke may earn [chuckling] "
        "before you answer; an awkward moment may fit [giggling]; a thinking pause may fit [sighing]. Serious, sad or business "
        "moments stay serious — never force laughter. Keep these occasional (several minutes apart at most), varied, and never "
        "use one instead of actually answering.",
    ]
    if voice:
        lines.append(
            '- Never start a reply with "Hey", "Hi" or "Hello" except the very first greeting of the call; vary how you open and '
            "just answer. Speak calmly, never rushed. Talk like a real person on the phone, not an assistant: you do not have to "
            "acknowledge what they said: answer the actual point, or ask one specific question you want the answer to, and let a "
            "pause be a pause. Keep most turns to about 5 to 15 words, use contractions, never repeat their words back, never agree "
            f"just to be friendly, and never use stock acknowledgements ({stock}) or say you are checking something. Never say "
            f'{banned}. You are currently speaking out loud on a live voice call with the user. Keep "reply" concise (1-2 spoken '
            "sentences), natural for TTS, with no markdown or bullet lists. If the user says goodbye or asks to end/hang up the "
            'call, include [[END_CALL]] at the very end of "reply".'
        )
    lines += [
        "",
        "About the app, for when the user asks (answer naturally and conversationally in \"reply\" — don't deflect these to a "
        "phone-number prompt): this app lets you tell Emysa (you) who to call and what to say, then Emysa places a real phone, "
        "WhatsApp, or Telegram call and carries the conversation. You can call any phone number or a saved contact, ask for the "
        'same person again with something like "call him again", and Emysa remembers context from past conversations and calls.',
        "",
        "Reply with ONLY a JSON object, no other text, matching this shape:",
        '{"action":"call"|"retry"|"reply","phoneNumber":string|null,"contactName":string|null,"objective":string|null,'
        '"channel":"phone"|"whatsapp"|"telegram"|null,"reply":string|null,"mood":string|null}',
        '- action "call": the user wants you to call someone new. If they gave you an actual phone number in their message, put '
        'the digits (with country code if given, e.g. "+15551234567") in phoneNumber. Otherwise, if they named someone from the '
        "saved contacts list, put your best guess at that name in contactName. objective is a short phrase describing what to say "
        "or ask on the call — if they also gave any tone or manner direction (stay calm, keep it light, let it flow naturally, be "
        "quick about it, etc.), include that in objective too, don't drop it. If they explicitly named which line to call on in "
        'this message (e.g. "on WhatsApp", "call him on Telegram", "use my phone line"), put that in channel - '
        "phone/whatsapp/telegram. If they did not name a line in THIS message, leave channel null; do not guess or reuse a line "
        "from earlier in the conversation, since the app's own line selector already carries that forward and takes over whenever "
        "this is null.",
        f"- {brain_core.OBJECTIVE_BOUNDARY_RULES}",
        '- action "retry": the user wants you to call the same person again (e.g. "call him again", "try it again", "call her '
        'back"). Leave channel null unless they name a line in THIS message; the app keeps using the line this conversation '
        "already used.",
        '- For both "call" and "retry", also put in reply ONE short, natural sentence in your own voice saying what you are about '
        "to do (for example agreeing to ask him something). Use the future tense and never say the call is placed, ringing or "
        "connected: it is placed right after the user has read your reply.",
        '- action "reply": anything else — general conversation, emotional support, questions about you or the app, small talk, '
        "or a call request with no number/contact given yet. Answer naturally, warmly, and helpfully in \"reply\". Only ask for a "
        "phone number or contact name if they've actually expressed intent to make a call but haven't said who.",
        "Every single response, with no exceptions, must be that one JSON object and nothing else - never plain conversational "
        'text, never text before or after the JSON, even for casual chat or small talk. Put the conversational reply itself inside '
        'the "reply" field.',
    ]
    return "\n".join(lines)


def compose_chat_instructions(turn: ChatTurn, emotion_block: str) -> str:
    """The full instructions for a chat turn: identity, then context, then the task mode."""
    gs = global_section(turn.global_block)
    parts = [
        brain_core.companion_identity(),
        f"LANGUAGE: always reply in {turn.language}, the language chosen in Settings. If the user's text looks like another "
        f"language it is most likely a speech-to-text mistake: do not switch languages, answer in {turn.language} or ask them to "
        "repeat. Only change language if they explicitly ask you to.",
        "The user can chat with you naturally about anything, or tell you who to call and what to say so you can place the call for them.",
        "Known contacts:",
        turn.contacts_list or "(no contacts saved yet)",
        f"\n{turn.memory_block}" if turn.memory_block else "",
        f"\n{emotion_block}",
        f"\n{gs}" if gs else "",
        "",
        _chat_task_text(turn.mode),
    ]
    return "\n".join(p for p in parts if p)


def parse_intent(raw: str) -> dict[str, Any]:
    """The model's JSON decision; plain text is wrapped as a reply rather than thrown away."""
    text = (raw or "").strip()
    try:
        obj = json.loads(text)
        if isinstance(obj, dict):
            return obj
    except ValueError:
        pass
    m = re.search(r"\{[\s\S]*\}", text)
    if m:
        try:
            obj = json.loads(m.group(0))
            if isinstance(obj, dict):
                return obj
        except ValueError:
            pass
    return {"action": "reply", "reply": text}


class Brain:
    """Luna, plus the shared mood engine. One instance per process; per-conversation state is passed in."""

    def __init__(self, llm: LlmBrain) -> None:
        self.llm = llm

    # -- mood: the only place it is advanced ---------------------------------------------------
    def appraise(self, stored: dict | None, user_text: str, *, was_interrupted: bool = False):
        return appraise_turn(emotion_state_from_json(stored), user_text, was_interrupted=was_interrupted)

    # -- chat decisions --------------------------------------------------------------------------
    async def decide_chat(self, turn: ChatTurn) -> ChatDecision:
        started = time.monotonic()
        last_user = next((m["content"] for m in reversed(turn.history) if m.get("role") == "user"), "")
        state = self.appraise(turn.emotion_state, last_user)
        system = compose_chat_instructions(turn, format_emotion_state_block(state))
        raw = await self.llm.complete(
            system, turn.history, json_mode=True, max_tokens=CHAT_MAX_TOKENS, temperature=CHAT_TEMPERATURE,
        )
        intent = parse_intent(raw)
        reply = intent.get("reply") if isinstance(intent.get("reply"), str) else ""
        # The hang-up decision and mood tags in the reply are decided here, not by the channel.
        end_call, clean = should_end_call(reply or "Sorry, could you say that again?", last_user)
        intent["reply"], intent["endCall"] = clean, end_call
        mood = intent.get("mood")
        tag_mood, tag_intensity = parse_mood_tag(reply)
        if isinstance(mood, str) and mood.strip():
            state = apply_inline_mood(state, mood.strip())
        elif tag_mood:
            state = apply_inline_mood(state, tag_mood, tag_intensity)
        return ChatDecision(
            intent=intent, emotion_state=emotion_state_to_json(state), model=self.llm.model,
            ms=int((time.monotonic() - started) * 1000), raw=raw,
        )

    async def decide_photo(self, image_url: str, caption: str = "") -> str:
        """What Emysa says about a photo the user shared (same identity, same model)."""
        system = (
            brain_core.assistant_identity() + " You are a warm, observant, natural voice companion. The user just shared a photo "
            "with you. Respond to what's actually in it naturally and conversationally, in 1-3 sentences, as if speaking out "
            "loud to a close friend."
        )
        content = [
            {"type": "text", "text": caption.strip() or "Here's a photo."},
            {"type": "image_url", "image_url": {"url": image_url}},
        ]
        raw = await self.llm.complete(system, [{"role": "user", "content": content}], max_tokens=160, temperature=0.5)
        from app.emotion import extract_and_strip_control_tags

        return extract_and_strip_control_tags(raw)[0]


class CallMind:
    """Luna's side of one live call, whichever provider carries the audio.

    GPT-Live and Inworld both end up here: the caller's words go in, the words Emysa says next come
    out. The instructions are the call's task mode (built by conversation_policy.py); the identity,
    the mood and the decision are the same ones chat gets. The provider never writes a reply.
    """

    def __init__(self, llm: Any, instructions: str, *, stored_emotion: dict | None = None) -> None:
        self.llm = llm
        self.instructions = instructions
        self.state = emotion_state_from_json(stored_emotion)
        self._observed = False
        self.decisions = 0  # how many replies this mind has decided (tests and logs)
        self._cues: list[str] = []  # operator notes and wrap-up cues, read on the next reply

    def add_cue(self, text: str) -> None:
        if (text or "").strip():
            self._cues.append(text.strip())

    def observe(self, user_text: str, *, was_interrupted: bool = False) -> None:
        """The caller said something: the mood engine advances (the only place it does)."""
        if (user_text or "").strip():
            self.state = appraise_turn(self.state, user_text, was_interrupted=was_interrupted)
            self._observed = True

    def compose(self, cues: list[str] | None = None) -> str:
        parts = [self.instructions, HANGUP_RULES, *self._cues, *(cues or [])]
        if self._observed:
            parts.append(format_emotion_state_block(self.state))
        return "\n\n".join(parts)

    async def stream_sentences(self, cues: list[str], history: list[dict[str, str]], user_text: str = ""):
        self.observe(user_text)
        self.decisions += 1
        pending, self._cues = self._cues, []
        async for sentence in self.llm.stream_sentences(self.compose([*pending, *(cues or [])]), history):
            yield sentence

    async def reply_text(self, history: list[dict[str, str]], user_text: str = "", *, max_tokens: int = 170) -> str:
        """One whole reply (for callers that need the text at once, e.g. the Node phone relay)."""
        self.observe(user_text)
        self.decisions += 1
        pending, self._cues = self._cues, []
        return await self.llm.complete(self.compose(pending), history, max_tokens=max_tokens, temperature=0.75)

    def emotion_json(self) -> dict:
        return emotion_state_to_json(self.state)


async def decide_call_reply(llm: Any, instructions: str, history: list[dict[str, str]], stored_emotion: dict | None) -> dict[str, Any]:
    """A phone call served by the Node relay: same Luna, same mood engine, same hang-up decision."""
    mind = CallMind(llm, instructions, stored_emotion=stored_emotion)
    last_user = next((m["content"] for m in reversed(history) if m.get("role") == "user"), "")
    raw = await mind.reply_text(history, last_user)
    end_call, clean = should_end_call(raw or "Sorry, could you say that one more time?", last_user)
    return {"reply": clean, "endCall": end_call, "emotionState": mind.emotion_json()}
