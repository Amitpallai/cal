
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const connectionIdSchema = z.string().min(1).max(100);

export async function disconnectGoogleCalendar(connectionId: string) {
  const parsed = connectionIdSchema.safeParse(connectionId);

  if (!parsed.success) {
    return { success: false, error: "Invalid calendar connection." };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const result = await prisma.calendarConnection.deleteMany({
      where: {
        id: parsed.data,
        userId: user.id,
        provider: "GOOGLE",
      },
    });

    if (result.count === 0) {
      return { success: false, error: "Calendar connection not found." };
    }

    revalidatePath("/settings/calendar");
    return { success: true };
  } catch (error) {
    console.error("Disconnect calendar error:", error);
    return { success: false, error: "Unable to disconnect this calendar." };
  }
}

const toggleSchema = z.object({
  connectionId: z.string().min(1).max(100),
  enabled: z.boolean(),
});

export async function setGoogleCalendarSync(
  connectionId: string,
  enabled: boolean,
) {
  const parsed = toggleSchema.safeParse({ connectionId, enabled });

  if (!parsed.success) {
    return { success: false, error: "Invalid calendar settings." };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const result = await prisma.calendarConnection.updateMany({
      where: {
        id: parsed.data.connectionId,
        userId: user.id,
        provider: "GOOGLE",
      },
      data: {
        syncEnabled: parsed.data.enabled,
        ...(parsed.data.enabled
          ? {
              syncStatus: "UNKNOWN",
              lastSyncError: null,
            }
          : {}),
      },
    });

    if (result.count === 0) {
      return { success: false, error: "Calendar connection not found." };
    }

    revalidatePath("/settings/calendar");
    return { success: true };
  } catch (error) {
    console.error("Update calendar settings error:", error);
    return { success: false, error: "Unable to update calendar settings." };
  }
}

export async function disconnectZoom() {
  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in again." };
    }

    const result = await prisma.zoomConnection.deleteMany({
      where: {
        userId: user.id,
      },
    });

    if (result.count === 0) {
      return { success: false, error: "Zoom connection not found." };
    }

    revalidatePath("/settings/calendar");
    return { success: true };
  } catch (error) {
    console.error("Disconnect Zoom error:", error);
    return {
      success: false,
      error: "Unable to disconnect Zoom.",
    };
  }
}

