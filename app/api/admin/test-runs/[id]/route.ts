import { NextRequest, NextResponse } from "next/server";
import { authorizeAdminRequest } from "../../../../lib/admin-auth";
import { isTestEnvironment } from "../../../../lib/environment";
import { deleteTestRun, resetTestRun } from "../../../../lib/test-runs";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

async function guard(request: NextRequest) {
  if (!isTestEnvironment()) {
    return { response: NextResponse.json({ error: "Test runs are only available on the test environment." }, { status: 403 }) };
  }
  const auth = await authorizeAdminRequest(request);
  return auth.ok ? { auth } : { response: auth.response };
}

// POST { action: "reset" } — clears everything in the run and re-seeds fresh registrations.
export async function POST(request: NextRequest, context: Context) {
  const result = await guard(request);
  if (result.response) return result.response;
  const { id } = await context.params;

  const body = await request.json().catch(() => ({})) as { action?: unknown };
  if (body.action !== "reset") return NextResponse.json({ error: "Unknown action." }, { status: 400 });

  try {
    const reset = await resetTestRun(result.auth.admin, id, result.auth.userId);
    if (!reset) return NextResponse.json({ error: "Test run not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not reset the test run." }, { status: 500 });
  }
}

// DELETE — removes the simulated tournament, its data and its synthetic players.
export async function DELETE(request: NextRequest, context: Context) {
  const result = await guard(request);
  if (result.response) return result.response;
  const { id } = await context.params;

  try {
    const deleted = await deleteTestRun(result.auth.admin, id);
    if (!deleted) return NextResponse.json({ error: "Test run not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete the test run." }, { status: 500 });
  }
}
