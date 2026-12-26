"use server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type FormField = {
  id: string;
  label: string;
  type: "TEXT" | "EMAIL" | "SELECT" | "RADIO" | "TEXTAREA";
  required: boolean;
  options?: string[];
};

type RoutingRule = {
  fieldId: string;
  value: string;
  eventTypeId: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseFields(value: Prisma.JsonValue): FormField[] {
  if (!Array.isArray(value)) return [];

  return value.filter((item): item is FormField => {
    if (!isRecord(item)) return false;

    return (
      typeof item.id === "string" &&
      typeof item.label === "string" &&
      item.label.trim().length > 0 &&
      ["TEXT", "EMAIL", "SELECT", "RADIO", "TEXTAREA"].includes(
        String(item.type),
      ) &&
      typeof item.required === "boolean" &&
      (
        (item.type !== "SELECT" && item.type !== "RADIO") ||
        (
          Array.isArray(item.options) &&
          item.options.length >= 2 &&
          item.options.length <= 30 &&
          item.options.every(
            (option) => typeof option === "string" && option.trim().length > 0,
          )
        )
      )
    );
  });
}

function parseRules(value: Prisma.JsonValue): RoutingRule[] {
  if (!Array.isArray(value)) return [];

  return value.filter((item): item is RoutingRule => {
    if (!isRecord(item)) return false;

    return (
      typeof item.fieldId === "string" &&
      typeof item.value === "string" &&
      typeof item.eventTypeId === "string"
    );
  });
}

export async function getPublicRoutingForm(
  username: string,
  slug: string,
) {
  try {
    if (!username || !slug || username.length > 100 || slug.length > 100) {
      return { success: false as const, error: "Form not found." };
    }

    const form = await prisma.routingForm.findFirst({
      where: {
        slug,
        isPublished: true,
        user: { username },
      },
      select: {
        id: true,
        title: true,
        description: true,
        fields: true,
      },
    });

    if (!form) {
      return { success: false as const, error: "Form not found." };
    }

    const fields = parseFields(form.fields);

    if (fields.length === 0) {
      return { success: false as const, error: "This form is not configured correctly." };
    }

    return {
      success: true as const,
      form: {
        id: form.id,
        title: form.title,
        description: form.description,
        fields,
      },
    };
  } catch (error) {
    console.error("getPublicRoutingForm error:", error);
    return { success: false as const, error: "Could not load this form." };
  }
}

export async function submitPublicRoutingForm(
  username: string,
  slug: string,
  rawAnswers: unknown,
) {
  try {
    if (!username || !slug || username.length > 100 || slug.length > 100) {
      return { success: false as const, error: "Invalid form." };
    }

    if (!isRecord(rawAnswers)) {
      return { success: false as const, error: "Please complete the form." };
    }

    const form = await prisma.routingForm.findFirst({
      where: {
        slug,
        isPublished: true,
        user: { username },
      },
      select: {
        id: true,
        userId: true,
        fields: true,
        rules: true,
        fallbackEventTypeId: true,
      },
    });

    if (!form) {
      return { success: false as const, error: "This form is unavailable." };
    }

    const fields = parseFields(form.fields);
    const rules = parseRules(form.rules);

    if (fields.length === 0) {
      return { success: false as const, error: "This form is not configured correctly." };
    }

    const fieldById = new Map(fields.map((field) => [field.id, field]));

    for (const rule of rules) {
      const ruleField = fieldById.get(rule.fieldId);

      if (
        !ruleField ||
        (ruleField.type !== "SELECT" && ruleField.type !== "RADIO") ||
        !ruleField.options?.includes(rule.value)
      ) {
        return {
          success: false as const,
          error: "This form has an invalid routing rule. Please contact the organizer.",
        };
      }
    }

    const answers: Record<string, string> = {};

    for (const field of fields) {
      const rawValue = rawAnswers[field.id];
      const value = typeof rawValue === "string" ? rawValue.trim() : "";

      if (field.required && !value) {
        return {
          success: false as const,
          error: `Please answer "${field.label}".`,
        };
      }

      if (value.length > 2000) {
        return {
          success: false as const,
          error: `Your answer for "${field.label}" is too long.`,
        };
      }

      if (field.type === "EMAIL" && value) {
        const emailSchema = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailSchema.test(value) || value.length > 254) {
          return {
            success: false as const,
            error: "Please enter a valid email address.",
          };
        }
      }

      if (
        (field.type === "SELECT" || field.type === "RADIO") &&
        value &&
        !field.options?.includes(value)
      ) {
        return {
          success: false as const,
          error: `Choose a valid option for "${field.label}".`,
        };
      }

      answers[field.id] = value;
    }

    const matchedRule = rules.find(
      (rule) =>
        (answers[rule.fieldId] ?? "").toLowerCase() ===
        rule.value.trim().toLowerCase(),
    );

    const destinationId =
      matchedRule?.eventTypeId ?? form.fallbackEventTypeId;

    if (!destinationId) {
      return {
        success: false as const,
        error: "No booking option matches your answers. Please contact the organizer.",
      };
    }

    const destination = await prisma.eventType.findFirst({
      where: {
        id: destinationId,
        isActive: true,
        OR: [
          {
            userId: form.userId,
            teamEvent: { is: null },
          },
          {
            teamEvent: {
              is: {
                team: {
                  isActive: true,
                  OR: [
                    { ownerId: form.userId },
                    {
                      members: {
                        some: {
                          userId: form.userId,
                          isActive: true,
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
      select: {
        id: true,
        slug: true,
        user: { select: { username: true } },
        teamEvent: {
          select: {
            team: { select: { slug: true } },
          },
        },
      },
    });

    if (!destination) {
      return {
        success: false as const,
        error: "The selected booking option is no longer available.",
      };
    }

    const bookingUrl = destination.teamEvent?.team
      ? `/team/${destination.teamEvent.team.slug}/${destination.slug}`
      : `/${destination.user.username}/${destination.slug}`;

    const visitorNameField = fields.find(
      (field) =>
        field.type === "TEXT" &&
        /^(name|full name)$/i.test(field.label.trim()),
    );

    const visitorEmailField = fields.find(
      (field) => field.type === "EMAIL",
    );

    await prisma.routingSubmission.create({
      data: {
        formId: form.id,
        answers: answers as Prisma.InputJsonValue,
        visitorName: visitorNameField
          ? answers[visitorNameField.id] || null
          : null,
        visitorEmail: visitorEmailField
          ? answers[visitorEmailField.id] || null
          : null,
        destinationEventTypeId: destination.id,
      },
    });

    return { success: true as const, bookingUrl };
  } catch (error) {
    console.error("submitPublicRoutingForm error:", error);
    return {
      success: false as const,
      error: "Could not submit your answers. Please try again.",
    };
  }
}