import type { TournamentSummary } from "./types";

function parseDate(value: string) {
  // Date-only values are calendar dates; parse at local noon to avoid timezone shifts.
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
}

export function formatDate(value: string | null, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "Not set";
  const date = parseDate(value);
  return Number.isNaN(date.getTime()) ? "Not set" : date.toLocaleDateString("en-US", options);
}

export function formatDateRange(startsOn: string | null, endsOn: string | null) {
  if (!startsOn) return "Dates not set";
  if (!endsOn || endsOn === startsOn) return formatDate(startsOn);
  const start = parseDate(startsOn);
  const end = parseDate(endsOn);
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) return `${formatDate(startsOn, { month: "short", day: "numeric" })}–${end.getDate()}, ${end.getFullYear()}`;
  if (sameYear) return `${formatDate(startsOn, { month: "short", day: "numeric" })} – ${formatDate(endsOn)}`;
  return `${formatDate(startsOn)} – ${formatDate(endsOn)}`;
}

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

export function getRegistrationLine(tournament: TournamentSummary) {
  const { status, registrationClosesAt, registrationOpensAt } = tournament;
  if (status === "draft") return registrationOpensAt ? `Registration opens ${formatDate(registrationOpensAt, { month: "short", day: "numeric" })}` : "Registration not open yet";
  if (status === "registration_open") return registrationClosesAt ? `Open · closes ${formatDate(registrationClosesAt, { month: "short", day: "numeric" })}` : "Registration open";
  if (status === "cancelled") return "Cancelled";
  return "Registration closed";
}

export function getDayCount(tournament: Pick<TournamentSummary, "dayCount" | "startsOn" | "endsOn">) {
  if (tournament.dayCount) return tournament.dayCount;
  if (!tournament.startsOn || !tournament.endsOn) return null;
  const days = Math.round((parseDate(tournament.endsOn).getTime() - parseDate(tournament.startsOn).getTime()) / 86_400_000) + 1;
  return days > 0 ? days : null;
}
