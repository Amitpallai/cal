
"use server";

import { createHash, randomBytes, randomUUID } from "crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { writeTeamAuditLog } from "@/lib/team-audit";

const teamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters.")
    .max(60),
  description: z.string().trim().max(300).optional(),
});

const inviteSchema = z.object({
  teamId: z.string().min(1).max(100),
  email: z.string().trim().email().max(254),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER"]),
});

export async function getTeams() {
  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const teams = await prisma.team.findMany({
      where: {
        members: {
          some: {
            userId: user.id,
            isActive: true,
          },
        },
        isActive: true,
      },
      include: {
        _count: {
          select: {
            members: true,
            invitations: true,
          },
        },
        members: {
          where: { userId: user.id, isActive: true },
          select: { role: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true as const, teams };
  } catch (error) {
    console.error("getTeams error:", error);
    return {
      success: false as const,
      error: "Could not load teams.",
    };
  }
}

export async function createTeam(input: unknown) {
  try {
    const parsed = teamSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid team details.",
      };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const baseSlug =
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 45) || "team";

    const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

    const team = await prisma.$transaction(async (tx) => {
      const newTeam = await tx.team.create({
        data: {
          name: parsed.data.name,
          description: parsed.data.description || null,
          slug,
          ownerId: user.id,
        },
      });

      await tx.teamMember.create({
        data: {
          teamId: newTeam.id,
          userId: user.id,
          role: "OWNER",
          isActive: true,
        },
      });

      await writeTeamAuditLog(tx, {
        teamId: newTeam.id,
        actorId: user.id,
        action: "TEAM_CREATED",
        entityType: "TEAM",
        entityId: newTeam.id,
        description: "Created the team.",
      });

      return newTeam;
    });

    revalidatePath("/teams");
    revalidatePath("/dashboard");

    return { success: true as const, team };
  } catch (error) {
    console.error("createTeam error:", error);
    return {
      success: false as const,
      error: "Could not create team. Please try again.",
    };
  }
}

export async function getTeamDetails(teamId: string) {
  try {
    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const validId = z.string().min(1).max(100).safeParse(teamId);

    if (!validId.success) {
      return { success: false as const, error: "Invalid team." };
    }

    const team = await prisma.team.findFirst({
      where: {
        id: validId.data,
        isActive: true,
        members: {
          some: {
            userId: user.id,
            isActive: true,
          },
        },
      },
      include: {
        owner: {
          select: {
            name: true,
            email: true,
          },
        },
        members: {
          where: { isActive: true },
          orderBy: { joinedAt: "asc" },
          select: {
            id: true,
            role: true,
            joinedAt: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        invitations: {
          where: {
            status: "PENDING",
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            email: true,
              role: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!team) {
      return {
        success: false as const,
        error: "Team not found or you don't have access.",
      };
    }

    const membership = team.members.find(
      (member) => member.user.id === user.id,
    );

    if (!membership) {
      return {
        success: false as const,
        error: "You are not an active member of this team.",
      };
    }

    return {
      success: true as const,
      team,
      currentUserRole: membership.role,
    };
  } catch (error) {
    console.error("getTeamDetails error:", error);
    return {
      success: false as const,
      error: "Could not load team details. Please try again.",
    };
  }
}

export async function createTeamInvitation(input: unknown) {
  try {
    const parsed = inviteSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid invitation.",
      };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const team = await prisma.team.findFirst({
      where: {
        id: parsed.data.teamId,
        isActive: true,
        members: {
          some: {
            userId: user.id,
            isActive: true,
          },
        },
      },
      include: {
        members: {
          where: {
            userId: user.id,
            isActive: true,
          },
          select: { role: true },
          take: 1,
        },
      },
    });

    if (!team) {
      return {
        success: false as const,
        error: "Team not found or you don't have access.",
      };
    }

    const currentRole = team.members[0]?.role;

    if (
      currentRole !== "OWNER" &&
      currentRole !== "ADMIN" &&
      currentRole !== "MANAGER"
    ) {
      return {
        success: false as const,
        error: "You don't have permission to invite members.",
      };
    }

    if (currentRole === "MANAGER" && parsed.data.role !== "MEMBER") {
      return {
        success: false as const,
        error: "Managers can only invite regular members.",
      };
    }

    const email = parsed.data.email.toLowerCase();

    if (email === user.email.toLowerCase()) {
      return {
        success: false as const,
        error: "You are already a member of this team.",
      };
    }

    const existingMember = await prisma.teamMember.findFirst({
      where: {
        teamId: team.id,
        isActive: true,
        user: { email },
      },
    });

    if (existingMember) {
      return {
        success: false as const,
        error: "This person is already a team member.",
      };
    }

    const existingInvitation = await prisma.teamInvitation.findFirst({
      where: {
        teamId: team.id,
        email,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
    });

    if (existingInvitation) {
      return {
        success: false as const,
        error: "An active invitation already exists for this email.",
      };
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      const invitation = await tx.teamInvitation.create({
        data: {
          teamId: team.id,
          email,
          role: parsed.data.role,
          tokenHash,
          expiresAt,
          invitedById: user.id,
        },
      });

      await writeTeamAuditLog(tx, {
        teamId: team.id,
        actorId: user.id,
        action: "TEAM_INVITATION_CREATED",
        entityType: "TEAM_INVITATION",
        entityId: invitation.id,
        description: "Created a team invitation.",
        metadata: { role: parsed.data.role },
      });
    });

    revalidatePath("/teams");
    revalidatePath(`/teams/${team.id}`);

    return {
      success: true as const,
      invitationUrl: `/team-invitations/accept?token=${token}`,
      expiresAt,
    };
  } catch (error) {
    console.error("createTeamInvitation error:", error);

    return {
      success: false as const,
      error: "Could not create invitation. Please try again.",
    };
  }
}

export async function revokeTeamInvitation(input: unknown) {
  try {
    const schema = z.object({
      teamId: z.string().min(1).max(100),
      invitationId: z.string().min(1).max(100),
    });

    const parsed = schema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: "Invalid invitation details.",
      };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false as const,
        error: "Please sign in.",
      };
    }

    const membership = await prisma.teamMember.findFirst({
      where: {
        teamId: parsed.data.teamId,
        userId: user.id,
        isActive: true,
      },
      select: { role: true },
    });

    if (
      !membership ||
      !["OWNER", "ADMIN", "MANAGER"].includes(membership.role)
    ) {
      return {
        success: false as const,
        error: "You don't have permission to revoke invitations.",
      };
    }

    const invitation = await prisma.$transaction(async (tx) => {
      const updated = await tx.teamInvitation.updateMany({
        where: {
          id: parsed.data.invitationId,
          teamId: parsed.data.teamId,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        data: {
          status: "REVOKED",
        },
      });

      if (updated.count === 1) {
        await writeTeamAuditLog(tx, {
          teamId: parsed.data.teamId,
          actorId: user.id,
          action: "TEAM_INVITATION_REVOKED",
          entityType: "TEAM_INVITATION",
          entityId: parsed.data.invitationId,
          description: "Revoked a team invitation.",
        });
      }

      return updated;
    });
    if (invitation.count !== 1) {
      return {
        success: false as const,
        error: "Invitation not found or is no longer pending.",
      };
    }

    revalidatePath("/teams");
    revalidatePath(`/teams/${parsed.data.teamId}`);

    return { success: true as const };
  } catch (error) {
    console.error("revokeTeamInvitation error:", error);

    return {
      success: false as const,
      error: "Could not revoke invitation. Please try again.",
    };
  }
}

export async function acceptTeamInvitation(input: unknown) {
  try {
    const schema = z.object({
      token: z.string().regex(/^[a-f0-9]{64}$/i, "Invalid invitation token."),
    });

    const parsed = schema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: "Invalid invitation link.",
      };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false as const,
        error: "Please sign in to accept this invitation.",
      };
    }

    const tokenHash = createHash("sha256")
      .update(parsed.data.token)
      .digest("hex");

    const invitation = await prisma.teamInvitation.findUnique({
      where: { tokenHash },
      include: {
        team: {
          select: {
            id: true,
            isActive: true,
          },
        },
      },
    });

    if (!invitation || invitation.status !== "PENDING") {
      return {
        success: false as const,
        error: "This invitation is invalid or has already been used.",
      };
    }

    if (invitation.expiresAt <= new Date()) {
      await prisma.teamInvitation.updateMany({
        where: {
          id: invitation.id,
          status: "PENDING",
        },
        data: {
          status: "EXPIRED",
        },
      });

      return {
        success: false as const,
        error: "This invitation has expired.",
      };
    }

    if (!invitation.team.isActive) {
      return {
        success: false as const,
        error: "This team is no longer active.",
      };
    }

    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      return {
        success: false as const,
        error: "This invitation was sent to a different email address.",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.teamInvitation.updateMany({
        where: {
          id: invitation.id,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        data: {
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        return {
          success: false as const,
          error: "This invitation has already been used or expired.",
        };
      }

      await tx.teamMember.upsert({
        where: {
          teamId_userId: {
            teamId: invitation.teamId,
            userId: user.id,
          },
        },
        create: {
          teamId: invitation.teamId,
          userId: user.id,
          role: invitation.role,
          isActive: true,
        },
        update: {
          role: invitation.role,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await writeTeamAuditLog(tx, {
        teamId: invitation.teamId,
        actorId: user.id,
        action: "TEAM_MEMBER_JOINED",
        entityType: "TEAM_MEMBER",
        description: "Joined the team by accepting an invitation.",
        metadata: { role: invitation.role },
      });
      return {
        success: true as const,
        teamId: invitation.teamId,
      };
    });

    if (result.success) {
      revalidatePath("/teams");
      revalidatePath(`/teams/${invitation.teamId}`);
    }

    return result;
  } catch (error) {
    console.error("acceptTeamInvitation error:", error);

    return {
      success: false as const,
      error: "Could not accept this invitation. Please try again.",
    };
  }
}

const updateMemberRoleSchema = z.object({
  teamId: z.string().min(1).max(100),
  memberId: z.string().min(1).max(100),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER"]),
});

export async function updateTeamMemberRole(input: unknown) {
  try {
    const parsed = updateMemberRoleSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: "Invalid member details.",
      };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false as const,
        error: "Please sign in.",
      };
    }

    const team = await prisma.team.findFirst({
      where: {
        id: parsed.data.teamId,
        isActive: true,
      },
      select: {
        id: true,
        ownerId: true,
      },
    });

    if (!team) {
      return {
        success: false as const,
        error: "Team not found.",
      };
    }

    const actor = await prisma.teamMember.findFirst({
      where: {
        teamId: team.id,
        userId: user.id,
        isActive: true,
      },
      select: { role: true },
    });

    if (!actor || !["OWNER", "ADMIN"].includes(actor.role)) {
      return {
        success: false as const,
        error: "You don't have permission to change member roles.",
      };
    }

    const target = await prisma.teamMember.findFirst({
      where: {
        id: parsed.data.memberId,
        teamId: team.id,
        isActive: true,
      },
      select: {
        id: true,
        userId: true,
        role: true,
      },
    });

    if (!target) {
      return {
        success: false as const,
        error: "Team member not found.",
      };
    }

    if (target.userId === team.ownerId || target.role === "OWNER") {
      return {
        success: false as const,
        error: "The team owner's role cannot be changed.",
      };
    }

    if (actor.role === "ADMIN") {
      if (
        target.role === "ADMIN" ||
        parsed.data.role === "ADMIN"
      ) {
        return {
          success: false as const,
          error: "Only the team owner can manage administrator roles.",
        };
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.teamMember.update({
        where: { id: target.id },
        data: { role: parsed.data.role },
      });

      await writeTeamAuditLog(tx, {
        teamId: team.id,
        actorId: user.id,
        action: "TEAM_MEMBER_ROLE_UPDATED",
        entityType: "TEAM_MEMBER",
        entityId: target.id,
        description: "Updated a team member's role.",
        metadata: {
          previousRole: target.role,
          newRole: parsed.data.role,
        },
      });
    });
    revalidatePath("/teams");
    revalidatePath(`/teams/${team.id}`);

    return { success: true as const };
  } catch (error) {
    console.error("updateTeamMemberRole error:", error);

    return {
      success: false as const,
      error: "Could not update member role. Please try again.",
    };
  }
}

const removeTeamMemberSchema = z.object({
  teamId: z.string().min(1).max(100),
  memberId: z.string().min(1).max(100),
});

export async function removeTeamMember(input: unknown) {
  try {
    const parsed = removeTeamMemberSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: "Invalid member details.",
      };
    }

    const user = await getOrCreateDbUser();

    if (!user) {
      return {
        success: false as const,
        error: "Please sign in.",
      };
    }

    const team = await prisma.team.findFirst({
      where: {
        id: parsed.data.teamId,
        isActive: true,
      },
      select: {
        id: true,
        ownerId: true,
      },
    });

    if (!team) {
      return {
        success: false as const,
        error: "Team not found.",
      };
    }

    const actor = await prisma.teamMember.findFirst({
      where: {
        teamId: team.id,
        userId: user.id,
        isActive: true,
      },
      select: { role: true },
    });

    if (!actor || !["OWNER", "ADMIN"].includes(actor.role)) {
      return {
        success: false as const,
        error: "You don't have permission to remove team members.",
      };
    }

    const target = await prisma.teamMember.findFirst({
      where: {
        id: parsed.data.memberId,
        teamId: team.id,
        isActive: true,
      },
      select: {
        id: true,
        userId: true,
        role: true,
      },
    });

    if (!target) {
      return {
        success: false as const,
        error: "Team member not found.",
      };
    }

    if (
      target.userId === team.ownerId ||
      target.role === "OWNER"
    ) {
      return {
        success: false as const,
        error: "The team owner cannot be removed.",
      };
    }

    if (target.userId === user.id) {
      return {
        success: false as const,
        error: "You cannot remove yourself using this action.",
      };
    }

    if (actor.role === "ADMIN" && target.role === "ADMIN") {
      return {
        success: false as const,
        error: "Admins cannot remove other administrators.",
      };
    }

    const removed = await prisma.$transaction(async (tx) => {
      const result = await tx.teamMember.updateMany({
        where: {
          id: target.id,
          teamId: team.id,
          isActive: true,
        },
        data: {
          isActive: false,
        },
      });

      if (result.count === 1) {
        await writeTeamAuditLog(tx, {
          teamId: team.id,
          actorId: user.id,
          action: "TEAM_MEMBER_REMOVED",
          entityType: "TEAM_MEMBER",
          entityId: target.id,
          description: "Removed a team member.",
          metadata: {
            previousRole: target.role,
          },
        });
      }

      return result;
    });
    if (removed.count !== 1) {
      return {
        success: false as const,
        error: "Member could not be removed.",
      };
    }

    revalidatePath("/teams");
    revalidatePath(`/teams/${team.id}`);

    return { success: true as const };
  } catch (error) {
    console.error("removeTeamMember error:", error);

    return {
      success: false as const,
      error: "Could not remove team member. Please try again.",
    };
  }
}

export async function getTeamAuditLogs(teamId: unknown) {
  const parsed = z.string().min(1).max(100).safeParse(teamId);

  if (!parsed.success) {
    return { success: false as const, error: "Invalid team." };
  }

  const user = await getOrCreateDbUser();

  if (!user) {
    return { success: false as const, error: "Please sign in." };
  }

  const membership = await prisma.teamMember.findFirst({
    where: {
      teamId: parsed.data,
      userId: user.id,
      isActive: true,
      role: { in: ["OWNER", "ADMIN"] },
    },
    select: { role: true },
  });

  if (!membership) {
    return {
      success: false as const,
      error: "Only team owners and admins can view audit logs.",
    };
  }

  const team = await prisma.team.findUnique({
    where: { id: parsed.data },
    select: { name: true },
  });

  if (!team) {
    return { success: false as const, error: "Team not found." };
  }

  const logs = await prisma.auditLog.findMany({
    where: { teamId: parsed.data },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      description: true,
      metadata: true,
      createdAt: true,
      actor: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  return {
    success: true as const,
    teamName: team.name,
    logs,
  };
}



