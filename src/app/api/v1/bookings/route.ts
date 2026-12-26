import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey } from "@/lib/api-auth";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(100).optional(),
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "REJECTED", "COMPLETED"]).optional(),
});

export async function GET(request: NextRequest) {
  await connection();

  const auth = await authenticateApiKey(request, "read");
  if (!auth.ok) return auth.response;

  const parsed = querySchema.safeParse({
    limit: request.nextUrl.searchParams.get("limit") ?? 25,
    cursor: request.nextUrl.searchParams.get("cursor") ?? undefined,
    status: request.nextUrl.searchParams.get("status") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_QUERY", message: "Invalid pagination parameters." } },
      { status: 400 },
    );
  }

  try {
    const { limit, cursor, status } = parsed.data;

    const bookings = await prisma.booking.findMany({
      where: { hostId: auth.userId, ...(status ? { status } : {}) },
      orderBy: [{ startTime: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: {
        id: true,
        title: true,
        startTime: true,
        endTime: true,
        status: true,
        attendeeName: true,
        attendeeEmail: true,
        attendeeTimeZone: true,
        meetingUrl: true,
        meetingProvider: true,
        location: true,
        eventTypeId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const hasMore = bookings.length > limit;
    const items = hasMore ? bookings.slice(0, limit) : bookings;
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

    return NextResponse.json(
      { data: items, pagination: { limit, nextCursor, hasMore } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Public bookings API error:", error);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Unable to retrieve bookings." } },
      { status: 500 },
    );
  }
}

