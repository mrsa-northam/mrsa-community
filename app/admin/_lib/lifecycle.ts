import type { TournamentStatus, TournamentSummary } from "./types";

export type LifecycleStageKey = "setup" | "registration" | "players" | "teams" | "schedule" | "live" | "results";
export type LifecycleStageState = "done" | "active" | "upcoming" | "skipped";
export type LifecycleStage = { key: LifecycleStageKey; label: string; state: LifecycleStageState };
export type LifecycleSummary = {
  stages: LifecycleStage[];
  progress: number; // 0–100, over the stages that apply to this tournament
  currentLabel: string;
  nextAction: string;
};

export const statusLabels: Record<TournamentStatus, string> = {
  draft: "Draft",
  registration_open: "Registration open",
  registration_closed: "Registration closed",
  live: "Live",
  completed: "Completed",
  cancelled: "Cancelled"
};

const statusOrder: TournamentStatus[] = ["draft", "registration_open", "registration_closed", "live", "completed"];

function reached(status: TournamentStatus, target: TournamentStatus) {
  if (status === "cancelled") return false;
  return statusOrder.indexOf(status) >= statusOrder.indexOf(target);
}

// A tournament belongs in history once it is finished or archived. It never
// moves back into the active list just because a new tournament was created.
export function isHistorical(tournament: Pick<TournamentSummary, "status" | "archivedAt">) {
  return Boolean(tournament.archivedAt) || tournament.status === "completed" || tournament.status === "cancelled";
}

// Stages are derived from the tournament's status plus what actually exists
// (registrations, teams, schedule). Nothing here forces a rigid sequence:
// a later stage can be active while an earlier one still needs attention.
export function getLifecycle(tournament: TournamentSummary): LifecycleSummary {
  const { status, counts } = tournament;
  const isTeamEvent = tournament.participationType !== "individual";
  const setupComplete = Boolean(tournament.name && tournament.startsOn && tournament.venueName);

  const stages: LifecycleStage[] = [
    { key: "setup", label: "Setup", state: setupComplete ? "done" : "active" },
    {
      key: "registration",
      label: "Registration",
      state: reached(status, "registration_closed") ? "done" : status === "registration_open" ? "active" : "upcoming"
    },
    {
      key: "players",
      label: "Players",
      state: reached(status, "live") || (status === "registration_closed" && counts.unpaid === 0 && counts.paid > 0)
        ? "done"
        : counts.registered > 0 ? "active" : "upcoming"
    },
    {
      key: "teams",
      label: "Teams",
      state: !isTeamEvent
        ? "skipped"
        : counts.teams > 0 && counts.publishedTeams === counts.teams ? "done" : counts.teams > 0 ? "active" : "upcoming"
    },
    {
      key: "schedule",
      label: "Schedule",
      state: counts.scheduledMatches > 0 ? "done" : reached(status, "registration_closed") ? "active" : "upcoming"
    },
    { key: "live", label: "Live", state: reached(status, "completed") ? "done" : status === "live" ? "active" : "upcoming" },
    { key: "results", label: "Results", state: tournament.archivedAt ? "done" : status === "completed" ? "active" : "upcoming" }
  ];

  const applicable = stages.filter((stage) => stage.state !== "skipped");
  const done = applicable.filter((stage) => stage.state === "done").length;
  const firstOpen = applicable.find((stage) => stage.state !== "done");

  return {
    stages,
    progress: Math.round((done / applicable.length) * 100),
    currentLabel: status === "cancelled" ? "Cancelled" : firstOpen ? firstOpen.label : "Archived",
    nextAction: getNextAction(tournament, firstOpen?.key || null)
  };
}

function getNextAction(tournament: TournamentSummary, stage: LifecycleStageKey | null) {
  const { counts, status } = tournament;
  if (status === "cancelled") return "This tournament was cancelled.";
  switch (stage) {
    case "setup":
      return "Add the dates and venue to finish setup.";
    case "registration":
      return status === "draft" ? "Open registration when the details are final." : `${counts.registered} registered so far. Close registration when ready.`;
    case "players":
      return counts.unpaid > 0 ? `${counts.unpaid} ${counts.unpaid === 1 ? "player has" : "players have"} not paid yet.` : "Review the final player list.";
    case "teams":
      return counts.teams === 0 ? "Create teams and run the draft." : "Publish the remaining team rosters.";
    case "schedule":
      return "Build and publish the schedule.";
    case "live":
      return status === "live" ? "Tournament in progress." : "Start the tournament on match day.";
    case "results":
      return "Confirm winners, then archive the tournament.";
    default:
      return "Archived. Kept in tournament history.";
  }
}
