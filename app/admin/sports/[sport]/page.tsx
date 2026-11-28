import { SportDashboardScreen } from "../../_components/sport-dashboard-screen";

export default async function AdminSportPage({ params }: { params: Promise<{ sport: string }> }) {
  const { sport } = await params;
  return <SportDashboardScreen slug={sport} />;
}
