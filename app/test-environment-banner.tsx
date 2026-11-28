import { getAppEnvironment } from "./lib/environment";

// Shown on every page when the app is connected to the test Supabase project.
// Renders nothing in production, so the public experience is unchanged there.
export function TestEnvironmentBanner() {
  if (getAppEnvironment() !== "test") return null;

  return (
    <div
      className="sticky top-0 z-[100] border-b-hairline border-[var(--warning-line)] bg-[var(--warning-tint)] px-4 py-1.5 text-center text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--warning-ink)]"
      role="status"
    >
      Test environment · mrsa-app-test-env · no real payments or emails
    </div>
  );
}
