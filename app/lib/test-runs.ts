import { randomInt } from "node:crypto";
import { presetForParticipation, type TestRunPreset } from "../admin/_lib/test-run-presets";
import type { getSupabaseAdminClient } from "./supabase-server";

// Server-only. Creates, resets and deletes simulated tournaments.
// Every row written here is flagged (tournaments.is_simulation / players.is_simulation)
// and every destructive operation is limited to flagged rows.

type AdminClient = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;

const firstNames = ["Avery", "Jordan", "Riley", "Casey", "Morgan", "Quinn", "Rowan", "Sage", "Emerson", "Finley", "Harper", "Kendall", "Logan", "Parker", "Reese", "Skyler", "Tatum", "Blake", "Cameron", "Dakota"];
const lastNames = ["Stone", "Rivers", "Hart", "Lane", "Brooks", "Fields", "Woods", "Banks", "Shaw", "Price", "Ford", "Grant", "Hayes", "Knight", "Marsh", "Nash", "Pike", "Reed", "Vale", "West"];
const cities = ["Chicago", "Houston", "Dallas", "Detroit", "Toronto", "New York", "Los Angeles", "Atlanta"];
const jerseySizes = ["S", "M", "M", "L", "L", "XL"];
const assessments = ["Advanced", "Intermediate", "Intermediate", "Recreational"] as const;
const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeRunCode() {
  return Array.from({ length: 4 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join("");
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function fail(context: string, error: { message: string } | null) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function getTennisSportId(admin: AdminClient) {
  const { data, error } = await admin.from("sports").select("id").eq("slug", "tennis").single();
  fail("Loading tennis", error);
  return data!.id as string;
}

export async function createTestRun(admin: AdminClient, preset: TestRunPreset, userId: string) {
  const sportId = await getTennisSportId(admin);
  const code = makeRunCode();
  const today = new Date();
  const startsOn = addDays(today, 21);
  const endsOn = addDays(startsOn, preset.dayCount - 1);

  const { data: tournament, error } = await admin
    .from("tournaments")
    .insert({
      sport_id: sportId,
      name: `TEST · ${preset.label} · ${code}`,
      season_year: startsOn.getUTCFullYear(),
      status: "registration_open",
      description: `Simulated ${preset.label.toLowerCase()} created by an admin test run. Not a real event.`,
      venue_name: "Test Courts",
      venue_address: "Test Courts (simulated venue)",
      starts_on: isoDate(startsOn),
      ends_on: isoDate(endsOn),
      registration_opens_at: today.toISOString(),
      registration_closes_at: addDays(startsOn, -7).toISOString(),
      registration_fee_cents: preset.feeCents,
      currency: "USD",
      max_players: preset.capacity,
      day_count: preset.dayCount,
      court_labels: Array.from({ length: preset.courtCount }, (_, index) => `Court ${index + 1}`),
      participation_type: preset.participationType,
      team_count: preset.teamCount,
      tier_count: preset.tierCount,
      payment_method: preset.paymentMethod,
      payment_instructions: preset.paymentMethod === "offline" ? "Pay the organizer by Zelle or cash at check-in (simulated)." : null,
      waitlist_enabled: true,
      is_simulation: true
    })
    .select("id")
    .single();
  fail("Creating test tournament", error);

  try {
    await seedRegistrations(admin, tournament!.id, preset, userId, code);
  } catch (seedError) {
    await deleteTestRun(admin, tournament!.id).catch(() => undefined);
    throw seedError;
  }

  return { tournamentId: tournament!.id as string, code };
}

async function seedRegistrations(admin: AdminClient, tournamentId: string, preset: TestRunPreset, userId: string, code = makeRunCode()) {
  const sportId = await getTennisSportId(admin);
  const { paid, unpaid, waitlist } = preset.registrations;
  const total = paid + unpaid + waitlist;

  const playerRows = Array.from({ length: total }, (_, index) => {
    const tier = (index % preset.tierCount) + 1;
    return {
      sport_id: sportId,
      full_name: `${firstNames[index % firstNames.length]} ${lastNames[(index * 7) % lastNames.length]} · ${code}${String(index + 1).padStart(2, "0")}`,
      jamaat_city: cities[index % cities.length],
      self_assessment: assessments[Math.min(tier - 1, assessments.length - 1)],
      dominant_hand: index % 5 === 0 ? "Left" : "Right",
      jersey_size: jerseySizes[index % jerseySizes.length],
      tier,
      rating: Number((5.5 - tier + (index % 7) * 0.07).toFixed(3)),
      // "claimed" keeps synthetic players out of the "find your name" claim list.
      claim_status: "claimed",
      is_simulation: true
    };
  });

  const { data: players, error: playersError } = await admin.from("players").insert(playerRows).select("id");
  fail("Creating test players", playersError);

  const registrationRows = (players || []).map((player, index) => {
    const isWaitlist = index >= paid + unpaid;
    return {
      tournament_id: tournamentId,
      player_id: player.id,
      status: isWaitlist ? "waitlisted" : "registered",
      payment_status: index < paid ? "paid" : "pending",
      waitlist_status: isWaitlist ? "pending" : "none"
    };
  });
  const { data: registrations, error: registrationError } = await admin
    .from("tournament_registrations")
    .insert(registrationRows)
    .select("id, player_id, payment_status");
  fail("Creating test registrations", registrationError);

  const paymentRows = (registrations || [])
    .filter((registration) => registration.payment_status === "paid")
    .map((registration, index) => ({
      player_id: registration.player_id,
      tournament_id: tournamentId,
      registration_id: registration.id,
      entry_type: "payment",
      status: "paid",
      amount_cents: preset.feeCents,
      currency: "USD",
      method: preset.paymentMethod === "offline" ? (index % 2 === 0 ? "zelle" : "cash") : "card",
      reference: `TEST-${code}-${String(index + 1).padStart(2, "0")}`,
      notes: "Simulated test payment. No money moved.",
      recorded_by: userId
    }));
  if (paymentRows.length) {
    const { error: paymentError } = await admin.from("payment_ledger").insert(paymentRows);
    fail("Recording simulated payments", paymentError);
  }
}

async function loadSimulationTournament(admin: AdminClient, tournamentId: string) {
  const { data, error } = await admin
    .from("tournaments")
    .select("id, participation_type, is_simulation")
    .eq("id", tournamentId)
    .maybeSingle();
  fail("Loading test run", error);
  if (!data || !data.is_simulation) return null;
  return data;
}

async function simulationPlayerIds(admin: AdminClient, tournamentId: string) {
  const { data, error } = await admin
    .from("tournament_registrations")
    .select("player_id, players!inner(is_simulation)")
    .eq("tournament_id", tournamentId)
    .eq("players.is_simulation", true);
  fail("Loading test players", error);
  return (data || []).map((row) => row.player_id as string);
}

async function clearTournamentData(admin: AdminClient, tournamentId: string) {
  // Payments reference players with ON DELETE RESTRICT, so they go first.
  fail("Clearing payments", (await admin.from("payment_ledger").delete().eq("tournament_id", tournamentId)).error);
  for (const table of ["tournament_match_scores", "tournament_day2_coin_tosses", "tournament_schedule_matches", "tournament_schedule_items", "tournament_schedule_notes", "tournament_team_members", "tournament_teams", "tournament_registrations"]) {
    fail(`Clearing ${table}`, (await admin.from(table).delete().eq("tournament_id", tournamentId)).error);
  }
}

async function deleteSimulationPlayers(admin: AdminClient, playerIds: string[]) {
  if (!playerIds.length) return;
  fail("Deleting test players", (await admin.from("players").delete().in("id", playerIds).eq("is_simulation", true)).error);
}

export async function resetTestRun(admin: AdminClient, tournamentId: string, userId: string) {
  const tournament = await loadSimulationTournament(admin, tournamentId);
  if (!tournament) return false;

  const playerIds = await simulationPlayerIds(admin, tournamentId);
  await clearTournamentData(admin, tournamentId);
  await deleteSimulationPlayers(admin, playerIds);

  fail("Resetting test tournament", (await admin
    .from("tournaments")
    .update({ status: "registration_open", archived_at: null })
    .eq("id", tournamentId)
    .eq("is_simulation", true)).error);

  await seedRegistrations(admin, tournamentId, presetForParticipation(tournament.participation_type), userId);
  return true;
}

export async function deleteTestRun(admin: AdminClient, tournamentId: string) {
  const tournament = await loadSimulationTournament(admin, tournamentId);
  if (!tournament) return false;

  const playerIds = await simulationPlayerIds(admin, tournamentId);
  await clearTournamentData(admin, tournamentId);
  fail("Deleting test tournament", (await admin.from("tournaments").delete().eq("id", tournamentId).eq("is_simulation", true)).error);
  await deleteSimulationPlayers(admin, playerIds);
  return true;
}
