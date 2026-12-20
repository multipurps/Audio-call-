-- 048: credit reservations for concurrent calls. NOT YET WIRED IN CODE.
-- Raven: run this in the Supabase SQL editor when ready; code that uses it
-- lands in the following batch and must stay missing-table tolerant until
-- then. Today each concurrent call caps against the full starting balance,
-- so parallel calls can collectively overrun (Batch 2 residual).
--
-- Design: at call placement, reserve the call's maximum minutes
-- (callCapSeconds/60) in one atomic UPDATE guarded by remaining balance;
-- at call end, release the unused part and charge actuals through the
-- existing idempotent delta-charging path. Reservations expire after
-- 35 minutes so a crashed call can never lock credits forever.
create table if not exists credit_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  call_id uuid,
  minutes_reserved numeric not null check (minutes_reserved > 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '35 minutes'),
  released_at timestamptz
);
create index if not exists credit_reservations_user_active
  on credit_reservations (user_id) where released_at is null;
alter table credit_reservations enable row level security;
-- No policies: service-role only, like app_secrets (047).
revoke all on credit_reservations from anon, authenticated;
