import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
} from "@/lib/session";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/dashboard";

  if (token_hash && type) {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error && data.session) {
      // Forward user to the authenticated dashboard
      const redirectTo = request.nextUrl.clone();
      redirectTo.pathname = next;
      redirectTo.searchParams.delete("token_hash");
      redirectTo.searchParams.delete("type");
      redirectTo.searchParams.set("session_init", "1");
      const resp = NextResponse.redirect(redirectTo);
      resp.cookies.set(
        SESSION_COOKIE_NAME,
        String(Date.now() + SESSION_DURATION_MS),
        {
          path: "/",
          sameSite: "lax",
        }
      );
      return resp;
    }
  }

  // Return to login with error if verification fails
  const errorRedirect = request.nextUrl.clone();
  errorRedirect.pathname = "/login";
  errorRedirect.searchParams.set("error", "Email verification failed or expired");
  return NextResponse.redirect(errorRedirect);
}
