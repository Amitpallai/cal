
import { connection } from "next/server";
import { NextResponse } from "next/server";

import { getTeamAvailableSlots } from "@/lib/team-availability";

export async function GET(request: Request) {
  await connection();

  try {
    const params = new URL(request.url).searchParams;

    const teamSlug = params.get("teamSlug")?.trim() ?? "";
    const eventSlug = params.get("eventSlug")?.trim() ?? "";
    const requestedDays = Number(params.get("days") ?? "30");

    if (
      !teamSlug ||
      !eventSlug ||
      teamSlug.length > 80 ||
      eventSlug.length > 80 ||
      !Number.isInteger(requestedDays) ||
      requestedDays < 1 ||
      requestedDays > 90
    ) {
      return NextResponse.json(
        { error: "Invalid availability request." },
        { status: 400 },
      );
    }

    const slots = await getTeamAvailableSlots({
      teamSlug,
      eventSlug,
      days: requestedDays,
    });

    return NextResponse.json(
      { slots },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    console.error("Team availability API failed:", error);

    return NextResponse.json(
      { error: "Unable to load team availability." },
      { status: 500 },
    );
  }
}
