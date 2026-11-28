"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fallbackSports } from "./sports";
import type { PaymentMethod, ParticipationType, SportSummary, TournamentStatus, TournamentSummary } from "./types";

type RegistrationRow = { status: string | null; payment_status: string | null; waitlist_status: string | null };
type TeamRow = { id: string; is_published: boolean | null };
type CountRow = { count: number | null };
type TournamentRow = {
  id: string;
  name: string;
  season_year: number | null;
  status: TournamentStatus;
  starts_on: string | null;
  ends_on: string | null;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  venue_name: string | null;
  max_players: number | null;
  registration_fee_cents: number | null;
  description: string | null;
  day_count: number | null;
  court_labels: string[] | null;
  participation_type: ParticipationType | null;
  team_count: number | null;
  tier_count: number | null;
  payment_method: PaymentMethod | null;
  waitlist_enabled: boolean | null;
  archived_at: string | null;
  is_simulation: boolean | null;
  tournament_registrations: RegistrationRow[] | null;
  tournament_teams: TeamRow[] | null;
  tournament_schedule_matches: CountRow[] | null;
};

const tournamentSummaryColumns = [
  "id, name, season_year, status, starts_on, ends_on, registration_opens_at, registration_closes_at",
  "venue_name, max_players, registration_fee_cents, description, day_count, court_labels",
  "participation_type, team_count, tier_count, payment_method, waitlist_enabled, archived_at, is_simulation",
  "tournament_registrations(status, payment_status, waitlist_status)",
  "tournament_teams(id, is_published)",
  "tournament_schedule_matches(count)"
].join(", ");

export async function loadSports(supabase: SupabaseClient): Promise<SportSummary[]> {
  const { data, error } = await supabase
    .from("sports")
    .select("id, slug, name, description, is_enabled, sort_order")
    .order("sort_order", { ascending: true });

  if (error || !data?.length) {
    return fallbackSports.map((sport) => ({ id: "", ...sport }));
  }

  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || "",
    isEnabled: Boolean(row.is_enabled),
    sortOrder: Number(row.sort_order || 0)
  }));
}

export async function loadSportBySlug(supabase: SupabaseClient, slug: string) {
  const sports = await loadSports(supabase);
  return sports.find((sport) => sport.slug === slug) || null;
}

export async function loadTournamentSummaries(supabase: SupabaseClient, sportId: string): Promise<TournamentSummary[]> {
  const { data, error } = await supabase
    .from("tournaments")
    .select(tournamentSummaryColumns)
    .eq("sport_id", sportId)
    .order("starts_on", { ascending: false, nullsFirst: true });

  if (error) throw new Error(error.message);
  return ((data || []) as unknown as TournamentRow[]).map(mapTournamentSummary);
}

function mapTournamentSummary(row: TournamentRow): TournamentSummary {
  const registrations = row.tournament_registrations || [];
  const active = registrations.filter((registration) => registration.status !== "cancelled");
  const waitlist = active.filter((registration) => registration.status === "waitlisted" || registration.waitlist_status === "pending");
  const confirmed = active.filter((registration) => !waitlist.includes(registration));
  const paid = confirmed.filter((registration) => registration.payment_status === "paid" || registration.payment_status === "waived");
  const teams = row.tournament_teams || [];

  return {
    id: row.id,
    name: row.name,
    seasonYear: row.season_year,
    status: row.status,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    registrationOpensAt: row.registration_opens_at,
    registrationClosesAt: row.registration_closes_at,
    venueName: row.venue_name || "",
    maxPlayers: row.max_players,
    feeCents: Number(row.registration_fee_cents || 0),
    description: row.description || "",
    dayCount: row.day_count,
    courtLabels: row.court_labels || [],
    participationType: row.participation_type,
    teamCount: row.team_count,
    tierCount: row.tier_count,
    paymentMethod: row.payment_method,
    waitlistEnabled: row.waitlist_enabled !== false,
    archivedAt: row.archived_at,
    isSimulation: Boolean(row.is_simulation),
    counts: {
      registered: confirmed.length,
      paid: paid.length,
      unpaid: confirmed.length - paid.length,
      waitlist: waitlist.length,
      teams: teams.length,
      publishedTeams: teams.filter((team) => team.is_published).length,
      scheduledMatches: Number(row.tournament_schedule_matches?.[0]?.count || 0)
    }
  };
}

export async function getAccessToken(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}
