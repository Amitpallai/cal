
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
      { slots },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("Availability API error:", error);

    return NextResponse.json(
      { error: "Unable to load availability." },
      { status: 500 },
    );
  }
}
