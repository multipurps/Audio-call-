"""Relationship memory and the continuation signal (sql/049_relationship_memory.sql).

A NEW command about someone the owner has already spoken to is a continuation, not a first
call. Only a COMPLETED conversation counts; a failed or unanswered attempt does not.
"""

import app.call_context as cc
from app.call_context import CallContext, build_extra_context, determine_continuation, relationship_lines
from app.call_state import AttemptContext, derive_attempts, in_chain  # noqa: F401  (retry-chain neutrality)
from app.conversation_policy import FAMILIARITY_TEXT, H_FAMILIAR, build_structured_live_prompt

USER = "11111111-1111-1111-1111-111111111111"
OTHER = "22222222-2222-2222-2222-222222222222"
OWNER_CHAT = "PRIVATE-OWNER-CHAT: tell her I am broke and I hate her cooking"


class FakeRest:
    def __init__(self, rows_by_table=None, fail_tables=()):
        self.rows_by_table = rows_by_table or {}
        self.fail_tables = set(fail_tables)
        self.calls = []

    async def select(self, table, *, select, filters, limit=None, order=None):
        self.calls.append((table, dict(filters)))
        if table in self.fail_tables:
            raise RuntimeError("relation does not exist")
        return list(self.rows_by_table.get(table, []))


def rel_row(**over):
    row = {
        "user_id": USER, "person_key": "c:c-bowale", "completed_calls": 2,
        "last_call_at": "2026-12-10T10:00:00Z",
        "summary": "We talked about the Lagos trip and his new job | I asked after his mother",
        "open_threads": ["He will send the venue address"], "tone": "casual", "language": "en",
    }
    row.update(over)
    return row


def make_context(**over):
    base = dict(
        call_id="call-1", user_id=USER, contact_id="c-bowale", contact_name="Bowale", platform="whatsapp",
        session_id="s", to_number="+2348012345678", objective="Ask whether Friday still works for dinner",
        instructions="", status="queued", extra_context="", user_name="Ayo", language="en",
    )
    base.update(over)
    return CallContext(**base)


def prompt_for(context):
    context.extra_context = build_extra_context(context)
    return build_structured_live_prompt(
        persona="Persona", personality="Warm and direct.", policies="", end_call_tool="end_call", call_context=context,
    )


class TestFirstCall:
    async def test_no_memory_and_no_history_is_not_a_continuation(self):
        rest = FakeRest({"relationship_memory": []})
        rel = await cc._fetch_relationship_memory(rest, user_id=USER, contact_id="c-bowale", to_number="+2348012345678", session_id="s")
        assert rel is None
        assert determine_continuation(rel, []) is False

    def test_first_call_prompt_has_no_familiarity_and_no_relationship_lines(self):
        ctx = make_context()
        assert relationship_lines(ctx) == []
        p = prompt_for(ctx)
        assert H_FAMILIAR not in p
        assert "You already know this person" not in p


class TestContinuation:
    async def test_a_completed_earlier_call_makes_it_a_continuation_with_memory(self):
        rest = FakeRest({"relationship_memory": [rel_row()]})
        rel = await cc._fetch_relationship_memory(rest, user_id=USER, contact_id="c-bowale", to_number="+2348012345678", session_id="s")
        assert rel["completed_calls"] == 2
        assert rel["tone"] == "casual"
        assert determine_continuation(rel, []) is True
        (table, filters), = rest.calls
        assert table == "relationship_memory"
        assert filters["user_id"] == f"eq.{USER}"
        assert "c:c-bowale" in filters["person_key"] and "n:2348012345678" in filters["person_key"]

    def test_second_call_prompt_carries_familiarity_and_memory_and_no_stranger_phrases(self):
        rel = {"completed_calls": 2, "last_call_at": "2026-12-10T10:00:00Z", "summary": "Lagos trip and his new job",
               "open_threads": ["He will send the venue address"], "tone": "casual", "language": "en"}
        ctx = make_context(relationship=rel, is_continuation=True)
        p = prompt_for(ctx)
        assert H_FAMILIAR in p
        assert FAMILIARITY_TEXT.splitlines()[0] in p
        assert "Lagos trip and his new job" in p
        assert "He will send the venue address" in p
        assert "Ask whether Friday still works for dinner" in p  # the NEW command stays the objective
        # The familiarity section forbids stranger behaviour; it must never instruct it.
        fam = p.split(H_FAMILIAR, 1)[1]
        bullet = next(line for line in fam.splitlines() if "nice to meet you" in line)
        assert bullet.startswith("- Do not introduce yourself")  # named only as something NOT to do
        assert "last time we spoke" in fam and "unless it is natural and true" in fam.replace("\n", " ")

    def test_memory_is_recorded_as_a_short_summary_not_a_script(self):
        ctx = make_context(relationship={"completed_calls": 1, "summary": "x", "open_threads": []}, is_continuation=True)
        text = "\n".join(relationship_lines(ctx))
        assert "never recite it" in text
        assert "1 time" in text and "1 times" not in text


class TestEarlierAttemptsThatDidNotConnect:
    def test_zero_completed_calls_is_not_a_continuation(self):
        assert determine_continuation({"completed_calls": 0}, []) is False

    async def test_failed_or_unanswered_calls_never_produce_a_prior_summary(self):
        # The history read only accepts calls that are completed AND have a transcript summary.
        rest = FakeRest({"calls": []})
        out = await cc._fetch_prior_summaries(rest, user_id=USER, contact_id="c-bowale", session_id="s")
        (_, filters), = rest.calls
        assert filters["status"] == "eq.completed" and filters["summary_status"] == "eq.completed"
        assert out == []
        assert determine_continuation(None, out) is False

    async def test_history_fallback_counts_only_completed_conversations_when_the_table_is_missing(self):
        rest = FakeRest(fail_tables={"relationship_memory"})
        rel = await cc._fetch_relationship_memory(rest, user_id=USER, contact_id="c-bowale", to_number="+2348012345678", session_id="s")
        assert rel is None  # missing migration: no crash, no memory
        assert determine_continuation(rel, ["I spoke with Bowale about dinner."]) is True
        assert determine_continuation(rel, []) is False


class TestRetryChainStaysNeutral:
    def test_a_retry_chain_with_no_completed_call_is_still_a_first_call_and_never_explains_failure(self):
        attempt = AttemptContext(attempt_number=2, retry_of="root")
        ctx = make_context(attempt=attempt, is_continuation=determine_continuation(None, []))
        p = prompt_for(ctx)
        assert H_FAMILIAR not in p
        low = p.lower()
        for phrase in ("link it in profile", "not connected", "never rang", "try again", "retry"):
            assert phrase not in low

    def test_a_retry_to_a_known_person_keeps_the_familiar_manner_without_mentioning_the_missed_call(self):
        ctx = make_context(relationship={"completed_calls": 1, "summary": "", "open_threads": []}, is_continuation=True,
                           attempt=AttemptContext(attempt_number=2, retry_of="root"))
        p = prompt_for(ctx)
        assert H_FAMILIAR in p
        assert "Do not mention an earlier attempt, a missed call" in p


class TestWhatNeverReachesTheRecipient:
    async def test_diagnostics_retry_words_and_secrets_are_dropped_from_the_memory(self):
        row = rel_row(
            summary="WhatsApp is not connected — link it in Profile first. | We talked about the move | your code is 482913 | try again",
            open_threads=["relay returned 404", "He will call back Monday", "pin 4821", "try again"],
        )
        rest = FakeRest({"relationship_memory": [row]})
        rel = await cc._fetch_relationship_memory(rest, user_id=USER, contact_id="c-bowale", to_number="", session_id="s")
        assert rel["summary"] == "We talked about the move"
        assert rel["open_threads"] == ["He will call back Monday"]

    async def test_another_owners_row_is_never_used(self):
        rest = FakeRest({"relationship_memory": [rel_row(user_id=OTHER, summary="Someone else's private history")]})
        rel = await cc._fetch_relationship_memory(rest, user_id=USER, contact_id="c-bowale", to_number="", session_id="s")
        assert rel is None

    def test_the_owner_chat_text_is_not_in_the_context_unless_it_is_the_objective(self):
        rel = {"completed_calls": 3, "summary": "We caught up", "open_threads": [], "tone": "casual", "language": "en"}
        ctx = make_context(relationship=rel, is_continuation=True)
        p = prompt_for(ctx)
        assert OWNER_CHAT not in p
        assert "hate her cooking" not in p

    async def test_nothing_is_read_without_an_owner(self):
        rest = FakeRest({"relationship_memory": [rel_row()]})
        assert await cc._fetch_relationship_memory(rest, user_id="", contact_id="c-bowale", to_number="+2348012345678", session_id="s") is None
        assert rest.calls == []
