
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must contain at least 3 characters.")
    .max(30, "Username cannot exceed 30 characters.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and single hyphens only.",
    ),
  timezone: z.string().min(1, "Select a timezone."),
});

function isValidTimeZone(timezone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export async function updateProfileSettings(
  username: string,
  timezone: string,
) {
  const user = await getOrCreateDbUser();

  if (!user) {
    return { success: false, error: "Please sign in again." };
  }

  const parsed = profileSchema.safeParse({ username, timezone });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid profile details.",
    };
  }

  if (!isValidTimeZone(parsed.data.timezone)) {
    return { success: false, error: "Please select a valid timezone." };
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        username: parsed.data.username,
        timezone: parsed.data.timezone,
      },
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    revalidatePath("/availability");
    revalidatePath("/calendar");
    revalidatePath("/bookings");
    revalidatePath(`/${user.username}`);
    revalidatePath(`/${parsed.data.username}`);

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
        error: "This username is already taken. Please choose another.",
      };
    }

    console.error("Profile update failed:", error);

    return {
      success: false,
      error: "Unable to update your profile. Please try again.",
    };
  }
}
