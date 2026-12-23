
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { decryptCalendarToken, encryptCalendarToken } from "@/lib/calendar-encryption";
import { getGoogleOAuthClient } from "../lib/google-oauth";

export type BusyInterval = {
  start: Date;
  end: Date;
};

export async function getGoogleCalendarBusyTimes(
  userId: string,
  start: Date,
  end: Date,
): Promise<BusyInterval[]> {
  const connections = await prisma.calendarConnection.findMany({
    where: {
      userId,
      provider: "GOOGLE",
      syncEnabled: true,
    },
  });

  const allBusyTimes: BusyInterval[] = [];

  for (const connection of connections) {
    if (!connection.refreshTokenEncrypted) continue;

    const oauthClient = getGoogleOAuthClient();

    oauthClient.setCredentials({
      refresh_token: decryptCalendarToken(
        connection.refreshTokenEncrypted,
      ),
      access_token: connection.accessTokenEncrypted
        ? decryptCalendarToken(connection.accessTokenEncrypted)
        : undefined,
      expiry_date: connection.accessTokenExpiresAt?.getTime(),
    });

    const calendar = google.calendar({
      version: "v3",
      auth: oauthClient,
    });

    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        items: [{ id: connection.calendarId }],
      },
    });

    const busy =
      response.data.calendars?.[connection.calendarId]?.busy ?? [];

    for (const interval of busy) {
      if (!interval.start || !interval.end) continue;

      allBusyTimes.push({
        start: new Date(interval.start),
        end: new Date(interval.end),
      });
    }

    // Persist refreshed credentials when Google refreshes the access token.
    const credentials = oauthClient.credentials;

    if (credentials.access_token) {
      await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: {
          accessTokenEncrypted: encryptCalendarToken(
            credentials.access_token,
          ),
          accessTokenExpiresAt: credentials.expiry_date
            ? new Date(credentials.expiry_date)
            : null,
        },
      });
    }
  }

  return allBusyTimes;
}
