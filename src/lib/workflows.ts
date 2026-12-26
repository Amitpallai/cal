import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { prisma } from "@/lib/prisma";
import { decryptCalendarToken } from "@/lib/calendar-encryption";

type BookingWorkflowTrigger =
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

  // Only allow global-unicast IPv6 addresses.
  if (normalized.startsWith("::ffff:")) return false;

  const firstHextet = parseInt(normalized.split(":")[0] || "0", 16);

  if (!Number.isFinite(firstHextet)) return false;

  // Global unicast: 2000::/3.
  if (firstHextet < 0x2000 || firstHextet > 0x3fff) return false;

  // Documentation and special-purpose ranges.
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
    url.port && url.port !== "443"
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

export async function dispatchBookingWorkflow(
  bookingId: string,
  trigger: BookingWorkflowTrigger,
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
        notes: true,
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
      console.error("Workflow dispatch: booking not found:", bookingId);
      return;
    }

    const workflows = await prisma.workflow.findMany({
      where: {
        userId: booking.hostId,
        trigger,
        isActive: true,
      },
      select: {
        id: true,
        webhookUrl: true,
        webhookSecretEncrypted: true,
      },
    });

    const payload = {
      id: `${trigger.toLowerCase()}_${booking.id}_${booking.updatedAt.getTime()}`,
      event: trigger,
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
        notes: booking.notes,
        meetingUrl: booking.meetingUrl,
        meetingProvider: booking.meetingProvider,
        location: booking.location,
        eventTypeId: booking.eventTypeId,
        hostId: booking.hostId,
        createdAt: booking.createdAt.toISOString(),
        updatedAt: booking.updatedAt.toISOString(),
      },
    };

    for (const workflow of workflows) {
      const idempotencyKey = [
        workflow.id,
        booking.id,
        trigger,
        booking.updatedAt.getTime(),
      ].join(":");

      let run;

      try {
        run = await prisma.workflowRun.create({
          data: {
            workflowId: workflow.id,
            bookingId: booking.id,
            idempotencyKey,
            payload,
            status: "PENDING",
            attempts: 1,
            startedAt: new Date(),
          },
          select: { id: true },
        });
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2002"
        ) {
          continue;
        }

        throw error;
      }

      try {
        const destination = await validateWebhookDestination(
          workflow.webhookUrl,
        );

        const body = JSON.stringify(payload);
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "X-CalClone-Event": trigger,
          "X-CalClone-Delivery": run.id,
          "Idempotency-Key": idempotencyKey,
        };

        if (workflow.webhookSecretEncrypted) {
          const secret = decryptCalendarToken(
            workflow.webhookSecretEncrypted,
          );

          const signature = createHmac("sha256", secret)
            .update(body)
            .digest("hex");

          headers["X-CalClone-Signature"] = `sha256=${signature}`;
        }

        const response = await fetch(destination, {
          method: "POST",
          headers,
          body,
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        });

        const responseBody = (await response.text()).slice(0, 4000);

        await prisma.workflowRun.update({
          where: { id: run.id },
          data: {
            status: response.ok ? "SUCCESS" : "FAILED",
            responseStatus: response.status,
            responseBody,
            error: response.ok
              ? null
              : `Webhook returned HTTP ${response.status}.`,
            completedAt: new Date(),
          },
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Webhook delivery failed.";

        await prisma.workflowRun.update({
          where: { id: run.id },
          data: {
            status: "FAILED",
            error: message.slice(0, 4000),
            completedAt: new Date(),
          },
        });

        console.error("Workflow webhook delivery failed:", message);
      }
    }
  } catch (error) {
    // Workflow failures must never break the booking operation.
    console.error("Booking workflow dispatch failed:", error);
  }
}
