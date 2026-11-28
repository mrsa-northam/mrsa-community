// Shared by the admin UI (labels) and the test-run API (data generation).

export type TestRunPresetKey = "local-run" | "team-tournament";

export type TestRunPreset = {
  key: TestRunPresetKey;
  label: string;
  summary: string;
  participationType: "team" | "individual";
  dayCount: number;
  teamCount: number | null;
  tierCount: number;
  courtCount: number;
  paymentMethod: "stripe" | "offline";
  feeCents: number;
  capacity: number;
  registrations: { paid: number; unpaid: number; waitlist: number };
};

export const testRunPresets: Record<TestRunPresetKey, TestRunPreset> = {
  "local-run": {
    key: "local-run",
    label: "One-day local run",
    summary: "16 players · individual · pay the organizer",
    participationType: "individual",
    dayCount: 1,
    teamCount: null,
    tierCount: 4,
    courtCount: 4,
    paymentMethod: "offline",
    feeCents: 2000,
    capacity: 16,
    registrations: { paid: 12, unpaid: 4, waitlist: 4 }
  },
  "team-tournament": {
    key: "team-tournament",
    label: "Team tournament",
    summary: "32 players · 8 teams · 2 days · card payments (simulated)",
    participationType: "team",
    dayCount: 2,
    teamCount: 8,
    tierCount: 4,
    courtCount: 8,
    paymentMethod: "stripe",
    feeCents: 11000,
    capacity: 32,
    registrations: { paid: 28, unpaid: 4, waitlist: 4 }
  }
};

export function isTestRunPresetKey(value: unknown): value is TestRunPresetKey {
  return typeof value === "string" && value in testRunPresets;
}

export function presetForParticipation(participationType: string | null): TestRunPreset {
  return participationType === "individual" ? testRunPresets["local-run"] : testRunPresets["team-tournament"];
}
