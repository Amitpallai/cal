import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { encryptCalendarToken } from "@/lib/calendar-encryption";
import {
  exchangeZoomCode,
  getZoomUserProfile,
} from "@/lib/zoom-oauth";

function settingsRedirect(request: NextRequest, query: string) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!appUrl) {
    throw new Error("NEXT_PUBLIC_APP_URL is missing.");
  }

  return NextResponse.redirect(
    new URL(`/settings/calendar${query}`, appUrl),
  );
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();

  const savedState = cookieStore.get("zoom_oauth_state")?.value;
  const returnedState = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");

  const clearState = (response: NextResponse) => {
    response.cookies.delete("zoom_oauth_state");
    return response;
  };

  if (oauthError) {
    return clearState(
      settingsRedirect(request, "?error=zoom_access_denied"),
    );
  }

  console.log("Zoom OAuth state diagnostic:", {
    callbackHost: request.nextUrl.host,
    hasSavedState: Boolean(savedState),
    hasReturnedState: Boolean(returnedState),
    stateMatches: Boolean(savedState && returnedState && savedState === returnedState),
    hasCode: Boolean(code),
    oauthError: Boolean(oauthError),
  });

  if (!savedState || !returnedState || savedState !== returnedState || !code) {
    return clearState(
      settingsRedirect(request, "?error=invalid_zoom_oauth"),
    );
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return clearState(
        NextResponse.redirect(new URL("/sign-in", request.url)),
      );
    }

    const tokens = await exchangeZoomCode(code);

    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error("Zoom did not return the required OAuth tokens.");
    }

    const profile = await getZoomUserProfile(tokens.access_token);

    if (!profile.id || !profile.email) {
      throw new Error("Unable to identify the Zoom account.");
    }

    await prisma.zoomConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        zoomUserId: profile.id,
        email: profile.email.toLowerCase(),
        accessTokenEncrypted: encryptCalendarToken(tokens.access_token),
        refreshTokenEncrypted: encryptCalendarToken(tokens.refresh_token),
        accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        scope: tokens.scope ?? null,
      },
      update: {
        zoomUserId: profile.id,
        email: profile.email.toLowerCase(),
        accessTokenEncrypted: encryptCalendarToken(tokens.access_token),
        refreshTokenEncrypted: encryptCalendarToken(tokens.refresh_token),
        accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        scope: tokens.scope ?? null,
      },
    });

    return clearState(
      settingsRedirect(request, "?connected=zoom"),
    );
  } catch (error) {
    console.error(
      "Zoom OAuth callback error:",
      error instanceof Error ? error.stack : error,
    );

    return clearState(
      settingsRedirect(request, "?error=zoom_connection_failed"),
    );
  }
}


