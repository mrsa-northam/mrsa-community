export type TournamentStatus = "draft" | "registration_open" | "registration_closed" | "live" | "completed" | "cancelled";
export type ParticipationType = "team" | "individual";
export type PaymentMethod = "stripe" | "offline";

export type SportSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  isEnabled: boolean;
  sortOrder: number;
};

export type TournamentCounts = {
  registered: number;
  paid: number;
  unpaid: number;
  waitlist: number;
  teams: number;
  publishedTeams: number;
  scheduledMatches: number;
};

export type TournamentSummary = {
  id: string;
  name: string;
  seasonYear: number | null;
  status: TournamentStatus;
  startsOn: string | null;
  endsOn: string | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  venueName: string;
  maxPlayers: number | null;
  feeCents: number;
  description: string;
  dayCount: number | null;
  courtLabels: string[];
  participationType: ParticipationType | null;
  teamCount: number | null;
  tierCount: number | null;
  paymentMethod: PaymentMethod | null;
  waitlistEnabled: boolean;
  archivedAt: string | null;
  isSimulation: boolean;
  counts: TournamentCounts;
};
