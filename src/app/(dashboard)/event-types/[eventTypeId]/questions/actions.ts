
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const questionSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(2).max(200),
  description: z.string().trim().max(300).optional().default(""),
  type: z.enum(["TEXT", "TEXTAREA", "SELECT"]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
});

const saveQuestionsSchema = z.object({
  eventTypeId: z.string().min(1),
  questions: z.array(questionSchema).max(20),
});

export async function saveEventQuestions(input: unknown) {
  const parsed = saveQuestionsSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid question details.",
    };
  }

  const { eventTypeId, questions } = parsed.data;

  const ids = questions
    .map((question) => question.id)
    .filter((id): id is string => Boolean(id));

  if (new Set(ids).size !== ids.length) {
    return { success: false, error: "Duplicate question detected." };
  }

  for (const question of questions) {
    if (question.type === "SELECT") {
      const options = question.options
        .map((option) => option.trim())
        .filter(Boolean);

      if (options.length < 2) {
        return {
          success: false,
          error: `Add at least two options to "${question.label}".`,
        };
      }

      if (
        new Set(options.map((option) => option.toLowerCase())).size !==
        options.length
      ) {
        return {
          success: false,
          error: `Remove duplicate options from "${question.label}".`,
        };
      }
    }
  }

  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false, error: "Please sign in first." };
    }

    const event = await prisma.eventType.findFirst({
      where: {
        id: eventTypeId,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!event) {
      return { success: false, error: "Event type not found." };
    }

    await prisma.$transaction(async (tx) => {
      if (ids.length > 0) {
        const existing = await tx.eventQuestion.findMany({
          where: {
            id: { in: ids },
            eventTypeId,
          },
          select: { id: true },
        });

        if (existing.length !== ids.length) {
          throw new Error("One or more questions do not belong to this event.");
        }
      }

      await tx.eventQuestion.deleteMany({
        where: {
          eventTypeId,
          ...(ids.length > 0 ? { id: { notIn: ids } } : {}),
        },
      });

      for (const [index, question] of questions.entries()) {
        const data = {
          label: question.label,
          description: question.description || null,
          type: question.type,
          required: question.required,
          options:
            question.type === "SELECT"
              ? JSON.stringify(
                  question.options.map((option) => option.trim()).filter(Boolean),
                )
              : null,
          sortOrder: index,
          isActive: true,
        };

        if (question.id) {
          await tx.eventQuestion.update({
            where: { id: question.id },
            data,
          });
        } else {
          await tx.eventQuestion.create({
            data: {
              ...data,
              eventTypeId,
            },
          });
        }
      }
    });

    revalidatePath(`/event-types/${eventTypeId}/questions`);
    revalidatePath("/event-types");

    return { success: true };
  } catch (error) {
    console.error("Save event questions failed:", error);

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to save your questions.",
    };
  }
}
