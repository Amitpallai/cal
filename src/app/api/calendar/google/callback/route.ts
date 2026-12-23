import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { encryptCalendarToken } from "@/lib/calendar-encryption";
import { getGoogleOAuthClient } from "@/lib/google-oauth";


function settingsRedirect(request: NextRequest, query: string) {
  return NextResponse.redirect(
    new URL(`/settings/calendar${query}`, request.url),
  );
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();

  const savedState = cookieStore.get("google_oauth_state")?.value;
  const returnedState = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");

  const responseWithClearedCookie = (response: NextResponse) => {
    response.cookies.delete("google_oauth_state");
    return response;
  };

  if (oauthError) {
    return responseWithClearedCookie(
      settingsRedirect(request, "?error=google_access_denied"),
    );
  }

  if (
    !savedState ||
    !returnedState ||
    savedState !== returnedState ||
    !code
  ) {
    return responseWithClearedCookie(
      settingsRedirect(request, "?error=invalid_google_oauth"),
    );
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return responseWithClearedCookie(
        NextResponse.redirect(new URL("/sign-in", request.url)),
      );
    }

    const oauthClient = getGoogleOAuthClient();

    const { tokens } = await oauthClient.getToken(code);

    if (!tokens.access_token) {
      throw new Error("Google did not return an access token.");
    }

    oauthClient.setCredentials(tokens);

    const oauth2 = await import("googleapis").then(
      ({ google }) => google.oauth2({ version: "v2", auth: oauthClient }),
    );

    const profile = await oauth2.userinfo.get();

    const googleId = profile.data.id;
    const email = profile.data.email;

    if (!googleId || !email) {
      throw new Error("Unable to identify the Google account.");
    }

    const existing = await prisma.calendarConnection.findFirst({
      where: {
        userId: user.id,
        provider: "GOOGLE",
        providerAccountId: googleId,
      },
      select: {
        id: true,
        refreshTokenEncrypted: true,
      },
    });

    const accessTokenEncrypted = encryptCalendarToken(
      tokens.access_token,
    );

    const refreshTokenEncrypted = tokens.refresh_token
      ? encryptCalendarToken(tokens.refresh_token)
      : existing?.refreshTokenEncrypted ?? null;

    if (!refreshTokenEncrypted) {
      throw new Error(
        "Google did not provide a refresh token. Please reconnect and grant consent.",
      );
    }

    const connectionData = {
      email: email.toLowerCase(),
      accessTokenEncrypted,
      refreshTokenEncrypted,
      accessTokenExpiresAt: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null,
      scope: tokens.scope ?? null,
      calendarId: "primary",
      syncEnabled: true,
    };

    await prisma.calendarConnection.upsert({
      where: {
        userId_provider_providerAccountId: {
          userId: user.id,
          provider: "GOOGLE",
          providerAccountId: googleId,
        },
      },
      create: {
        provider: "GOOGLE",
        providerAccountId: googleId,
        userId: user.id,
        ...connectionData,
      },
      update: connectionData,
    });

    return responseWithClearedCookie(
      settingsRedirect(request, "?connected=google"),
    );
  } catch (error) {
   console.error(
  "Google OAuth callback error:",
  error instanceof Error ? error.stack : error,
);

    return responseWithClearedCookie(
      settingsRedirect(request, "?error=google_connection_failed"),
    );
  }
}