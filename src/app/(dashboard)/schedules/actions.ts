
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const scheduleNameSchema = z.object({
  name: z.string().trim().min(1, "Schedule name is required.").max(50),
});

async function getCurrentDbUser() {
  return getOrCreateDbUser();
}

async function ensureDefaultSchedule(userId: string) {
  const existing = await prisma.schedule.findFirst({
    where: { userId, isDefault: true },
  });

  if (existing) return existing;

  return prisma.schedule.create({
    data: {
      name: "Default",
      isDefault: true,
      userId,
    },
  });
}

function refreshSchedulePages() {
  revalidatePath("/schedules");
  revalidatePath("/availability");
  revalidatePath("/event-types");
  revalidatePath("/dashboard");
}

export async function getSchedules() {
  try {
    const user = await getCurrentDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    await ensureDefaultSchedule(user.id);

    const schedules = await prisma.schedule.findMany({
      where: { userId: user.id },
      orderBy: [
        { isDefault: "desc" },
        { createdAt: "asc" },
      ],
      include: {
        _count: {
          select: {
            availability: true,
            eventTypes: true,
          },
        },
      },
    });

    return { success: true as const, schedules };
  } catch (error) {
    console.error("getSchedules error:", error);
    return {
      success: false as const,
      error: "Could not load schedules.",
    };
  }
}

export async function createSchedule(input: unknown) {
  try {
    const parsed = scheduleNameSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid schedule name.",
      };
    }

    const user = await getCurrentDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    await ensureDefaultSchedule(user.id);

    const schedule = await prisma.schedule.create({
      data: {
        name: parsed.data.name,
        userId: user.id,
        isDefault: false,
      },
    });

    refreshSchedulePages();

    return { success: true as const, schedule };
  } catch (error) {
    console.error("createSchedule error:", error);

    return {
      success: false as const,
      error: "Could not create schedule. This name may already exist.",
    };
  }
}

export async function renameSchedule(
  scheduleId: string,
  input: unknown
) {
  try {
    const parsed = scheduleNameSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid schedule name.",
      };
    }

    const user = await getCurrentDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const existing = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        userId: user.id,
      },
    });

    if (!existing) {
      return {
        success: false as const,
        error: "Schedule not found.",
      };
    }

    const schedule = await prisma.schedule.update({
      where: { id: existing.id },
      data: { name: parsed.data.name },
    });

    refreshSchedulePages();

    return { success: true as const, schedule };
  } catch (error) {
    console.error("renameSchedule error:", error);

    return {
      success: false as const,
      error: "Could not rename schedule. This name may already exist.",
    };
  }
}

export async function duplicateSchedule(
  scheduleId: string,
  input: unknown
) {
  try {
    const parsed = scheduleNameSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid schedule name.",
      };
    }

    const user = await getCurrentDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const source = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        userId: user.id,
      },
      include: {
        availability: true,
      },
    });

    if (!source) {
      return {
        success: false as const,
        error: "Source schedule not found.",
      };
    }

    const schedule = await prisma.$transaction(async (tx) => {
      const newSchedule = await tx.schedule.create({
        data: {
          name: parsed.data.name,
          userId: user.id,
          isDefault: false,
        },
      });

      if (source.availability.length > 0) {
        await tx.availability.createMany({
          data: source.availability.map((slot) => ({
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            isActive: slot.isActive,
            userId: user.id,
            scheduleId: newSchedule.id,
          })),
        });
      }

      return newSchedule;
    });

    refreshSchedulePages();

    return { success: true as const, schedule };
  } catch (error) {
    console.error("duplicateSchedule error:", error);

    return {
      success: false as const,
      error: "Could not duplicate schedule. This name may already exist.",
    };
  }
}

export async function setDefaultSchedule(scheduleId: string) {
  try {
    const user = await getCurrentDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        userId: user.id,
      },
    });

    if (!schedule) {
      return {
        success: false as const,
        error: "Schedule not found.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.schedule.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });

      await tx.schedule.update({
        where: { id: schedule.id },
        data: { isDefault: true },
      });
    });

    refreshSchedulePages();

    return { success: true as const };
  } catch (error) {
    console.error("setDefaultSchedule error:", error);

    return {
      success: false as const,
      error: "Could not change the default schedule.",
    };
  }
}

export async function deleteSchedule(scheduleId: string) {
  try {
    const user = await getCurrentDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    await prisma.$transaction(async (tx) => {
      const schedule = await tx.schedule.findFirst({
        where: {
          id: scheduleId,
          userId: user.id,
        },
      });

      if (!schedule) {
        throw new Error("Schedule not found.");
      }

      if (schedule.isDefault) {
        throw new Error("The default schedule cannot be deleted.");
      }

      let defaultSchedule = await tx.schedule.findFirst({
        where: {
          userId: user.id,
          isDefault: true,
        },
      });

      if (!defaultSchedule) {
        defaultSchedule = await tx.schedule.create({
          data: {
            name: "Default",
            userId: user.id,
            isDefault: true,
          },
        });
      }

      // Keep existing event types connected to a valid schedule.
      await tx.eventType.updateMany({
        where: {
          userId: user.id,
          scheduleId: schedule.id,
        },
        data: {
          scheduleId: defaultSchedule.id,
        },
      });

      // The schedule's availability is deleted by the database cascade.
      await tx.schedule.delete({
        where: { id: schedule.id },
      });
    });

    refreshSchedulePages();

    return { success: true as const };
  } catch (error) {
    console.error("deleteSchedule error:", error);

    return {
      success: false as const,
      error:
        error instanceof Error
          ? error.message
          : "Could not delete schedule.",
    };
  }
}
