
"use server";


import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { z } from "zod";

import { hasGoogleCalendarConflict } from "@/lib/calendar-conflicts";
import { prisma } from "@/lib/prisma";
import { getAvailableSlots } from "@/lib/availability";
import { generateBookingManagementToken } from "@/lib/booking-management-token";
import { syncConfirmedBookingToGoogle } from "@/lib/google-calendar-events";
import { createZoomMeetingForBooking } from "@/lib/zoom-meetings";
import { dispatchBookingWorkflow } from "@/lib/workflows";
import { dispatchBookingWebhooks } from "@/lib/webhooks";

const bookingSchema = z.object({
  username: z.string().min(1).max(80),
  eventSlug: z.string().min(1).max(80),
  attendeeName: z.string().trim().min(2).max(100),
  attendeeEmail: z.string().trim().email().max(255),
  attendeeTimeZone: z.string().min(1).max(100),
  startTime: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.string().trim().max(2000),
      }),
    )
    .max(20)
    .default([]),
});

type BookingInput = z.infer<typeof bookingSchema>;

type CreateBookingResult =
  | {
      success: true;
      bookingId: string;
      manageToken: string;
      meetingUrl: string | null;
    }
  | {
      success: false;
      error: string;
    };

function getWeekStart(date: string) {
  const parsedDate = new Date(`${date}T12:00:00.000Z`);
  const day = parsedDate.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  return addDays(parsedDate, -daysSinceMonday).toISOString().slice(0, 10);
}

function parseQuestionOptions(options: string | null): string[] {
  if (!options) return [];

  try {
    const parsed: unknown = JSON.parse(options);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (option): option is string => typeof option === "string",
    );
  } catch {
    return [];
  }
}

export async function createBooking(
  input: BookingInput,
): Promise<CreateBookingResult> {
  const parsed = bookingSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid booking details.",
    };
  }

  const data = parsed.data;

  try {
    const event = await prisma.eventType.findFirst({
      where: {
        slug: data.eventSlug,
        isActive: true,
        user: {
          username: data.username,
        },
      },
      select: {
        id: true,
        userId: true,
        duration: true,
        bufferBeforeMinutes: true,
        bufferAfterMinutes: true,
        bookingWindowDays: true,
        user: {
          select: {
            timezone: true,
          },
        },
      },
    });

    if (!event) {
      return {
        success: false,
        error: "This event is no longer available.",
      };
    }

    const timezone = event.user.timezone || "UTC";
    const startTime = new Date(data.startTime);

    const availableSlots = await getAvailableSlots({
      username: data.username,
      eventSlug: data.eventSlug,
      days: event.bookingWindowDays,
    });

    const selectedSlot = availableSlots.find(
      (slot) => new Date(slot.startTime).getTime() === startTime.getTime(),
    );

    if (!selectedSlot) {
      return {
        success: false,
        error:
          "This time slot is no longer available. Please select another time.",
      };
    }

    const endTime = new Date(selectedSlot.endTime);

    const externalConflict = await hasGoogleCalendarConflict({
      userId: event.userId,
      startTime,
      endTime,
      bufferBeforeMinutes: event.bufferBeforeMinutes,
      bufferAfterMinutes: event.bufferAfterMinutes,
    });

    if (externalConflict) {
      return {
        success: false,
        error:
          "This time is busy on the host's calendar. Please select another time.",
      };
    }

    // Generate a secret token and store only its hash.
    const managementToken = generateBookingManagementToken();

    const result = await prisma.$transaction(async (tx) => {
      // Serialize bookings for this host to prevent concurrent limit bypasses.
      await tx.$queryRaw`
        SELECT "id"
        FROM "User"
        WHERE "id" = ${event.userId}
        FOR UPDATE
      `;

      const currentEvent = await tx.eventType.findFirst({
        where: {
          id: event.id,
          isActive: true,
        },
        select: {
          id: true,
          meetingProvider: true,
          location: true,
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
          maxBookingsPerDay: true,
          maxBookingsPerWeek: true,
        },
      });

      if (!currentEvent) {
        return {
          success: false as const,
          error: "This event is no longer available.",
        };
      }

      // Load the current active questions from the database.
      const activeQuestions = await tx.eventQuestion.findMany({
        where: {
          eventTypeId: event.id,
          isActive: true,
        },
        orderBy: {
          sortOrder: "asc",
        },
        select: {
          id: true,
          label: true,
          type: true,
          required: true,
          options: true,
        },
      });

      // Reject duplicate submitted question IDs.
      const submittedIds = data.answers.map((answer) => answer.questionId);
      const uniqueSubmittedIds = new Set(submittedIds);

      if (uniqueSubmittedIds.size !== submittedIds.length) {
        return {
          success: false as const,
          error: "Duplicate booking answers were submitted.",
        };
      }

      // Reject answers for questions that do not belong to this event.
      const activeQuestionIds = new Set(
        activeQuestions.map((question) => question.id),
      );

      if (submittedIds.some((id) => !activeQuestionIds.has(id))) {
        return {
          success: false as const,
          error:
            "One or more booking questions are no longer available. Please refresh the page.",
        };
      }

      const submittedAnswers = new Map(
        data.answers.map((answer) => [answer.questionId, answer.answer.trim()]),
      );

      const normalizedAnswers: {
        questionId: string;
        questionLabel: string;
        questionType: string;
        answer: string;
      }[] = [];

      // Validate every active question using its database definition.
      for (const question of activeQuestions) {
        const answer = submittedAnswers.get(question.id) ?? "";

        if (question.required && !answer) {
          return {
            success: false as const,
            error: `Please answer: ${question.label}`,
          };
        }

        if (answer.length > 2000) {
          return {
            success: false as const,
            error: `Your answer to "${question.label}" is too long.`,
          };
        }

        if (answer && question.type === "SELECT") {
          const allowedOptions = parseQuestionOptions(question.options);

          if (!allowedOptions.includes(answer)) {
            return {
              success: false as const,
              error: `Please select a valid option for "${question.label}".`,
            };
          }
        }

        // Store only non-empty answers.
        if (answer) {
          normalizedAnswers.push({
            questionId: question.id,
            questionLabel: question.label,
            questionType: question.type,
            answer,
          });
        }
      }

      // Calculate the host-local day and Monday-to-Monday week.
      const localDate = formatInTimeZone(startTime, timezone, "yyyy-MM-dd");

      const weekStart = getWeekStart(localDate);
      const weekEnd = addDays(new Date(`${weekStart}T12:00:00.000Z`), 7)
        .toISOString()
        .slice(0, 10);

      const dayStart = fromZonedTime(`${localDate}T00:00:00`, timezone);

      const nextDay = addDays(new Date(`${localDate}T12:00:00.000Z`), 1)
        .toISOString()
        .slice(0, 10);

      const dayEnd = fromZonedTime(`${nextDay}T00:00:00`, timezone);

      const weekStartDate = fromZonedTime(`${weekStart}T00:00:00`, timezone);

      const weekEndDate = fromZonedTime(`${weekEnd}T00:00:00`, timezone);

      const activeStatuses = ["PENDING", "CONFIRMED"] as const;

      if (currentEvent.maxBookingsPerDay > 0) {
        const dailyCount = await tx.booking.count({
          where: {
            eventTypeId: event.id,
            status: {
              in: [...activeStatuses],
            },
            startTime: {
              gte: dayStart,
              lt: dayEnd,
            },
          },
        });

        if (dailyCount >= currentEvent.maxBookingsPerDay) {
          return {
            success: false as const,
            error:
              "This event has reached its maximum bookings for the day. Please select another date.",
          };
        }
      }

      if (currentEvent.maxBookingsPerWeek > 0) {
        const weeklyCount = await tx.booking.count({
          where: {
            eventTypeId: event.id,
            status: {
              in: [...activeStatuses],
            },
            startTime: {
              gte: weekStartDate,
              lt: weekEndDate,
            },
          },
        });

        if (weeklyCount >= currentEvent.maxBookingsPerWeek) {
          return {
            success: false as const,
            error:
              "This event has reached its maximum bookings for the week. Please select another week.",
          };
        }
      }

      const existingBookings = await tx.booking.findMany({
        where: {
          hostId: event.userId,
          status: {
            notIn: ["CANCELLED", "REJECTED"],
          },
        },
        include: {
          eventType: {
            select: {
              bufferBeforeMinutes: true,
              bufferAfterMinutes: true,
            },
          },
        },
      });

      const candidateStart = new Date(
        startTime.getTime() - currentEvent.bufferBeforeMinutes * 60_000,
      );

      const candidateEnd = new Date(
        endTime.getTime() + currentEvent.bufferAfterMinutes * 60_000,
      );

      const hasConflict = existingBookings.some((booking) => {
        const existingStart = new Date(
          booking.startTime.getTime() -
            booking.eventType.bufferBeforeMinutes * 60_000,
        );

        const existingEnd = new Date(
          booking.endTime.getTime() +
            booking.eventType.bufferAfterMinutes * 60_000,
        );

        return candidateStart < existingEnd && candidateEnd > existingStart;
      });

      if (hasConflict) {
        return {
          success: false as const,
          error:
            "Sorry, this time has just been booked. Please choose another slot.",
        };
      }

      const booking = await tx.booking.create({
        data: {
          title: "Scheduled meeting",
          startTime,
          endTime,

          // Save meeting details as a booking snapshot.
          meetingProvider: currentEvent.meetingProvider,
          location: currentEvent.location,

          attendeeName: data.attendeeName,
          attendeeEmail: data.attendeeEmail.toLowerCase(),
          attendeeTimeZone: data.attendeeTimeZone,
          notes: data.notes || null,
          hostId: event.userId,
          eventTypeId: event.id,
          manageTokenHash: managementToken.tokenHash,
          manageTokenExpiresAt: managementToken.expiresAt,
          activities: {
            create: {
              action: "CREATED",
              actorType: "ATTENDEE",
              description: "Booking created by attendee.",
            },
          },
          bookingAnswers: {
            create: normalizedAnswers.map((answer) => ({
              questionId: answer.questionId,
              questionLabel: answer.questionLabel,
              questionType: answer.questionType,
              answer: answer.answer,
            })),
          },
        },
        select: {
          id: true,
          meetingProvider: true,
        },
      });

      return {
        success: true as const,
        bookingId: booking.id,
        meetingProvider: booking.meetingProvider,
      };
    });

    if (!result.success) {
      return result;
    }

    // Automatically create a Google Meet link for this event.
    let meetingUrl: string | null = null;

    if (result.meetingProvider === "GOOGLE_MEET") {
      try {
        const meetResult = await syncConfirmedBookingToGoogle(
          result.bookingId,
        );

        meetingUrl = meetResult.meetingUrl ?? null;

        console.log("Google Meet creation result:", meetResult);
      } catch (error) {
        console.error("Automatic Google Meet creation failed:", error);
      }
    }

    if (result.meetingProvider === "ZOOM") {
      try {
        const zoomResult = await createZoomMeetingForBooking(
          result.bookingId,
        );

        meetingUrl = zoomResult.meetingUrl;
      } catch (error) {
        console.error("Automatic Zoom meeting creation failed:", error);
      }
    }
    await dispatchBookingWorkflow(result.bookingId, "BOOKING_CREATED");
    await dispatchBookingWebhooks(result.bookingId, "BOOKING_CREATED");

    return {
      success: true,
      bookingId: result.bookingId,
      manageToken: managementToken.token,
      meetingUrl,
    };
  } catch (error) {
    console.error("Create booking error:", error);

    return {
      success: false,
      error: "Unable to create your booking. Please try again.",
    };
  }
}








