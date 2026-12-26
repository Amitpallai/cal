import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { prisma } from "@/lib/prisma";
import { decryptCalendarToken } from "@/lib/calendar-encryption";

type BookingWebhookEvent =
  | "BOOKING_CREATED"
  | "BOOKING_CONFIRMED"
  | "BOOKING_REJECTED"
  | "BOOKING_CANCELLED"
  | "BOOKING_RESCHEDULED";

function isPublicIPv4(address: string): boolean {
  const parts = address.split(".").map(Number);

  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }

  const value =
    parts[0] * 16_777_216 +
    parts[1] * 65_536 +
    parts[2] * 256 +
    parts[3];

  const blocked = [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 4],
    ["240.0.0.0", 4],
  ] as const;

  return !blocked.some(([base, bits]) => {
    const octets = base.split(".").map(Number);
    const network =
      octets[0] * 16_777_216 +
      octets[1] * 65_536 +
      octets[2] * 256 +
      octets[3];

    const mask = (0xffffffff << (32 - bits)) >>> 0;

    return (value & mask) === (network & mask);
  });
}

function isPublicIPv6(address: string): boolean {
  const normalized = address.toLowerCase();

  if (normalized.startsWith("::ffff:")) return false;

  const firstHextet = parseInt(normalized.split(":")[0] || "0", 16);

  if (!Number.isFinite(firstHextet)) return false;
  if (firstHextet < 0x2000 || firstHextet > 0x3fff) return false;

  if (
    normalized.startsWith("2001:db8:") ||
    normalized.startsWith("2001:0:") ||
    normalized.startsWith("2002:")
  ) {
    return false;
  }

  return true;
}

async function validateWebhookDestination(rawUrl: string): Promise<URL> {
  const url = new URL(rawUrl);

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  ) {
    throw new Error("Webhook URL must use public HTTPS.");
  }

  const hostname = url.hostname.toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Local webhook destinations are not allowed.");
  }

  const ipVersion = isIP(hostname);

  if (ipVersion === 4 && !isPublicIPv4(hostname)) {
    throw new Error("Private webhook IP addresses are not allowed.");
  }

  if (ipVersion === 6 && !isPublicIPv6(hostname)) {
    throw new Error("Private webhook IP addresses are not allowed.");
  }

  if (!ipVersion) {
    const addresses = await lookup(hostname, {
      all: true,
      verbatim: true,
    });

    if (!addresses.length) {
      throw new Error("Webhook hostname could not be resolved.");
    }

    for (const address of addresses) {
      const isPublic =
        address.family === 4
          ? isPublicIPv4(address.address)
          : isPublicIPv6(address.address);

      if (!isPublic) {
        throw new Error("Webhook hostname resolves to a restricted address.");
      }
    }
  }

  return url;
}

export async function dispatchBookingWebhooks(
  bookingId: string,
  event: BookingWebhookEvent,
): Promise<void> {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        title: true,
        startTime: true,
        endTime: true,
        status: true,
        attendeeName: true,
        attendeeEmail: true,
        attendeeTimeZone: true,
        meetingUrl: true,
        meetingProvider: true,
        location: true,
        hostId: true,
        eventTypeId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!booking) {
      console.error("Webhook dispatch: booking not found:", bookingId);
      return;
    }

    const subscriptions = await prisma.webhookSubscription.findMany({
      where: {
        userId: booking.hostId,
        isActive: true,
        events: { has: event },
      },
      select: {
        id: true,
        url: true,
        secretEncrypted: true,
      },
    });

    const payload = {
      id: `${event.toLowerCase()}_${booking.id}_${booking.updatedAt.getTime()}`,
      event,
      createdAt: new Date().toISOString(),
      booking: {
        id: booking.id,
        title: booking.title,
        startTime: booking.startTime.toISOString(),
        endTime: booking.endTime.toISOString(),
        status: booking.status,
        attendeeName: booking.attendeeName,
        attendeeEmail: booking.attendeeEmail,
        attendeeTimeZone: booking.attendeeTimeZone,
        meetingUrl: booking.meetingUrl,
        meetingProvider: booking.meetingProvider,
        location: booking.location,
        eventTypeId: booking.eventTypeId,
        hostId: booking.hostId,
        createdAt: booking.createdAt.toISOString(),
        updatedAt: booking.updatedAt.toISOString(),
      },
    };

    for (const subscription of subscriptions) {
      let delivery;

      try {
        delivery = await prisma.webhookDelivery.create({
          data: {
            subscriptionId: subscription.id,
            event,
            status: "PENDING",
            payload,
            attempts: 1,
          },
          select: { id: true },
        });

        const destination = await validateWebhookDestination(
          subscription.url,
        );

        const body = JSON.stringify({
          ...payload,
          deliveryId: delivery.id,
        });

        const secret = decryptCalendarToken(subscription.secretEncrypted);
        const signature = createHmac("sha256", secret)
          .update(body)
          .digest("hex");

        const response = await fetch(destination, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CalClone-Event": event,
            "X-CalClone-Delivery": delivery.id,
            "X-CalClone-Signature": `sha256=${signature}`,
            "Idempotency-Key": delivery.id,
          },
          body,
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        });

        const responseBody = (await response.text()).slice(0, 4000);

        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: {
            status: response.ok ? "SUCCESS" : "FAILED",
            responseStatus: response.status,
            responseBody,
            error: response.ok
              ? null
              : `Webhook returned HTTP ${response.status}.`,
            deliveredAt: response.ok ? new Date() : null,
          },
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Webhook delivery failed.";

        if (delivery) {
          await prisma.webhookDelivery.update({
            where: { id: delivery.id },
            data: {
              status: "FAILED",
              error: message.slice(0, 4000),
            },
          }).catch((updateError) => {
            console.error("Could not record webhook failure:", updateError);
          });
        }

        console.error("Webhook delivery failed:", message);
      }
    }
  } catch (error) {
    // Webhook failures must never interrupt booking operations.
    console.error("Booking webhook dispatch failed:", error);
  }
}


export async function retryWebhookDelivery(
  deliveryId: string,
  userId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const existing = await prisma.webhookDelivery.findFirst({
      where: {
        id: deliveryId,
        subscription: { is: { userId } },
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!existing) {
      return { success: false, error: "Delivery not found." };
    }

    if (existing.status !== "FAILED") {
      return {
        success: false,
        error: "Only failed deliveries can be retried.",
      };
    }

    const claimed = await prisma.webhookDelivery.updateMany({
      where: { id: deliveryId, status: "FAILED" },
      data: {
        status: "PENDING",
        attempts: { increment: 1 },
        responseStatus: null,
        responseBody: null,
        error: null,
        deliveredAt: null,
        nextAttemptAt: null,
      },
    });

    if (!claimed.count) {
      return {
        success: false,
        error: "This delivery is already being processed or was retried.",
      };
    }

    const delivery = await prisma.webhookDelivery.findUnique({
      where: { id: deliveryId },
      select: {
        id: true,
        event: true,
        payload: true,
        subscription: {
          select: {
            url: true,
            secretEncrypted: true,
            userId: true,
          },
        },
      },
    });

    if (!delivery || delivery.subscription.userId !== userId) {
      throw new Error("Delivery ownership could not be verified.");
    }

    const destination = await validateWebhookDestination(
      delivery.subscription.url,
    );

    const body = JSON.stringify({
      ...(delivery.payload as Record<string, unknown>),
      deliveryId: delivery.id,
    });

    const secret = decryptCalendarToken(
      delivery.subscription.secretEncrypted,
    );

    const signature = createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    const response = await fetch(destination, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CalClone-Event": delivery.event,
        "X-CalClone-Delivery": delivery.id,
        "X-CalClone-Signature": `sha256=${signature}`,
        "Idempotency-Key": delivery.id,
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });

    const responseBody = (await response.text()).slice(0, 4000);

    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: response.ok ? "SUCCESS" : "FAILED",
        responseStatus: response.status,
        responseBody,
        error: response.ok
          ? null
          : `Webhook returned HTTP ${response.status}.`,
        deliveredAt: response.ok ? new Date() : null,
      },
    });

    return response.ok
      ? { success: true }
      : { success: false, error: `Endpoint returned HTTP ${response.status}.` };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Webhook retry failed.";

    await prisma.webhookDelivery.updateMany({
      where: { id: deliveryId, status: "PENDING" },
      data: {
        status: "FAILED",
        error: message.slice(0, 4000),
      },
    });

    console.error("Webhook retry failed:", message);

    return { success: false, error: "Webhook retry failed. Check delivery history." };
  }
}
