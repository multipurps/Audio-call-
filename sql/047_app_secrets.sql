-- app_secrets: provider API keys the owner can set in admin (lib/secrets.js,
-- pipecat-service grok_conversation.py). The table was created by hand in the
-- live database and never had a migration, so its row-level-security state
-- was unknown from the repo. This migration is idempotent and safe to apply
-- whether or not the table already exists:
--   * creates it with the exact columns the code uses (name/value/updated_at)
--   * enables RLS with NO policies, so anon/authenticated (the public anon
--     key shipped in the frontend) can neither read nor write it
--   * revokes table privileges from anon/authenticated as belt and braces
-- Only the service role (server-side handlers, pipecat service) can reach it,
-- which is how all current code already accesses it.
-- Raven: apply this in the Supabase SQL editor; no code change depends on it
-- having run first, and applying it does not rotate or expose any key.

create table if not exists app_secrets (
  name text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- If the hand-created table is missing a column the code writes, add it.
alter table app_secrets add column if not exists value text;
alter table app_secrets add column if not exists updated_at timestamptz not null default now();

alter table app_secrets enable row level security;

revoke all on table app_secrets from anon, authenticated;
