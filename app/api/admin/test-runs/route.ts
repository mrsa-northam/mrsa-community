import { NextRequest, NextResponse } from "next/server";
import { testRunPresets, isTestRunPresetKey } from "../../../admin/_lib/test-run-presets";
import { authorizeAdminRequest } from "../../../lib/admin-auth";
import { isTestEnvironment } from "../../../lib/environment";
import { createTestRun } from "../../../lib/test-runs";

export const runtime = "nodejs";

// Test runs exist only on the test Supabase project. In production this
// endpoint refuses before touching the database.
export async function POST(request: NextRequest) {
  if (!isTestEnvironment()) {
    return NextResponse.json({ error: "Test runs are only available on the test environment." }, { status: 403 });
  }

  const auth = await authorizeAdminRequest(request);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({})) as { preset?: unknown };
  if (!isTestRunPresetKey(body.preset)) {
    return NextResponse.json({ error: "Choose a test run preset." }, { status: 400 });
  }

  try {
    const result = await createTestRun(auth.admin, testRunPresets[body.preset], auth.userId);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create the test run." }, { status: 500 });
  }
}
