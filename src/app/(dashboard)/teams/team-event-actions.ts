
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { writeTeamAuditLog } from "@/lib/team-audit";

const createSchema = z.object({
  teamId: z.string().min(1),
  title: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid URL slug"),
  description: z.string().trim().max(500).default(""),
  duration: z.number().int().refine((value) => [15, 30, 45, 60].includes(value)),
  schedulingMode: z.enum(["ROUND_ROBIN", "COLLECTIVE"]),
  memberIds: z.array(z.string().min(1)).min(1).max(50),
});

const updateSchema = z.object({
  teamId: z.string().min(1),
  teamEventId: z.string().min(1),
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500),
  duration: z.number().int().refine((value) => [15, 30, 45, 60].includes(value)),
  schedulingMode: z.enum(["ROUND_ROBIN", "COLLECTIVE"]),
  memberIds: z.array(z.string().min(1)).min(1).max(50),
  isActive: z.boolean(),
});

async function getManager(teamId: string) {
  const user = await getOrCreateDbUser();

  if (!user) {
    return { success: false as const, error: "Please sign in." };
  }

  const membership = await prisma.teamMember.findFirst({
    where: {
      teamId,
      userId: user.id,
      isActive: true,
      team: { isActive: true },
    },
    select: {
      id: true,
      role: true,
      team: {
        select: {
          id: true,
          ownerId: true,
          slug: true,
        },
      },
    },
  });

  if (
    !membership ||
    !["OWNER", "ADMIN", "MANAGER"].includes(membership.role)
  ) {
    return {
      success: false as const,
      error: "You don't have permission to manage team events.",
    };
  }

  return {
    success: true as const,
    user,
    membership,
  };
}

async function validateMembers(teamId: string, memberIds: string[]) {
  const uniqueIds = [...new Set(memberIds)];

  if (uniqueIds.length !== memberIds.length) {
    return null;
  }

  const members = await prisma.teamMember.findMany({
    where: {
      teamId,
      isActive: true,
      id: { in: uniqueIds },
    },
    select: { id: true },
  });

  if (members.length !== uniqueIds.length) {
    return null;
  }

  return uniqueIds;
}

export async function getTeamEvents(teamId: string) {
  const access = await getManager(teamId);

  if (!access.success) return access;

  const events = await prisma.teamEvent.findMany({
    where: { teamId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      schedulingMode: true,
      eventType: {
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          duration: true,
          isActive: true,
          location: true,
          meetingProvider: true,
          _count: { select: { bookings: true } },
        },
      },
      members: {
        select: {
          teamMember: {
            select: {
              id: true,
              role: true,
              user: {
                select: {
                  name: true,
                  email: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return {
    success: true as const,
    events: events.map((item) => ({
      id: item.id,
      schedulingMode: item.schedulingMode,
      eventType: item.eventType,
      members: item.members.map((member) => ({
        id: member.teamMember.id,
        role: member.teamMember.role,
        name: member.teamMember.user.name,
        email: member.teamMember.user.email,
      })),
    })),
  };
}

export async function createTeamEvent(input: unknown) {
  const parsed = createSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid event details.",
    };
  }

  const data = parsed.data;

  try {
    const access = await getManager(data.teamId);
    if (!access.success) return access;

    const memberIds = await validateMembers(data.teamId, data.memberIds);

    if (!memberIds) {
      return {
        success: false as const,
        error: "One or more selected team members are invalid.",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      let schedule = await tx.schedule.findFirst({
        where: {
          userId: access.membership.team.ownerId,
          isDefault: true,
        },
        select: { id: true },
      });

      if (!schedule) {
        schedule = await tx.schedule.create({
          data: {
            name: "Default",
            isDefault: true,
            userId: access.membership.team.ownerId,
          },
          select: { id: true },
        });
      }

      const event = await tx.eventType.create({
        data: {
          title: data.title,
          slug: data.slug,
          description: data.description || null,
          duration: data.duration,
          userId: access.membership.team.ownerId,
          scheduleId: schedule.id,
          allowRecurring: false,
          teamEvent: {
            create: {
              teamId: data.teamId,
              schedulingMode: data.schedulingMode,
              members: {
                create: memberIds.map((teamMemberId) => ({
                  teamMemberId,
                })),
              },
            },
          },
        },
        select: { id: true },
      });

      await writeTeamAuditLog(tx, {
        teamId: data.teamId,
        actorId: access.user.id,
        action: "TEAM_EVENT_CREATED",
        entityType: "TEAM_EVENT",
        entityId: event.id,
        description: "Created a team event.",
        metadata: {
          title: data.title,
          schedulingMode: data.schedulingMode,
          duration: data.duration,
        },
      });

      return event;
    });

    revalidatePath(`/teams/${data.teamId}`);
    revalidatePath(`/teams/${data.teamId}/events`);

    return { success: true as const, eventId: result.id };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return {
        success: false as const,
        error: "An event with this URL slug already exists for the team owner.",
      };
    }

    console.error("Create team event failed:", error);

    return {
      success: false as const,
      error: "Unable to create the team event.",
    };
  }
}

export async function updateTeamEvent(input: unknown) {
  const parsed = updateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid event details.",
    };
  }

  const data = parsed.data;

  try {
    const access = await getManager(data.teamId);
    if (!access.success) return access;

    const memberIds = await validateMembers(data.teamId, data.memberIds);

    if (!memberIds) {
      return {
        success: false as const,
        error: "One or more selected team members are invalid.",
      };
    }

    const teamEvent = await prisma.teamEvent.findFirst({
      where: {
        id: data.teamEventId,
        teamId: data.teamId,
      },
      select: {
        id: true,
        eventTypeId: true,
      },
    });

    if (!teamEvent) {
      return {
        success: false as const,
        error: "Team event not found.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.eventType.update({
        where: { id: teamEvent.eventTypeId },
        data: {
          title: data.title,
          description: data.description || null,
          duration: data.duration,
          isActive: data.isActive,
          allowRecurring: false,
        },
      });

      await tx.teamEvent.update({
        where: { id: data.teamEventId },
        data: {
          schedulingMode: data.schedulingMode,
          members: {
            deleteMany: {},
            create: memberIds.map((teamMemberId) => ({
              teamMemberId,
            })),
          },
        },
      });
    
      await writeTeamAuditLog(tx, {
        teamId: data.teamId,
        actorId: access.user.id,
        action: "TEAM_EVENT_UPDATED",
        entityType: "TEAM_EVENT",
        entityId: teamEvent.id,
        description: "Updated a team event.",
        metadata: {
          title: data.title,
          schedulingMode: data.schedulingMode,
          duration: data.duration,
          isActive: data.isActive,
        },
      });
    });
    revalidatePath(`/teams/${data.teamId}`);
    revalidatePath(`/teams/${data.teamId}/events`);

    return { success: true as const };
  } catch (error) {
    console.error("Update team event failed:", error);

    return {
      success: false as const,
      error: "Unable to update the team event.",
    };
  }
}

export async function deleteTeamEvent(teamId: string, teamEventId: string) {
  try {
    const access = await getManager(teamId);
    if (!access.success) return access;

    const teamEvent = await prisma.teamEvent.findFirst({
      where: {
        id: teamEventId,
        teamId,
      },
      select: {
        id: true,
        eventTypeId: true,
      },
    });

    if (!teamEvent) {
      return {
        success: false as const,
        error: "Team event not found.",
      };
    }

    const bookingCount = await prisma.booking.count({
      where: { eventTypeId: teamEvent.eventTypeId },
    });

    if (bookingCount > 0) {
      return {
        success: false as const,
        error: "This event has bookings. Deactivate it instead of deleting it.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.eventType.delete({
        where: { id: teamEvent.eventTypeId },
      });

      await writeTeamAuditLog(tx, {
        teamId,
        actorId: access.user.id,
        action: "TEAM_EVENT_DELETED",
        entityType: "TEAM_EVENT",
        entityId: teamEvent.id,
        description: "Deleted a team event.",
      });
    });

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/events`);

    return { success: true as const };
  } catch (error) {
    console.error("Delete team event failed:", error);

    return {
      success: false as const,
      error: "Unable to delete this team event.",
    };
  }
}
