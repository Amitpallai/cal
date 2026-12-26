"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { isIP } from "node:net";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { encryptCalendarToken } from "@/lib/calendar-encryption";

const triggerSchema = z.enum([
  "BOOKING_CREATED",
  "BOOKING_CONFIRMED",
  "BOOKING_REJECTED",
  "BOOKING_CANCELLED",
  "BOOKING_RESCHEDULED",
]);

const workflowSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
  trigger: triggerSchema,
  webhookUrl: z.string().trim().url().max(2048),
  webhookSecret: z.string().max(500).optional(),
});

function validateWebhookUrl(value: string) {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;

    const hostname = url.hostname.toLowerCase();

    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      isIP(hostname)
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

function refreshWorkflowPages() {
  revalidatePath("/workflows");
}

async function getCurrentUser() {
  return getOrCreateDbUser();
}

export async function getWorkflows() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const workflows = await prisma.workflow.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        description: true,
        trigger: true,
        webhookUrl: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { runs: true } },
      },
    });

    return { success: true as const, workflows };
  } catch (error) {
    console.error("getWorkflows error:", error);
    return {
      success: false as const,
      error: "Could not load workflows.",
    };
  }
}

export async function createWorkflow(input: unknown) {
  try {
    const parsed = workflowSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid workflow.",
      };
    }

    if (!validateWebhookUrl(parsed.data.webhookUrl)) {
      return {
        success: false as const,
        error: "Webhook URL must use HTTPS and a public hostname.",
      };
    }

    const user = await getCurrentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const workflow = await prisma.workflow.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        trigger: parsed.data.trigger,
        webhookUrl: parsed.data.webhookUrl,
        webhookSecretEncrypted: parsed.data.webhookSecret
          ? encryptCalendarToken(parsed.data.webhookSecret)
          : null,
        userId: user.id,
      },
      select: {
        id: true,
        name: true,
        trigger: true,
        isActive: true,
      },
    });

    refreshWorkflowPages();

    return { success: true as const, workflow };
  } catch (error) {
    console.error("createWorkflow error:", error);
    return {
      success: false as const,
      error: "Could not create workflow.",
    };
  }
}

export async function updateWorkflow(
  workflowId: string,
  input: unknown,
) {
  try {
    const parsed = workflowSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid workflow.",
      };
    }

    if (!validateWebhookUrl(parsed.data.webhookUrl)) {
      return {
        success: false as const,
        error: "Webhook URL must use HTTPS and a public hostname.",
      };
    }

    const user = await getCurrentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const existing = await prisma.workflow.findFirst({
      where: { id: workflowId, userId: user.id },
      select: { id: true },
    });

    if (!existing) {
      return {
        success: false as const,
        error: "Workflow not found.",
      };
    }

    await prisma.workflow.update({
      where: { id: existing.id },
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        trigger: parsed.data.trigger,
        webhookUrl: parsed.data.webhookUrl,
        ...(parsed.data.webhookSecret
          ? {
              webhookSecretEncrypted: encryptCalendarToken(
                parsed.data.webhookSecret,
              ),
            }
          : {}),
      },
    });

    refreshWorkflowPages();

    return { success: true as const };
  } catch (error) {
    console.error("updateWorkflow error:", error);
    return {
      success: false as const,
      error: "Could not update workflow.",
    };
  }
}

export async function setWorkflowActive(
  workflowId: string,
  isActive: boolean,
) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const result = await prisma.workflow.updateMany({
      where: { id: workflowId, userId: user.id },
      data: { isActive },
    });

    if (result.count === 0) {
      return {
        success: false as const,
        error: "Workflow not found.",
      };
    }

    refreshWorkflowPages();

    return { success: true as const };
  } catch (error) {
    console.error("setWorkflowActive error:", error);
    return {
      success: false as const,
      error: "Could not update workflow status.",
    };
  }
}

export async function deleteWorkflow(workflowId: string) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const result = await prisma.workflow.deleteMany({
      where: { id: workflowId, userId: user.id },
    });

    if (result.count === 0) {
      return {
        success: false as const,
        error: "Workflow not found.",
      };
    }

    refreshWorkflowPages();

    return { success: true as const };
  } catch (error) {
    console.error("deleteWorkflow error:", error);
    return {
      success: false as const,
      error: "Could not delete workflow.",
    };
  }
}

export async function getWorkflowRuns(workflowId: string) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, userId: user.id },
      select: { id: true },
    });

    if (!workflow) {
      return {
        success: false as const,
        error: "Workflow not found.",
      };
    }

    const runs = await prisma.workflowRun.findMany({
      where: { workflowId: workflow.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        status: true,
        bookingId: true,
        attempts: true,
        responseStatus: true,
        error: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,
      },
    });

    return { success: true as const, runs };
  } catch (error) {
    console.error("getWorkflowRuns error:", error);
    return {
      success: false as const,
      error: "Could not load workflow history.",
    };
  }
}
