-- Capture schema objects that exist in production (mrsa-production) but were
-- created outside the migration history, so that a clean install from this
-- repository matches production.
--
-- Captured from the production catalog on 2026-11-27:
--   * tournaments.photo_album_url        (read by the public tournament pages)
--   * public.tournament_interest_events  (next-event "save the date" events)
--   * public.tournament_interest_rsvps   (RSVPs for those events)
--
-- Every statement is idempotent. On production, where these objects already
-- exist with identical definitions, this migration is a no-op apart from
-- re-creating identical policies and triggers.

alter table public.tournaments
  add column if not exists photo_album_url text;

create table if not exists public.tournament_interest_events (
  id uuid primary key default gen_random_uuid(),
  sport_id uuid not null references public.sports(id) on delete cascade,
  source_tournament_id uuid references public.tournaments(id) on delete set null,
  name text not null check (char_length(trim(both from name)) > 0),
  starts_on date not null,
  ends_on date not null,
  timezone text not null default 'America/Chicago',
  location_name text,
  description text,
  is_all_day boolean not null default true,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_interest_events_check check (ends_on >= starts_on),
  constraint tournament_interest_events_sport_id_starts_on_ends_on_key unique (sport_id, starts_on, ends_on)
);

create index if not exists tournament_interest_events_published_idx
  on public.tournament_interest_events (is_published, starts_on);

create table if not exists public.tournament_interest_rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.tournament_interest_events(id) on delete cascade,
  player_id uuid references public.players(id) on delete set null,
  full_name text not null check (char_length(trim(both from full_name)) >= 2),
  email citext not null,
  jamaat_city text,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_interest_rsvps_event_id_email_key unique (event_id, email)
);

create index if not exists tournament_interest_rsvps_event_idx
  on public.tournament_interest_rsvps (event_id, submitted_at desc);

drop trigger if exists tournament_interest_events_set_updated_at on public.tournament_interest_events;
create trigger tournament_interest_events_set_updated_at
before update on public.tournament_interest_events
for each row execute function public.set_updated_at();

drop trigger if exists tournament_interest_rsvps_set_updated_at on public.tournament_interest_rsvps;
create trigger tournament_interest_rsvps_set_updated_at
before update on public.tournament_interest_rsvps
for each row execute function public.set_updated_at();

alter table public.tournament_interest_events enable row level security;
alter table public.tournament_interest_rsvps enable row level security;

drop policy if exists "Published tournament interest events are readable" on public.tournament_interest_events;
create policy "Published tournament interest events are readable" on public.tournament_interest_events
  for select using (is_published or public.is_admin());

drop policy if exists "Admins manage tournament interest events" on public.tournament_interest_events;
create policy "Admins manage tournament interest events" on public.tournament_interest_events
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins read tournament interest RSVPs" on public.tournament_interest_rsvps;
create policy "Admins read tournament interest RSVPs" on public.tournament_interest_rsvps
  for select using (public.is_admin());

drop policy if exists "Admins manage tournament interest RSVPs" on public.tournament_interest_rsvps;
create policy "Admins manage tournament interest RSVPs" on public.tournament_interest_rsvps
  for all using (public.is_admin()) with check (public.is_admin());
