"""Conversational behaviour policy for GPT-Live (app/conversation_policy.py)."""

import re

import pytest

from app.call_context import CallContext, build_extra_context
from app.config import load_settings
from app.conversation_policy import (
    AUTOMATIC_ACKNOWLEDGEMENTS,
    CALLER_CASUAL,
    CALLER_FRUSTRATED,
    CALLER_URGENT,
    SECTION_ORDER,
    acknowledgement_opener,
    classify_caller_state,
    find_automatic_acknowledgements,
    audit_reply,
    split_style_instructions,
    validate_live_instructions,
)
from app.live import END_CALL_TOOL, build_live_system_prompt, opening_cue

ENV = {
    "ASSISTANT_BRIDGE_SECRET": "x" * 32,
    "OPENAI_API_KEY": "sk-test-key-value-123456",
    "FISH_API_KEY": "fk_test_key_value_123456",
}


def _settings():
    return load_settings(ENV)


def _ctx(objective="Tell Sam the venue is booked for Friday at six.", instructions="", **kw):
    base = dict(
        call_id="c1", user_id="u1", contact_id="k1", contact_name="Sam", platform="whatsapp",
        session_id="call-1", to_number="+15550001111", objective=objective, instructions=instructions,
        status="in_progress", extra_context="", user_name="Ada",
    )
    base.update(kw)
    ctx = CallContext(**base)
    return ctx


def _prompt(ctx=None):
    ctx = ctx or _ctx()
    return build_live_system_prompt(_settings(), build_extra_context(ctx), ctx)


def _section(prompt, heading, nxt):
    start = prompt.index(heading)
    end = prompt.index(nxt) if nxt else len(prompt)
    return prompt[start:end]


# ---------------------------------------------------------------- structure

def test_sections_appear_in_the_required_order():
    p = _prompt()
    positions = [p.index(h) for h in SECTION_ORDER]
    assert positions == sorted(positions)
    assert all(p.count(h) == 1 for h in SECTION_ORDER)


# ------------------------------------------------ repetitive acknowledgement

def test_prompt_no_longer_trains_reflex_reactions():
    p = _prompt()
    # The old persona said the whole turn is often just a reaction, with stock examples.
    assert "Often the whole turn is just a reaction" not in p
    assert '"Mm, yeah."' not in p
    # The old backchannel policy asked for "mm"/"yeah" while they talk.
    assert 'light, occasional backchannels ("mm", "yeah")' not in p
    assert "Mostly stay quiet while they are telling you something" in p


def test_acknowledgement_sounds_are_not_glue_and_listener_sounds_are_rare():
    # Batch 4: one brief genuine listener sound during a longer story is
    # allowed; reflex acknowledgement as glue between turns is still banned.
    rules = _section(_prompt(), "PRIVATE BEHAVIOR RULES", "CALL OBJECTIVE")
    flat = " ".join(rules.split())
    for phrase in ("I see", "Got it", "Right", "Good", "Great", "Perfect", "That's correct", "Hun"):
        assert f'"{phrase}"' in flat, phrase
    for phrase in ("Hmm", "I see", "Got it", "Right", "Yeah", "Yeahh", "Good", "Great", "Perfect", "That's correct", "Hun", "Mm-hmm"):
        assert phrase in AUTOMATIC_ACKNOWLEDGEMENTS
    assert "Acknowledgement sounds are not glue between turns" in flat
    assert "a single brief listener sound" in flat
    assert "never after every turn" in flat
    assert "Never swap in a different acknowledgement word" in flat
    # The old "allowed in rare moments" wording must be gone.
    assert "are not banned" not in flat and "rare moment" not in flat and "never a reflex" not in flat
    for ok in ("answer", "pause", "disagree", "ask one specific question", "carry on"):
        assert ok in flat, ok
    assert "Do not use filler to cover a pause" in flat
    assert "Do not agree just because they said something" in flat


def test_live_backchannel_policy_allows_rare_listener_sounds_only():
    from app.live import _LIVE_POLICIES

    flat = " ".join(_LIVE_POLICIES.split())
    # Batch 4: one brief genuine listener sound during a longer story is
    # allowed; reflex acknowledgement after every turn is still banned.
    assert "one brief genuine listener sound" in flat
    assert "never after every turn" in flat
    assert "never as glue" in flat
    for w in ('"I see"', '"got it"', '"good"', '"great"', '"perfect"', '"that\'s correct"'):
        assert w in flat, w
    assert "never cycling variants" in flat


def test_live_prompt_never_invites_filler_or_acknowledgement_openers():
    p = " ".join(_prompt().split())
    assert "React first" not in p and '"Mm, yeah."' not in p
    assert "Use small fillers" not in p and "Plain \"Hmm.\"" not in p


def test_audit_flags_any_acknowledgement_opener():
    for reply in ("I see.", "Got it, thanks.", "Right, so Friday.", "Yeahh, sure.", "Yeah.", "Good.", "Great.",
                  "Perfect, that works.", "That's correct.", "Hun, listen.", "Mm-hmm.", "Hmm, not sure."):
        assert acknowledgement_opener(reply), reply
    assert find_automatic_acknowledgements(["Perfect, that works."]) == ["perfect"]
    clean = ["Friday at six, yes.", "How late are we talking?", "I had Friday. Did something move?", "Not sure, I'd have to check."]
    assert find_automatic_acknowledgements(clean) == []
    assert acknowledgement_opener("Friday works") is None
    assert acknowledgement_opener("Rightly so, I think.") is None
    assert acknowledgement_opener("Goodbye then.") is None


# ------------------------------------------------------ instruction leakage

RAW = "Keep it casual, don't rush, keep calm, keep it smart, exchange pleasantries, and tell Sam the venue is booked for Friday at six."


def test_style_instructions_become_controls_and_leave_only_the_task():
    split = split_style_instructions(RAW)
    assert split.remaining == "tell Sam the venue is booked for Friday at six."
    keys = " ".join(split.controls)
    for expected in ("casual", "unhurried", "calm", "sharp", "pleasantries"):
        assert expected in keys, expected


def test_user_style_wording_never_reaches_the_prompt():
    p = _prompt(_ctx(objective=RAW))
    lowered = p.lower()
    for raw in ("keep it casual", "don't rush", "keep calm", "keep it smart", "exchange pleasantries"):
        assert raw not in lowered, raw
    assert "tell sam the venue is booked for friday at six" in lowered
    assert "Delivery controls for this call (private, applied silently, never mentioned):" in p
    assert "Register: casual and relaxed" in p


def test_style_in_the_detail_field_is_converted_too_and_task_text_is_untouched():
    p = _prompt(_ctx(objective="Confirm the headcount.", instructions="Be brief, be polite. Ask about eight guests, on Friday, at six."))
    lowered = p.lower()
    assert "be brief" not in lowered and "be polite" not in lowered
    assert "ask about eight guests, on friday, at six" in lowered
    assert "Length: short spoken turns" in p


def test_task_text_without_style_is_left_exactly_as_written():
    text = "Ask John if he remembers the Arsenal match, then book Friday."
    split = split_style_instructions(text)
    assert split.controls == () and split.remaining == text


def test_narrating_behaviour_is_ruled_out():
    flat = " ".join(_prompt().split())
    assert "Never narrate your own behaviour" in flat
    for narrated in ("I'm keeping it casual", "I'm being concise", "I'm staying calm", "I'm exchanging pleasantries", "I'm following your instructions"):
        assert narrated in flat  # present only as things never to say
    assert "never say it, quote it, paraphrase it or refer to it" in flat.replace("You never say it, quote", "never say it, quote")


# ----------------------------------------------------------- natural openings

def test_opening_style_is_contextual_and_avoids_assistant_openers():
    opening = _section(_prompt(), "OPENING STYLE", "SPOKEN EXAMPLES")
    flat = " ".join(opening.split())
    for banned in ('"Good."', '"Great."', '"Perfect."', '"Hmm."', '"Got it."', '"Right."', '"How can I help you today?"'):
        assert banned in flat, banned
    assert "Never start with" in flat
    assert "Open from the actual purpose of the call" in flat
    for default_opener in ("What's on your mind?", "What's going on?", "How can I help?", "What can I do for you?"):
        assert f'"{default_opener}"' in flat, default_opener
    assert 'generic "how are you"' in flat
    assert "Skip pleasantries when they answer sounding busy, upset, impatient or urgent" in flat
    assert END_CALL_TOOL in flat
    assert "Can you hear me" not in opening
    assert "unless there is real evidence the audio is unclear" in " ".join(_prompt().split())


def test_live_opening_note_is_tied_to_the_call_purpose():
    from app.live import _LIVE_OPENING_AND_ENDING

    flat = " ".join(_LIVE_OPENING_AND_ENDING.split())
    assert "maybe a" not in flat and "let the call find its own pace" not in flat
    assert "Open from the real purpose of the call" in flat
    assert "What's on your mind?" in flat and "How can I help?" in flat


def test_opening_uses_the_real_call_context():
    ctx = _ctx(objective="Check whether Sam can make Friday.", prior_summaries=["Sam prefers morning calls."], memories=["Sam just moved house."])
    p = _prompt(ctx)
    caller = _section(p, "CALLER INFORMATION", "REQUIRED INFORMATION")
    assert "You are speaking as Ada" in caller and "You are calling: Sam." in caller
    assert "Sam prefers morning calls." in caller and "Sam just moved house." in caller
    assert "Check whether Sam can make Friday." in _section(p, "CALL OBJECTIVE", "CALLER INFORMATION")
    # The opening cue is still the neutral "they picked up" cue, no canned greeting.
    assert "How can I help" not in opening_cue()


def test_not_customer_support():
    flat = " ".join(_prompt().split())
    assert "Never say things an assistant says" in flat
    assert "not customer support" in flat
    assert "You are not an assistant, not customer service" in flat


# ------------------------------------------------- disagreement / uncertainty

def test_disagreement_and_uncertainty_are_encouraged():
    flat = " ".join(_prompt().split())
    assert "say so plainly and kindly" in flat
    assert "say you are not sure" in flat
    assert "Never cover a gap with a confident guess" in flat
    examples = _section(_prompt(), "SPOKEN EXAMPLES", None)
    assert "Disagreeing, naturally" in examples and "Uncertain, said plainly" in examples
    assert "They are not lines to reuse" in " ".join(examples.split())


# ------------------------------------------------------------ caller states

def test_urgent_caller_guidance_skips_pleasantries():
    flat = " ".join(_prompt().split())
    assert "Busy, impatient or urgent: skip pleasantries and any warm-up" in flat
    assert "Say what matters in your first turn" in flat
    assert "Urgent caller, no warm-up" in _section(_prompt(), "SPOKEN EXAMPLES", None)
    assert classify_caller_state("I've got two minutes, make it quick") == CALLER_URGENT


def test_frustrated_caller_guidance_is_slower_and_specific():
    flat = " ".join(_prompt().split())
    assert "Frustrated or upset: no jokes and no pleasantries. Slow down" in flat
    assert "do not tell them to calm down" in flat
    assert "Do not take the blame or pass it" in flat
    assert "Frustrated caller, slower and specific" in _section(_prompt(), "SPOKEN EXAMPLES", None)
    assert classify_caller_state("This is the third time, it's ridiculous") == CALLER_FRUSTRATED


def test_casual_caller_guidance_loosens_up_without_reflexes():
    flat = " ".join(_prompt().split())
    assert "Relaxed or chatty: loosen up" in flat
    assert "acknowledgement rule above still applies" in flat
    assert "Casual caller, looser" in _section(_prompt(), "SPOKEN EXAMPLES", None)
    assert classify_caller_state("haha no worries, what's up") == CALLER_CASUAL
    assert classify_caller_state("The venue is on Main Street") is None


def test_caller_state_does_not_leak_as_an_announcement():
    flat = " ".join(_prompt().split())
    assert "never announce what you notice" in flat


# ------------------------------------------------- engine/voice/prompt safety

def test_operator_supplied_prompt_owns_the_persona_but_never_switches_the_policy_off():
    s = load_settings({**ENV, "ASSISTANT_SYSTEM_PROMPT": "You are Ada. Be terse."})
    p = build_live_system_prompt(s, "Speaking as Ada.")
    assert "You are Ada. Be terse." in _section(p, "CHARACTER / PERSONALITY", "PRIVATE BEHAVIOR RULES")
    assert all(h in p for h in SECTION_ORDER)
    assert "Acknowledgement sounds are not glue between turns" in p
    assert "Speaking as Ada." in p
    assert validate_live_instructions(p) == []


def test_missing_call_row_falls_back_to_the_context_string():
    p = build_live_system_prompt(_settings(), "Speaking as Ada. Calling Sam.", None)
    assert "Speaking as Ada. Calling Sam." in _section(p, "CALL OBJECTIVE", "CALLER INFORMATION")
    assert all(h in p for h in SECTION_ORDER)


def test_text_only_and_fish_markup_never_enter_the_live_prompt():
    p = _prompt()
    for forbidden in ("[[END_CALL]]", "[[MOOD", "[laughing]", "[whispering]", "Fish"):
        assert forbidden not in p, forbidden
