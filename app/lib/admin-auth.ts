import { NextResponse } from "next/server";
import { getSupabaseAdminClient, getSupabaseServerClient } from "./supabase-server";

type AdminClient = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
export type AdminAuthResult =
  | { ok: true; admin: AdminClient; userId: string }
  | { ok: false; response: NextResponse };

// Server-side admin check for admin API routes. The browser sends the signed-in
// user's access token; the role is verified against member_roles with the
// service-role client, so the client cannot fake it.
export async function authorizeAdminRequest(request: Request): Promise<AdminAuthResult> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false, response: NextResponse.json({ error: "Sign in is required." }, { status: 401 }) };

  const supabase = getSupabaseServerClient();
  const admin = getSupabaseAdminClient();
  if (!supabase || !admin) {
    return { ok: false, response: NextResponse.json({ error: "Supabase server configuration is missing." }, { status: 500 }) };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return { ok: false, response: NextResponse.json({ error: "Invalid session." }, { status: 401 }) };

  const { data: role } = await admin
    .from("member_roles")
    .select("auth_user_id")
    .eq("auth_user_id", userData.user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (!role) return { ok: false, response: NextResponse.json({ error: "Admin access required." }, { status: 403 }) };

  return { ok: true, admin, userId: userData.user.id };
}
