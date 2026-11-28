-- Admin platform foundation: sport availability, per-tournament configuration,
-- archiving, and markers for simulated (test-run) data.
--
-- Additive only. Existing tournaments are NOT backfilled: their new settings
-- stay null so the admin shows "Not recorded" instead of invented values.

-- Sports: which sports the admin can open, and in what order.
alter table public.sports
  add column if not exists is_enabled boolean not null default false,
  add column if not exists sort_order integer not null default 0,
  add column if not exists description text;

update public.sports
set is_enabled = true,
    sort_order = 10,
    description = coalesce(description, 'Team and individual tennis tournaments.')
where slug = 'tennis';

insert into public.sports (slug, name, is_enabled, sort_order, description)
values
  ('pickleball', 'Pickleball', false, 20, 'Doubles-first paddle tournaments.'),
  ('table-tennis', 'Table Tennis', false, 30, 'Fast indoor singles and doubles events.'),
  ('badminton', 'Badminton', false, 40, 'Shuttle tournaments across divisions.')
on conflict (slug) do nothing;

-- Tournament configuration. Duration, participation and payment are separate settings.
alter table public.tournaments
  add column if not exists description text,
  add column if not exists day_count integer,
  add column if not exists court_labels text[] not null default '{}'::text[],
  add column if not exists participation_type text,
  add column if not exists team_count integer,
  add column if not exists tier_count integer,
  add column if not exists payment_method text,
  add column if not exists payment_instructions text,
  add column if not exists waitlist_enabled boolean not null default true,
  add column if not exists archived_at timestamptz,
  add column if not exists is_simulation boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tournaments_day_count_check') then
    alter table public.tournaments add constraint tournaments_day_count_check
      check (day_count is null or day_count between 1 and 14);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tournaments_participation_type_check') then
    alter table public.tournaments add constraint tournaments_participation_type_check
      check (participation_type is null or participation_type in ('team', 'individual'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tournaments_team_count_check') then
    alter table public.tournaments add constraint tournaments_team_count_check
      check (team_count is null or team_count between 2 and 64);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tournaments_tier_count_check') then
    alter table public.tournaments add constraint tournaments_tier_count_check
      check (tier_count is null or tier_count between 1 and 10);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tournaments_payment_method_check') then
    alter table public.tournaments add constraint tournaments_payment_method_check
      check (payment_method is null or payment_method in ('stripe', 'offline'));
  end if;
end $$;

create index if not exists tournaments_sport_archived_idx
  on public.tournaments (sport_id, archived_at, starts_on desc);

-- Synthetic players created by admin test runs (test environment only).
alter table public.players
  add column if not exists is_simulation boolean not null default false;

create index if not exists players_simulation_idx
  on public.players (is_simulation)
  where is_simulation;
