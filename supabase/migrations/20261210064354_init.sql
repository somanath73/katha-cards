-- Katha Cards — accounts, entitlement, content protection & progress sync.
-- Run once: supabase db push   (or paste into the SQL editor). Safe to run again.
-- Identity is Supabase Auth (magic-link). Everything is row-level-secured so a
-- user can only ever touch their own rows, and premium questions are readable
-- only by an account with an active subscription.
--
-- Privileges are granted explicitly: on current Supabase projects a new table is
-- not reachable through the Data API until a role has been granted access to it.
-- Signed-out visitors (`anon`) are granted nothing at all.

-- ---------------------------------------------------------------------------
-- entitlement: written ONLY by the Stripe webhook (service role). Users read
-- their own row to learn if they're premium.
-- ---------------------------------------------------------------------------
create table if not exists public.entitlements (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  is_premium             boolean not null default false,
  status                 text,                         -- active | trialing | past_due | canceled | unpaid
  current_period_end     timestamptz,
  stripe_customer_id     text,
  stripe_subscription_id text,
  updated_at             timestamptz not null default now()
);
alter table public.entitlements enable row level security;

revoke all on table public.entitlements from anon, authenticated;
grant select on table public.entitlements to authenticated;
grant all on table public.entitlements to service_role;

drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement"
  on public.entitlements for select
  to authenticated
  using ((select auth.uid()) = user_id);
-- No insert/update/delete policy or grant => only the service-role webhook can write.

create index if not exists entitlements_subscription_idx
  on public.entitlements (stripe_subscription_id);

-- True iff this user has Premium right now. Used by the row-level-security rule
-- on premium_questions. It runs with the caller's own rights (security invoker),
-- so through the API a player can only ever learn their own status.
-- A renewal is recorded by webhook a little after the old period ends, hence two
-- days of grace; the app allows the same (PERIOD_GRACE_MS in src/lib/account.js).
create or replace function public.is_premium(uid uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.entitlements e
    where e.user_id = uid
      and e.is_premium = true
      and (e.current_period_end is null or e.current_period_end > now() - interval '2 days')
  );
$$;

revoke all on function public.is_premium(uuid) from public, anon;
grant execute on function public.is_premium(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- progress: per-card best score / plays / seen ids — synced across devices.
-- The checks only bound what one account can store; they are far above anything
-- the app writes (ids under 40 characters, 30 questions a card).
-- ---------------------------------------------------------------------------
create table if not exists public.progress (
  user_id    uuid not null references auth.users (id) on delete cascade,
  deck       text not null check (char_length(deck) between 1 and 64),
  card_id    text not null check (char_length(card_id) between 1 and 128),
  best       int  not null default 0 check (best between 0 and 100),
  plays      int  not null default 0 check (plays >= 0),
  seen       jsonb not null default '[]'::jsonb
             check (jsonb_typeof(seen) = 'array' and length(seen::text) <= 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, deck, card_id)
);
alter table public.progress enable row level security;

revoke all on table public.progress from anon, authenticated;
grant select, insert, update, delete on table public.progress to authenticated;
grant all on table public.progress to service_role;

drop policy if exists "own progress" on public.progress;
create policy "own progress"
  on public.progress for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- premium_questions: the medium/hard bank. RLS makes rows VISIBLE ONLY to a
-- premium account, so the protected content never ships to free browsers.
-- (Easy questions stay as public static JSON — they're the free tier.)
-- Optional: the app works with this table empty, as long as the public question
-- files still carry every question.
-- Load with: node scripts/seed-premium-questions.mjs   (see supabase/README).
-- ---------------------------------------------------------------------------
create table if not exists public.premium_questions (
  deck       text not null,
  card_id    text not null,
  idx        int  not null,
  difficulty text not null check (difficulty in ('medium', 'hard', 'easy')),
  q          jsonb not null,
  primary key (deck, card_id, idx)
);
alter table public.premium_questions enable row level security;

revoke all on table public.premium_questions from anon, authenticated;
grant select on table public.premium_questions to authenticated;
grant all on table public.premium_questions to service_role;

drop policy if exists "premium reads questions" on public.premium_questions;
create policy "premium reads questions"
  on public.premium_questions for select
  to authenticated
  using ((select public.is_premium((select auth.uid()))));

create index if not exists premium_questions_card_idx
  on public.premium_questions (deck, card_id);

-- ---------------------------------------------------------------------------
-- webhook_events: dedupe Stripe deliveries so a replayed/retried event can't
-- re-apply (e.g. resurrect a canceled subscription). Service-role only.
-- ---------------------------------------------------------------------------
create table if not exists public.webhook_events (
  event_id    text primary key,
  received_at timestamptz not null default now()
);
alter table public.webhook_events enable row level security;

revoke all on table public.webhook_events from anon, authenticated;
grant all on table public.webhook_events to service_role;
-- no policies => only the service-role webhook can read/write.
