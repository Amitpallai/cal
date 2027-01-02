
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { z } from "zod";
import { getAvailableSlots } from "@/lib/availability";

const querySchema = z.object({
  username: z.string().min(1).max(80),
  eventSlug: z.string().min(1).max(80),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export async function GET(request: NextRequest) {
  await connection();

  try {
    const searchParams = request.nextUrl.searchParams;

    const parsed = querySchema.safeParse({
      username: searchParams.get("username"),
      eventSlug: searchParams.get("eventSlug"),
      days: searchParams.get("days") ?? 30,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid availability request." },
        { status: 400 },
      );
    }

    const { username, eventSlug, days } = parsed.data;

    const slots = await getAvailableSlots({
      username,
      eventSlug,
      days,
    });

    return NextResponse.json(
      {
        slots,
        diagnostics: {
          status: slots.length > 0 ? "available" : "no_slots",
          message:
            slots.length > 0
              ? "Available booking times were found."
              : "No booking times are currently available.",
        },
      },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error("Availability API error:", error);

    if (
      error instanceof Error &&
      error.name === "AvailabilityCalendarError"
    ) {
      return NextResponse.json(
        {
          slots: [],
          diagnostics: {
            status: "calendar_error",
            message:
              "Calendar availability could not be checked. Please try again later.",
          },
          error: "Calendar integration unavailable.",
        },
        {
          status: 503,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    return NextResponse.json(
      { error: "Unable to load availability." },
      { status: 500 },
    );
  }
}
