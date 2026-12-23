
"use server";

import { google } from "googleapis";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import {
  decryptCalendarToken,
  encryptCalendarToken,
} from "@/lib/calendar-encryption";
import { getGoogleOAuthClient } from "@/lib/google-oauth";

type CalendarOption = {
  id: string;
  name: string;
  primary: boolean;
  accessRole: string;
};

type CalendarListResult =
  | {
      success: true;
      calendars: CalendarOption[];
      selectedCalendarId: string;
    }
  | {
      success: false;
      error: string;
    };

async function getConnectionCalendars(
  connectionId: string,
  userId: string,
) {
  const connection = await prisma.calendarConnection.findFirst({
    where: {
      id: connectionId,
      userId,
      provider: "GOOGLE",
    },
  });

  if (!connection || !connection.refreshTokenEncrypted) {
    throw new Error("Google Calendar connection not found.");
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

  const calendarApi = google.calendar({
    version: "v3",
    auth: oauthClient,
  });

  const response = await calendarApi.calendarList.list({
    maxResults: 250,
    showHidden: false,
  });

  const calendars: CalendarOption[] = (response.data.items ?? [])
    .filter((calendar) => Boolean(calendar.id))
    .map((calendar) => ({
      id: calendar.id!,
      name: calendar.summary || "Untitled calendar",
      primary: calendar.primary === true,
      accessRole: calendar.accessRole || "reader",
    }));

  const credentials = oauthClient.credentials;

  await prisma.calendarConnection.update({
    where: { id: connection.id },
    data: {
      accessTokenEncrypted: credentials.access_token
        ? encryptCalendarToken(credentials.access_token)
        : connection.accessTokenEncrypted,
      refreshTokenEncrypted: credentials.refresh_token
        ? encryptCalendarToken(credentials.refresh_token)
        : connection.refreshTokenEncrypted,
      accessTokenExpiresAt: credentials.expiry_date
        ? new Date(credentials.expiry_date)
        : connection.accessTokenExpiresAt,
    },
  });

  return {
    calendars,
    selectedCalendarId: connection.calendarId,
  };
}

export async function getGoogleCalendars(
  connectionId: string,
): Promise<CalendarListResult> {
  if (
    typeof connectionId !== "string" ||
    !connectionId ||
    connectionId.length > 100
  ) {
    return {
      success: false,
      error: "Invalid calendar connection.",
    };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false,
        error: "Please sign in again.",
      };
    }

    const result = await getConnectionCalendars(
      connectionId,
      user.id,
    );

    return {
      success: true,
      calendars: result.calendars,
      selectedCalendarId: result.selectedCalendarId,
    };
  } catch (error) {
    console.error("Get Google calendars error:", error);

    return {
      success: false,
      error:
        "Unable to load Google calendars. Please reconnect your Google account if the problem continues.",
    };
  }
}

export async function selectGoogleCalendar(
  connectionId: string,
  calendarId: string,
): Promise<
  { success: true } | { success: false; error: string }
> {
  if (
    typeof connectionId !== "string" ||
    !connectionId ||
    connectionId.length > 100 ||
    typeof calendarId !== "string" ||
    !calendarId ||
    calendarId.length > 500
  ) {
    return {
      success: false,
      error: "Invalid calendar selection.",
    };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false,
        error: "Please sign in again.",
      };
    }

    const result = await getConnectionCalendars(
      connectionId,
      user.id,
    );

    const selectedCalendar = result.calendars.find(
      (calendar) => calendar.id === calendarId,
    );

    if (!selectedCalendar) {
      return {
        success: false,
        error: "This calendar is not available in your Google account.",
      };
    }

    const updated = await prisma.calendarConnection.updateMany({
      where: {
        id: connectionId,
        userId: user.id,
        provider: "GOOGLE",
      },
      data: {
        calendarId,
      },
    });

    if (updated.count === 0) {
      return {
        success: false,
        error: "Calendar connection not found.",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("Select Google calendar error:", error);

    return {
      success: false,
      error: "Unable to save your calendar selection. Please try again.",
    };
  }
}
