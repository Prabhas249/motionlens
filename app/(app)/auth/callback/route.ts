import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

// Handles the OAuth redirect back from Google → exchanges the code for a session.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // A guest tried to attach a Google account that already has its own MotionLens account.
  if (searchParams.get("error_code") === "identity_already_exists") {
    return NextResponse.redirect(`${origin}/login?existing=1`);
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
