import { redirect } from "next/navigation";

// The tournament list now lives on the sport dashboard.
export default function AdminTournamentsPage() {
  redirect("/admin/sports/tennis");
}
