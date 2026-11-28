import { TournamentCreateScreen } from "../../../_components/tournament-create-screen";

export default async function AdminNewTournamentPage({ params }: { params: Promise<{ sport: string }> }) {
  const { sport } = await params;
  return <TournamentCreateScreen slug={sport} />;
}
