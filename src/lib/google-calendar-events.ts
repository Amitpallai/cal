
import { createHash } from "node:crypto";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import {
  decryptCalendarToken,
  encryptCalendarToken,
} from "@/lib/calendar-encryption";
import { getGoogleOAuthClient } from "@/lib/google-oauth";

function getGoogleEventId(bookingId: string, connectionId: string) {
  return (
    "b" +
    createHash("sha256")
      .update(`${bookingId}:${connectionId}`)
      .digest("hex")
  );
}

function extractMeetUrl(event: {
  hangoutLink?: string | null;
  conferenceData?: {
    entryPoints?: Array<{
      entryPointType?: string | null;
      uri?: string | null;
    }> | null;
  } | null;
}) {
  return (
    event.hangoutLink ||
    event.conferenceData?.entryPoints?.find(
      (entry) =>
        entry.entryPointType === "video" &&
        typeof entry.uri === "string",
    )?.uri ||
    null
  );
}

async function getAuthorizedCalendar(connection: {
  id: string;
  calendarId: string;
  accessTokenEncrypted: string | null;
  refreshTokenEncrypted: string | null;
  accessTokenExpiresAt: Date | null;
}) {
  if (!connection.refreshTokenEncrypted) {
    throw new Error("Google refresh token is unavailable.");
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

  return { oauthClient, calendarApi };
}

async function saveRefreshedTokens(
  connectionId: string,
  oauthClient: ReturnType<typeof getGoogleOAuthClient>,
) {
  const credentials = oauthClient.credentials;

  if (!credentials.access_token && !credentials.refresh_token) {
    return;
  }

  await prisma.calendarConnection.update({
    where: { id: connectionId },
    data: {
      ...(credentials.access_token && {
        accessTokenEncrypted: encryptCalendarToken(
          credentials.access_token,
        ),
      }),
      ...(credentials.refresh_token && {
        refreshTokenEncrypted: encryptCalendarToken(
          credentials.refresh_token,
        ),
      }),
      ...(credentials.expiry_date && {
        accessTokenExpiresAt: new Date(credentials.expiry_date),
      }),
    },
  });
}

async function findMeetUrl(
  calendarApi: ReturnType<typeof google.calendar>,
  calendarId: string,
  eventId: string,
) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    const response = await calendarApi.events.get({
      calendarId,
      eventId,
    });

    const url = extractMeetUrl(response.data);

    if (url) return url;
  }

  return null;
}

export async function syncConfirmedBookingToGoogle(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      eventType: {
        select: {
          title: true,
        },
      },
      host: {
        select: {
          id: true,
          timezone: true,
          calendarConnections: {
            where: {
              provider: "GOOGLE",
              syncEnabled: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
      teamHosts: {
        include: {
          user: {
            select: {
              id: true,
              timezone: true,
              calendarConnections: {
                where: {
                  provider: "GOOGLE",
                  syncEnabled: true,
                },
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
    },
  });

  if (!booking || !["PENDING", "CONFIRMED"].includes(booking.status)) {
    return { synced: 0, failed: 0 };
  }

  // Collect the primary host and every additional collective host.
  const participants = [
    {
      id: booking.host.id,
      timezone: booking.host.timezone || "UTC",
      connections: booking.host.calendarConnections,
    },
    ...booking.teamHosts.map(({ user }) => ({
      id: user.id,
      timezone: user.timezone || "UTC",
      connections: user.calendarConnections,
    })),
  ];

  // Avoid duplicate calendars if a user appears more than once.
  const uniqueParticipants = [
    ...new Map(
      participants.map((participant) => [
        participant.id,
        participant,
      ]),
    ).values(),
  ];

  const calendarTargets = uniqueParticipants.flatMap((participant) =>
    participant.connections.map((connection) => ({
      connection,
      timezone: participant.timezone,
      userId: participant.id,
    })),
  );

  let synced = 0;
  let failed = 0;
  let meetingUrl = booking.meetingUrl;

  const wantsGoogleMeet = booking.meetingProvider === "GOOGLE_MEET";

  // Only one calendar creates the shared Meet conference.
  const meetConnectionId = calendarTargets[0]?.connection.id;

  for (const target of calendarTargets) {
    const { connection, timezone } = target;

    try {
      const { oauthClient, calendarApi } =
        await getAuthorizedCalendar(connection);

      const providerEventId = getGoogleEventId(
        booking.id,
        connection.id,
      );

      const existing = await prisma.calendarEventSync.findUnique({
        where: {
          bookingId_calendarConnectionId: {
            bookingId: booking.id,
            calendarConnectionId: connection.id,
          },
        },
      });

      const shouldCreateMeet =
        wantsGoogleMeet &&
        !meetingUrl &&
        connection.id === meetConnectionId;

      const event = {
        id: providerEventId,
        summary: `${booking.eventType.title} – ${booking.attendeeName}`,
        description: [
          `Attendee: ${booking.attendeeName}`,
          `Email: ${booking.attendeeEmail}`,
          booking.notes ? `Notes: ${booking.notes}` : "",
          meetingUrl ? `Meeting link: ${meetingUrl}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
        start: {
          dateTime: booking.startTime.toISOString(),
          timeZone: timezone,
        },
        end: {
          dateTime: booking.endTime.toISOString(),
          timeZone: timezone,
        },
        ...(shouldCreateMeet && {
          conferenceData: {
            createRequest: {
              requestId: providerEventId,
              conferenceSolutionKey: {
                type: "hangoutsMeet",
              },
            },
          },
        }),
      };

      const calendarId = existing?.calendarId ?? connection.calendarId;

      let response;

      if (existing) {
        response = await calendarApi.events.patch({
          calendarId,
          eventId: existing.providerEventId,
          requestBody: event,
          conferenceDataVersion: 1,
          sendUpdates: "none",
        });
      } else {
        try {
          response = await calendarApi.events.insert({
            calendarId,
            requestBody: event,
            conferenceDataVersion: 1,
            sendUpdates: "none",
          });
        } catch (error: unknown) {
          const status = (error as { code?: number }).code;

          if (status !== 409) throw error;

          response = await calendarApi.events.patch({
            calendarId,
            eventId: providerEventId,
            requestBody: event,
            conferenceDataVersion: 1,
            sendUpdates: "none",
          });
        }

        await prisma.calendarEventSync.upsert({
          where: {
            bookingId_calendarConnectionId: {
              bookingId: booking.id,
              calendarConnectionId: connection.id,
            },
          },
          create: {
            bookingId: booking.id,
            calendarConnectionId: connection.id,
            calendarId,
            providerEventId,
          },
          update: {
            calendarId,
            providerEventId,
          },
        });
      }

      if (shouldCreateMeet) {
        meetingUrl = extractMeetUrl(response.data);

        if (!meetingUrl) {
          meetingUrl = await findMeetUrl(
            calendarApi,
            calendarId,
            providerEventId,
          );
        }
      }

      if (meetingUrl && meetingUrl !== booking.meetingUrl) {
        await prisma.booking.update({
          where: { id: booking.id },
          data: { meetingUrl },
        });
      }

      await saveRefreshedTokens(connection.id, oauthClient);

      synced++;
    } catch (error) {
      failed++;

      console.error("Google event sync failed:", {
        bookingId,
        connectionId: connection.id,
        userId: target.userId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return {
    synced,
    failed,
    meetingUrl,
  };
}

export async function deleteBookingGoogleCalendarEvents(bookingId: string) {
  const mappings = await prisma.calendarEventSync.findMany({
    where: { bookingId },
    include: {
      calendarConnection: true,
    },
  });

  let deleted = 0;
  let failed = 0;

  for (const mapping of mappings) {
    try {
      const { oauthClient, calendarApi } = await getAuthorizedCalendar(
        mapping.calendarConnection,
      );

      try {
        await calendarApi.events.delete({
          calendarId: mapping.calendarId,
          eventId: mapping.providerEventId,
          sendUpdates: "none",
        });
      } catch (error: unknown) {
        const status = (error as { code?: number }).code;

        if (status !== 404 && status !== 410) {
          throw error;
        }
      }

      await prisma.calendarEventSync.delete({
        where: { id: mapping.id },
      });

      await saveRefreshedTokens(
        mapping.calendarConnectionId,
        oauthClient,
      );

      deleted++;
    } catch (error) {
      failed++;

      console.error("Google event deletion failed:", {
        bookingId,
        connectionId: mapping.calendarConnectionId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return { deleted, failed };
}
