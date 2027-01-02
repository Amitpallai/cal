
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import {
  decryptCalendarToken,
  encryptCalendarToken,
} from "@/lib/calendar-encryption";
import { getGoogleOAuthClient } from "@/lib/google-oauth";

export type BusyInterval = {
  start: Date;
  end: Date;
};

const SYNC_ERROR_MESSAGE =
  "Google Calendar availability check failed. Reconnect your Google Calendar if the problem continues.";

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
    await prisma.calendarConnection.update({
      where: { id: connection.id },
      data: {
        lastSyncAttemptAt: new Date(),
      },
    });

    try {
      if (!connection.refreshTokenEncrypted) {
        throw new Error("Google refresh token is missing.");
      }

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

      const calendarResult =
        response.data.calendars?.[connection.calendarId];

      if (calendarResult?.errors?.length) {
        throw new Error("Google Calendar returned availability errors.");
      }

      const busy = calendarResult?.busy ?? [];

      for (const interval of busy) {
        if (!interval.start || !interval.end) continue;

        allBusyTimes.push({
          start: new Date(interval.start),
          end: new Date(interval.end),
        });
      }

      const credentials = oauthClient.credentials;

      await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: {
          syncStatus: "HEALTHY",
          lastSuccessfulSyncAt: new Date(),
          lastSyncError: null,
          ...(credentials.access_token
            ? {
                accessTokenEncrypted: encryptCalendarToken(
                  credentials.access_token,
                ),
                accessTokenExpiresAt: credentials.expiry_date
                  ? new Date(credentials.expiry_date)
                  : null,
              }
            : {}),
        },
      });
    } catch (error) {
      console.error(
        "Google Calendar availability check failed:",
        connection.id,
        error,
      );

      try {
        await prisma.calendarConnection.update({
          where: { id: connection.id },
          data: {
            syncStatus: "ERROR",
            lastSyncError: SYNC_ERROR_MESSAGE,
          },
        });
      } catch (healthError) {
        console.error(
          "Failed to save Google Calendar sync health:",
          connection.id,
          healthError,
        );
      }

      throw error;
    }
  }

  return allBusyTimes;
}
