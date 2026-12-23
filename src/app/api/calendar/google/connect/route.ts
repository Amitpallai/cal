
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection, NextRequest, NextResponse } from "next/server";

import { getOrCreateDbUser } from "@/lib/auth";
import {
  getGoogleOAuthClient,
  GOOGLE_CALENDAR_SCOPES,
} from "@/lib/google-oauth";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return NextResponse.redirect(
        new URL("/sign-in", process.env.NEXT_PUBLIC_APP_URL),
      );
    }

    const state = randomBytes(32).toString("hex");
    const cookieStore = await cookies();

    cookieStore.set("google_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/calendar/google",
      maxAge: 10 * 60,
    });

    const oauthClient = getGoogleOAuthClient();

    const authorizationUrl = oauthClient.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: true,
      scope: GOOGLE_CALENDAR_SCOPES,
      state,
    });

    return NextResponse.redirect(authorizationUrl);
  } catch (error) {
    console.error("Google connect error:", error);

    return NextResponse.redirect(
      new URL(
        "/settings/calendar?error=google_setup_failed",
        process.env.NEXT_PUBLIC_APP_URL,
      ),
    );
  }
}
