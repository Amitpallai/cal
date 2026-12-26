import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey } from "@/lib/api-auth";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await authenticateApiKey(request, "read");
  if (!auth.ok) return auth.response;

  try {
    const eventTypes = await prisma.eventType.findMany({
      where: { userId: auth.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        duration: true,
        location: true,
        meetingProvider: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      { data: eventTypes },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Public event types API error:", error);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Unable to retrieve event types." } },
      { status: 500 },
    );
  }
}
