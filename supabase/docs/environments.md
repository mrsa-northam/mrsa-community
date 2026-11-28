# Environments

MRSA runs against two Supabase projects. Local development and Vercel Preview use the
test project; only Vercel Production uses the production project.

| Environment | Supabase project | Project ref | Stripe | Email |
|---|---|---|---|---|
| Local development (`npm run dev`) | `mrsa-app-test-env` | `yyfuscprqhttdythzsic` | Test mode (`sk_test_`, `pk_test_`) | Supabase built-in sender (team members only) |
| Vercel Preview (every non-`main` branch) | `mrsa-app-test-env` | `yyfuscprqhttdythzsic` | Test mode | Supabase built-in sender (team members only) |
| Vercel Production (`main`) | `mrsa-production` | `dmrcairicilhkdmrsgcj` | Live mode | Production email setup |

A third project, `mrsa-archived-inactive` (`rtnbxurnlhmmnnhprftz`), is paused and unused.

## Safety rails in the code

- `app/lib/environment.ts` identifies the connected project from `NEXT_PUBLIC_SUPABASE_URL`.
- A **"Test environment"** banner is shown on every page when connected to the test project
  (`app/test-environment-banner.tsx`). It renders nothing in production.
- Live Stripe keys (`sk_live_`, `rk_live_`) are refused unless connected to the production
  project. The Stripe routes then answer "Stripe is not configured" instead of charging.
- `scripts/tournament-simulation.mjs` refuses to run unless pointed at the test project.

## Local development

1. Copy `.env.example` to `.env.local` and fill in the **test project** keys:
   Supabase dashboard → `mrsa-app-test-env` → Project Settings → API Keys
   (`anon` and `service_role`). Use Stripe **test-mode** keys.
2. `npm run dev` — the yellow "Test environment" banner confirms the connection.
3. Never put production keys in `.env.local`.

## Vercel Preview

Vercel → Project → Settings → Environment Variables. Each variable can hold a different value
per environment. Set:

| Variable | Production | Preview |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://dmrcairicilhkdmrsgcj.supabase.co` | `https://yyfuscprqhttdythzsic.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | production anon key | test anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | production service role key | test service role key |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_…` | `pk_test_…` |
| `STRIPE_SECRET_KEY` | `sk_live_…` | `sk_test_…` |
| `STRIPE_WEBHOOK_SECRET` | live webhook secret | test webhook secret (optional, see below) |

Edit the existing variable, untick **Preview** on the production value, then add a second value
scoped to **Preview** only. Redeploy a preview to pick up the change; the banner confirms it.

Stripe webhooks on preview URLs: preview URLs change per deployment, so a fixed Stripe test
webhook can't target them. Checkout confirmation still works through
`/api/stripe/checkout-status` when the player returns from Stripe. For full webhook testing
locally, use `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## Test project: Auth and email configuration (dashboard)

These settings live in the Supabase dashboard, not in the repo. For `mrsa-app-test-env`:

1. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: `http://localhost:3000/**` and your Vercel preview pattern,
     e.g. `https://*-<vercel-team-slug>.vercel.app/**`
2. **Authentication → Email Templates → Magic Link**: paste `supabase/docs/email-otp-template.html`
   so sign-in sends a 6-digit code (same as production).
3. **Authentication → SMTP**: leave **custom SMTP off**. Supabase's built-in sender only
   delivers to members of the Supabase organization's team and is rate-limited, so test sign-ins
   can never email real players. Synthetic test users should be created with the service role
   (admin API), which sends no email.
4. **Admin access**: after signing in once on a test deployment, grant admin on the **test**
   project only:
   ```sql
   insert into public.member_roles (auth_user_id, role)
   select id, 'admin' from auth.users where email = '<your email>'
   on conflict (auth_user_id) do update set role = 'admin';
   ```
   Run with `npx supabase db query --remote=yyfuscprqhttdythzsic "<sql>"`.

## Migrations

- Migration files in `supabase/migrations/` are the only way schema changes are made.
- Apply to the **test** project first:
  `npx supabase db push --remote=yyfuscprqhttdythzsic`
- Production receives migrations automatically through the Supabase GitHub integration when a
  pull request is merged to `main`. Merging to `main` is therefore a production deploy of any new
  migration files — review them accordingly.
- `supabase/config.jsonc` declares no storage buckets, functions or `remotes`, so the GitHub
  integration applies nothing from it to production.
- Rebuild the test project from scratch (destroys all test data):
  `npx supabase db reset --remote=yyfuscprqhttdythzsic --no-seed`
  Always pass the explicit `--remote=<ref>`; never run reset against `dmrcairicilhkdmrsgcj`.

## Known production drift (not yet fixed)

Production's migration history records these objects, but they are missing from the production
database. A clean install (the test project) has them. The code tolerates their absence.

- `player_claims.requester_email`
- functions `admin_pending_player_claims()` and `normalize_player_phone()`
- `tournaments.formats` and `tournaments.allowed_tiers`

Restoring them in production needs a new idempotent migration, scheduled separately.
