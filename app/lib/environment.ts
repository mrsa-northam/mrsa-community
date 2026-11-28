// Identifies which Supabase project this deployment is connected to, so the
// app can label test deployments and refuse unsafe combinations (for example
// live Stripe keys on a non-production database).
//
// Project refs are public (they appear in NEXT_PUBLIC_SUPABASE_URL), so it is
// safe to list them here. Secrets stay in environment variables.

export const SUPABASE_PROJECT_REFS = {
  production: "dmrcairicilhkdmrsgcj", // mrsa-production
  test: "yyfuscprqhttdythzsic" // mrsa-app-test-env
} as const;

export type AppEnvironment = "production" | "test" | "unknown";

export function getSupabaseProjectRef(supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL) {
  const match = supabaseUrl?.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/i);
  return match ? match[1].toLowerCase() : null;
}

export function getAppEnvironment(supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): AppEnvironment {
  const ref = getSupabaseProjectRef(supabaseUrl);
  if (ref === SUPABASE_PROJECT_REFS.production) return "production";
  if (ref === SUPABASE_PROJECT_REFS.test) return "test";
  return "unknown";
}

export function isTestEnvironment() {
  return getAppEnvironment() === "test";
}

function isLiveStripeKey(key: string) {
  return key.startsWith("sk_live_") || key.startsWith("rk_live_");
}

// Server-only. Returns the Stripe secret key, or null when Stripe must not be
// used: live keys are only accepted when connected to the production project.
export function getSafeStripeSecretKey() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;

  const environment = getAppEnvironment();
  if (environment !== "production" && isLiveStripeKey(key)) {
    console.error(`Refusing to use a live Stripe key while connected to the ${environment} Supabase project. Use Stripe test-mode keys outside production.`);
    return null;
  }

  return key;
}
