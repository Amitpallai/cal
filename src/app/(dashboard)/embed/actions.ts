"use server";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

export async function getEmbedEventTypes() {
  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const eventTypes = await prisma.eventType.findMany({
      where: {
        userId: user.id,
        isActive: true,
      },
      select: {
        id: true,
        title: true,
        slug: true,
      },
      orderBy: { title: "asc" },
    });

    return {
      success: true as const,
      username: user.username,
      eventTypes,
    };
  } catch (error) {
    console.error("getEmbedEventTypes error:", error);
    return {
      success: false as const,
      error: "Could not load event types.",
    };
  }
}
