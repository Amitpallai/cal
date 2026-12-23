
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const query = request.nextUrl.searchParams.get("q")?.trim();

    if (!query || query.length < 2) {
      return NextResponse.json({ results: [] });
    }

    if (query.length > 100) {
      return NextResponse.json(
        { error: "Search query is too long." },
        { status: 400 }
      );
    }

    const contains = {
      contains: query,
      mode: "insensitive" as const,
    };

    const [eventTypes, bookings, schedules] = await Promise.all([
      prisma.eventType.findMany({
        where: {
          userId: user.id,
          OR: [
            { title: contains },
            { slug: contains },
            { description: contains },
          ],
        },
        select: {
          id: true,
          title: true,
          slug: true,
          isActive: true,
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
      }),

      prisma.booking.findMany({
        where: {
          hostId: user.id,
          OR: [
            { title: contains },
            { attendeeName: contains },
            { attendeeEmail: contains },
          ],
        },
        select: {
          id: true,
          title: true,
          attendeeName: true,
          attendeeEmail: true,
          startTime: true,
          status: true,
          eventType: {
            select: { title: true },
          },
        },
        take: 7,
        orderBy: { startTime: "desc" },
      }),

      prisma.schedule.findMany({
        where: {
          userId: user.id,
          name: contains,
        },
        select: {
          id: true,
          name: true,
          isDefault: true,
        },
        take: 3,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const results = [
      ...eventTypes.map((event) => ({
        id: event.id,
        type: "event" as const,
        title: event.title,
        subtitle: `/${user.username}/${event.slug}`,
        href: `/event-types/${event.id}/settings`,
        active: event.isActive,
      })),

      ...bookings.map((booking) => ({
        id: booking.id,
        type: "booking" as const,
        title: booking.attendeeName,
        subtitle: `${booking.eventType.title} · ${booking.attendeeEmail}`,
        href: `/bookings/${booking.id}`,
        status: booking.status,
        date: booking.startTime.toISOString(),
      })),

      ...schedules.map((schedule) => ({
        id: schedule.id,
        type: "schedule" as const,
        title: schedule.name,
        subtitle: schedule.isDefault
          ? "Default schedule"
          : "Availability schedule",
        href: "/schedules",
      })),
    ];

    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("Dashboard search error:", error);

    return NextResponse.json(
      { error: "Unable to search right now." },
      { status: 500 }
    );
  }
}
