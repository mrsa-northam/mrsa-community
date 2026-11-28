import { getAppEnvironment } from "./lib/environment";

// Shown on every page when the app is connected to the test Supabase project.
// Renders nothing in production, so the public experience is unchanged there.
// It publishes its height as --env-banner-height so sticky headers can sit below it.
export function TestEnvironmentBanner() {
  if (getAppEnvironment() !== "test") return null;

  return (
    <>
      <style>{":root{--env-banner-height:28px}"}</style>
      <div
        className="sticky top-0 z-[100] flex h-7 items-center justify-center overflow-hidden whitespace-nowrap border-b-hairline border-[var(--warning-line)] bg-[var(--warning-tint)] px-4 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--warning-ink)]"
        role="status"
      >
        Test environment<span className="hidden sm:inline">&nbsp;· mrsa-app-test-env</span>&nbsp;· no real payments or emails
      </div>
    </>
  );
}
