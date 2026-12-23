"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const eventTypeSchema = z.object({
  title: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid URL slug"),
  description: z.string().trim().max(500),
  duration: z.number().int().refine(
    (value) => [15, 30, 45, 60].includes(value),
    "Choose a valid meeting duration"
  ),
});

export async function createEventType(input: unknown) {
  const parsed = eventTypeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid event details.",
    };
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false,
        error: "Please sign in before creating an event.",
      };
    }

    await prisma.$transaction(async (tx) => {
      let defaultSchedule = await tx.schedule.findFirst({
        where: { userId: user.id, isDefault: true },
      });

      if (!defaultSchedule) {
        defaultSchedule = await tx.schedule.create({
          data: {
            name: "Default",
            isDefault: true,
            userId: user.id,
          },
        });
      }

      await tx.eventType.create({
        data: {
          ...parsed.data,
          userId: user.id,
          scheduleId: defaultSchedule.id,
        },
      });
    });

    revalidatePath("/event-types");
    revalidatePath("/schedules");

    return { success: true };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "You already have an event with this URL slug.",
      };
    }

    console.error("Create event type failed:", error);

    return {
      success: false,
      error: "Something went wrong while creating your event.",
    };
  }
}