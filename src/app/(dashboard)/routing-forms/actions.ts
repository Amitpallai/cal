"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

const fieldSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  type: z.enum(["TEXT", "EMAIL", "SELECT", "RADIO", "TEXTAREA"]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
});

const ruleSchema = z.object({
  fieldId: z.string().min(1).max(80),
  value: z.string().max(500),
  eventTypeId: z.string().min(1).max(100),
});

const formSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  slug: z.string().trim().toLowerCase()
    .min(3).max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  fields: z.array(fieldSchema).min(1).max(20),
  rules: z.array(ruleSchema).max(50),
  fallbackEventTypeId: z.string().max(100).nullable().optional(),
});

async function currentUser() {
  return getOrCreateDbUser();
}

async function allowedDestinations(userId: string) {
  const [personalEvents, teams] = await Promise.all([
    prisma.eventType.findMany({
      where: { userId, isActive: true, teamEvent: { is: null } },
      select: {
        id: true,
        title: true,
        slug: true,
        user: { select: { username: true } },
      },
      orderBy: { title: "asc" },
    }),
    prisma.team.findMany({
      where: {
        isActive: true,
        OR: [
          { ownerId: userId },
          { members: { some: { userId, isActive: true } } },
        ],
      },
      select: {
        slug: true,
        teamEvents: {
          where: { eventType: { isActive: true } },
          select: {
            eventType: {
              select: { id: true, title: true, slug: true },
            },
          },
        },
      },
    }),
  ]);

  return [
    ...personalEvents.map((event) => ({
      id: event.id,
      title: event.title,
      url: `/${event.user.username}/${event.slug}`,
      kind: "Personal" as const,
    })),
    ...teams.flatMap((team) =>
      team.teamEvents.map(({ eventType }) => ({
        id: eventType.id,
        title: eventType.title,
        url: `/team/${team.slug}/${eventType.slug}`,
        kind: "Team" as const,
      })),
    ),
  ];
}

function refreshPages(username?: string) {
  revalidatePath("/routing-forms");
  if (username) revalidatePath(`/forms/${username}`);
}

export async function getRoutingFormData() {
  try {
    const user = await currentUser();
    if (!user) return { success: false as const, error: "Please sign in." };

    const [forms, destinations] = await Promise.all([
      prisma.routingForm.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          slug: true,
          isPublished: true,
          fields: true,
          rules: true,
          fallbackEventTypeId: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { submissions: true } },
        },
      }),
      allowedDestinations(user.id),
    ]);

    return { success: true as const, username: user.username, forms, destinations };
  } catch (error) {
    console.error("getRoutingFormData error:", error);
    return { success: false as const, error: "Could not load routing forms." };
  }
}

export async function createRoutingForm(input: unknown) {
  try {
    const parsed = formSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid form.",
      };
    }

    const user = await currentUser();
    if (!user) return { success: false as const, error: "Please sign in." };

    const { fields, rules, fallbackEventTypeId } = parsed.data;
    const fieldIds = new Set(fields.map((field) => field.id));

    if (fieldIds.size !== fields.length) {
      return { success: false as const, error: "Each question needs a unique ID." };
    }

    for (const field of fields) {
      if (
        (field.type === "SELECT" || field.type === "RADIO") &&
        (!field.options || field.options.length < 2)
      ) {
        return {
          success: false as const,
          error: `Add at least two options for "${field.label}".`,
        };
      }
    }

    if (rules.some((rule) => !fieldIds.has(rule.fieldId))) {
      return { success: false as const, error: "A routing rule references an unknown question." };
    }

    const destinations = await allowedDestinations(user.id);
    const destinationIds = new Set(destinations.map((item) => item.id));

    if (
      rules.some((rule) => !destinationIds.has(rule.eventTypeId)) ||
      (fallbackEventTypeId && !destinationIds.has(fallbackEventTypeId))
    ) {
      return {
        success: false as const,
        error: "Choose only event types you own or can manage through your team.",
      };
    }

    const form = await prisma.routingForm.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        slug: parsed.data.slug,
        fields: fields as unknown as Prisma.InputJsonValue,
        rules: rules as unknown as Prisma.InputJsonValue,
        fallbackEventTypeId: fallbackEventTypeId || null,
        userId: user.id,
      },
      select: { id: true, title: true, slug: true },
    });

    refreshPages(user.username);
    return { success: true as const, form };
  } catch (error) {
    console.error("createRoutingForm error:", error);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { success: false as const, error: "You already have a form with that URL slug." };
    }
    return { success: false as const, error: "Could not create the routing form." };
  }
}

export async function updateRoutingForm(formId: string, input: unknown) {
  try {
    if (!formId || formId.length > 100) {
      return { success: false as const, error: "Invalid form." };
    }

    const parsed = formSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid form.",
      };
    }

    const user = await currentUser();
    if (!user) return { success: false as const, error: "Please sign in." };

    const existing = await prisma.routingForm.findFirst({
      where: { id: formId, userId: user.id },
      select: { id: true },
    });
    if (!existing) return { success: false as const, error: "Form not found." };

    const { fields, rules, fallbackEventTypeId } = parsed.data;
    const fieldIds = new Set(fields.map((field) => field.id));

    if (fieldIds.size !== fields.length) {
      return { success: false as const, error: "Each question needs a unique ID." };
    }

    for (const field of fields) {
      if (
        (field.type === "SELECT" || field.type === "RADIO") &&
        (!field.options || field.options.length < 2)
      ) {
        return {
          success: false as const,
          error: `Add at least two options for "${field.label}".`,
        };
      }
    }

    if (rules.some((rule) => !fieldIds.has(rule.fieldId))) {
      return { success: false as const, error: "A routing rule references an unknown question." };
    }

    const destinations = await allowedDestinations(user.id);
    const destinationIds = new Set(destinations.map((item) => item.id));

    if (
      rules.some((rule) => !destinationIds.has(rule.eventTypeId)) ||
      (fallbackEventTypeId && !destinationIds.has(fallbackEventTypeId))
    ) {
      return {
        success: false as const,
        error: "Choose only event types you own or can manage through your team.",
      };
    }

    const form = await prisma.routingForm.update({
      where: { id: existing.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        slug: parsed.data.slug,
        fields: fields as unknown as Prisma.InputJsonValue,
        rules: rules as unknown as Prisma.InputJsonValue,
        fallbackEventTypeId: fallbackEventTypeId || null,
      },
      select: { id: true, title: true, slug: true },
    });

    refreshPages(user.username);
    return { success: true as const, form };
  } catch (error) {
    console.error("updateRoutingForm error:", error);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { success: false as const, error: "You already have a form with that URL slug." };
    }
    return { success: false as const, error: "Could not update the routing form." };
  }
}

export async function setRoutingFormPublished(formId: string, isPublished: boolean) {
  try {
    const user = await currentUser();
    if (!user) return { success: false as const, error: "Please sign in." };

    const result = await prisma.routingForm.updateMany({
      where: { id: formId, userId: user.id },
      data: { isPublished },
    });

    if (result.count === 0) {
      return { success: false as const, error: "Form not found." };
    }

    refreshPages(user.username);
    return { success: true as const };
  } catch (error) {
    console.error("setRoutingFormPublished error:", error);
    return { success: false as const, error: "Could not update publishing status." };
  }
}

export async function deleteRoutingForm(formId: string) {
  try {
    const user = await currentUser();
    if (!user) return { success: false as const, error: "Please sign in." };

    const result = await prisma.routingForm.deleteMany({
      where: { id: formId, userId: user.id },
    });

    if (result.count === 0) {
      return { success: false as const, error: "Form not found." };
    }

    refreshPages(user.username);
    return { success: true as const };
  } catch (error) {
    console.error("deleteRoutingForm error:", error);
    return { success: false as const, error: "Could not delete the routing form." };
  }
}