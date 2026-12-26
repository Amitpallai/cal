import { prisma } from "@/lib/prisma";
import {
  decryptCalendarToken,
  encryptCalendarToken,
} from "@/lib/calendar-encryption";
import { refreshZoomAccessToken } from "@/lib/zoom-oauth";

const ZOOM_API_URL = "https://api.zoom.us/v2";

async function getZoomAccessToken(hostId: string): Promise<string> {
  const connection = await prisma.zoomConnection.findUnique({
    where: { userId: hostId },
  });

  if (!connection) {
    throw new Error("The booking host has not connected Zoom.");
  }

  const expiresSoon =
    !connection.accessTokenExpiresAt ||
    connection.accessTokenExpiresAt.getTime() < Date.now() + 60_000;

  if (!expiresSoon) {
    return decryptCalendarToken(connection.accessTokenEncrypted);
  }

  const oldRefreshToken = decryptCalendarToken(
    connection.refreshTokenEncrypted,
  );

  const tokens = await refreshZoomAccessToken(oldRefreshToken);

  if (!tokens.access_token || !tokens.refresh_token) {
    throw new Error("Zoom token refresh returned incomplete tokens.");
  }

  await prisma.zoomConnection.update({
    where: { userId: hostId },
    data: {
      accessTokenEncrypted: encryptCalendarToken(tokens.access_token),
      refreshTokenEncrypted: encryptCalendarToken(tokens.refresh_token),
      accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      scope: tokens.scope ?? connection.scope,
    },
  });

  return tokens.access_token;
}

async function zoomRequest(
  accessToken: string,
  path: string,
  method: string,
  body?: Record<string, unknown>,
) {
  const response = await fetch(`${ZOOM_API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("Zoom API error:", response.status, details);
    throw new Error(`Zoom API request failed: ${response.status}`);
  }

  if (response.status === 204) return null;

  return response.json();
}

export async function createZoomMeetingForBooking(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      host: {
        select: {
          id: true,
        },
      },
    },
  });

  if (!booking) {
    throw new Error("Booking not found.");
  }

  if (booking.meetingProvider !== "ZOOM") {
    throw new Error("This booking does not use Zoom.");
  }

  if (booking.zoomMeetingId && booking.meetingUrl) {
    return { meetingUrl: booking.meetingUrl };
  }

  const accessToken = await getZoomAccessToken(booking.host.id);

  const duration = Math.max(
    1,
    Math.round(
      (booking.endTime.getTime() - booking.startTime.getTime()) / 60_000,
    ),
  );

  const meeting = (await zoomRequest(
    accessToken,
    "/users/me/meetings",
    "POST",
    {
      topic: booking.title,
      type: 2,
      start_time: booking.startTime.toISOString(),
      duration,
      timezone: "UTC",
      agenda: `Meeting with ${booking.attendeeName}`,
      settings: {
        waiting_room: true,
        join_before_host: false,
        approval_type: 2,
      },
    },
  )) as {
    id: number | string;
    join_url: string;
  };

  if (!meeting?.id || !meeting.join_url) {
    throw new Error("Zoom did not return a meeting ID and join URL.");
  }

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      zoomMeetingId: String(meeting.id),
      meetingUrl: meeting.join_url,
    },
  });

  return { meetingUrl: meeting.join_url };
}

export async function updateZoomMeetingForBooking(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      host: {
        select: {
          id: true,
        },
      },
    },
  });

  if (!booking || !booking.zoomMeetingId) {
    return createZoomMeetingForBooking(bookingId);
  }

  const accessToken = await getZoomAccessToken(booking.host.id);

  const duration = Math.max(
    1,
    Math.round(
      (booking.endTime.getTime() - booking.startTime.getTime()) / 60_000,
    ),
  );

  await zoomRequest(
    accessToken,
    `/meetings/${encodeURIComponent(booking.zoomMeetingId)}`,
    "PATCH",
    {
      topic: booking.title,
      start_time: booking.startTime.toISOString(),
      duration,
      timezone: "UTC",
    },
  );

  return { meetingUrl: booking.meetingUrl };
}

export async function deleteZoomMeetingForBooking(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      zoomMeetingId: true,
      hostId: true,
    },
  });

  if (!booking?.zoomMeetingId) return;

  const accessToken = await getZoomAccessToken(booking.hostId);

  await zoomRequest(
    accessToken,
    `/meetings/${encodeURIComponent(booking.zoomMeetingId)}`,
    "DELETE",
  );

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      zoomMeetingId: null,
      meetingUrl: null,
    },
  });
}
