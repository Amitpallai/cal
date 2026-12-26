"use server";

import { randomBytes, createHash } from "node:crypto";
import { isIP } from "node:net";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import { encryptCalendarToken } from "@/lib/calendar-encryption";
import { retryWebhookDelivery } from "@/lib/webhooks";

const webhookEvents = [
  "BOOKING_CREATED",
  "BOOKING_CONFIRMED",
  "BOOKING_REJECTED",
  "BOOKING_CANCELLED",
  "BOOKING_RESCHEDULED",
] as const;

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().trim().url().max(2048),
  events: z.array(z.enum(webhookEvents)).min(1).max(5),
});

function isSafeWebhookUrl(value: string) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443") ||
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

function refresh() {
  revalidatePath("/webhooks");
  revalidatePath("/developer");
}

async function currentUser() {
  return getOrCreateDbUser();
}

export async function getWebhookSubscriptions() {
  try {
    const user = await currentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const subscriptions = await prisma.webhookSubscription.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { deliveries: true } },
      },
    });

    return { success: true as const, subscriptions };
  } catch (error) {
    console.error("getWebhookSubscriptions error:", error);
    return { success: false as const, error: "Could not load webhook subscriptions." };
  }
}

export async function createWebhookSubscription(input: unknown) {
  try {
    const parsed = createSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false as const,
        error: parsed.error.issues[0]?.message ?? "Invalid webhook subscription.",
      };
    }

    if (!isSafeWebhookUrl(parsed.data.url)) {
      return {
        success: false as const,
        error: "Webhook URL must use HTTPS and a public hostname on port 443.",
      };
    }

    const user = await currentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const secret = `whsec_${randomBytes(32).toString("hex")}`;

    const subscription = await prisma.webhookSubscription.create({
      data: {
        name: parsed.data.name,
        url: parsed.data.url,
        events: [...new Set(parsed.data.events)],
        secretEncrypted: encryptCalendarToken(secret),
        userId: user.id,
      },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
    });

    refresh();

    return { success: true as const, subscription, secret };
  } catch (error) {
    console.error("createWebhookSubscription error:", error);
    return { success: false as const, error: "Could not create webhook subscription." };
  }
}

export async function setWebhookSubscriptionActive(
  subscriptionId: string,
  isActive: boolean,
) {
  try {
    const user = await currentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const result = await prisma.webhookSubscription.updateMany({
      where: { id: subscriptionId, userId: user.id },
      data: { isActive },
    });

    if (!result.count) {
      return { success: false as const, error: "Webhook subscription not found." };
    }

    refresh();
    return { success: true as const };
  } catch (error) {
    console.error("setWebhookSubscriptionActive error:", error);
    return { success: false as const, error: "Could not update webhook subscription." };
  }
}

export async function deleteWebhookSubscription(subscriptionId: string) {
  try {
    const user = await currentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const result = await prisma.webhookSubscription.deleteMany({
      where: { id: subscriptionId, userId: user.id },
    });

    if (!result.count) {
      return { success: false as const, error: "Webhook subscription not found." };
    }

    refresh();
    return { success: true as const };
  } catch (error) {
    console.error("deleteWebhookSubscription error:", error);
    return { success: false as const, error: "Could not delete webhook subscription." };
  }
}

export async function getWebhookDeliveries(subscriptionId: string) {
  try {
    const user = await currentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    const subscription = await prisma.webhookSubscription.findFirst({
      where: { id: subscriptionId, userId: user.id },
      select: { id: true },
    });

    if (!subscription) {
      return { success: false as const, error: "Webhook subscription not found." };
    }

    const deliveries = await prisma.webhookDelivery.findMany({
      where: { subscriptionId: subscription.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        event: true,
        status: true,
        attempts: true,
        responseStatus: true,
        error: true,
        deliveredAt: true,
        nextAttemptAt: true,
        createdAt: true,
      },
    });

    return { success: true as const, deliveries };
  } catch (error) {
    console.error("getWebhookDeliveries error:", error);
    return { success: false as const, error: "Could not load delivery history." };
  }
}


export async function retryWebhookDeliveryAction(deliveryId: string) {
  try {
    const user = await currentUser();

    if (!user) {
      return { success: false as const, error: "Please sign in." };
    }

    if (
      typeof deliveryId !== "string" ||
      deliveryId.length < 1 ||
      deliveryId.length > 100
    ) {
      return { success: false as const, error: "Invalid delivery." };
    }

    const result = await retryWebhookDelivery(deliveryId, user.id);

    refresh();

    return result.success
      ? { success: true as const }
      : { success: false as const, error: result.error ?? "Retry failed." };
  } catch (error) {
    console.error("retryWebhookDeliveryAction error:", error);
    return { success: false as const, error: "Could not retry webhook delivery." };
  }
}
