import { Prisma } from "@/generated/prisma/client";

type AuditInput = {
  teamId: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  description?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export async function writeTeamAuditLog(
  tx: Prisma.TransactionClient,
  input: AuditInput,
) {
  await tx.auditLog.create({
    data: {
      teamId: input.teamId,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      description: input.description ?? null,
      metadata: input.metadata,
    },
  });
}