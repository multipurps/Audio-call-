-- Relationship memory: one compact row per (owner, person) so a NEW command about
-- someone the owner has already talked to is a continuation, not a first call.
-- Apply BEFORE relying on it; the app and the assistant service tolerate the table
-- being missing (they fall back to the call history). Safe to re-run.
--
-- person_key is 'c:<contact id>' when the person is a saved contact, otherwise
-- 'n:<digits of the number>'. A call only counts toward completed_calls when it was
-- answered and spoken on; a call that failed, rang out or never connected does not.
-- Only the owner's own row is ever read (user_id is part of every lookup), and
-- nothing here comes from the owner's private chat with Emysa.

create table if not exists relationship_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  person_key text not null,
  contact_id uuid,
  to_number text,
  completed_calls integer not null default 0 check (completed_calls >= 0),
  last_call_at timestamptz,
  last_call_id uuid,
  summary text not null default '' check (char_length(summary) <= 1200),
  open_threads jsonb not null default '[]'::jsonb,
  tone text check (tone in ('casual', 'formal', 'mixed')),
  language text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, person_key)
);
create index if not exists relationship_memory_contact_idx on relationship_memory (user_id, contact_id);

alter table relationship_memory enable row level security;
drop policy if exists "own relationship memory" on relationship_memory;
create policy "own relationship memory" on relationship_memory for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
