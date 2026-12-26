
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection, NextRequest, NextResponse } from "next/server";

import { getOrCreateDbUser } from "@/lib/auth";
import { getZoomAuthorizationUrl } from "@/lib/zoom-oauth";

export async function GET(request: NextRequest) {
  await connection();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!appUrl) {
    throw new Error("NEXT_PUBLIC_APP_URL is missing.");
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return NextResponse.redirect(new URL("/sign-in", appUrl));
    }

    const state = randomBytes(32).toString("hex");
    const cookieStore = await cookies();

    cookieStore.set("zoom_oauth_state", state, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/api/zoom",
      maxAge: 10 * 60,
    });

    return NextResponse.redirect(getZoomAuthorizationUrl(state));
  } catch (error) {
    console.error("Zoom connect error:", error);

    return NextResponse.redirect(
      new URL("/settings/calendar?error=zoom_setup_failed", appUrl),
    );
  }
}
