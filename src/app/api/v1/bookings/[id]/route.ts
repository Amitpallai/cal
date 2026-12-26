import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey } from "@/lib/api-auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();

  const auth = await authenticateApiKey(request, "read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  if (!id || id.length > 100) {
    return NextResponse.json(
      { error: { code: "INVALID_ID", message: "Invalid booking ID." } },
      { status: 400 },
    );
  }

  try {
    const booking = await prisma.booking.findFirst({
      where: { id, hostId: auth.userId },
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
        bookingAnswers: {
          select: {
            questionLabel: true,
            questionType: true,
            answer: true,
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Booking not found." } },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { data: booking },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Public booking detail API error:", error);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Unable to retrieve booking." } },
      { status: 500 },
    );
  }
}
