
"use server";

import { dispatchBookingWorkflow } from "@/lib/workflows";
import { dispatchBookingWebhooks } from "@/lib/webhooks";

import { z } from "zod";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { getMemberSlots } from "@/lib/team-availability";
import { hasGoogleCalendarConflict } from "@/lib/calendar-conflicts";
import { generateBookingManagementToken } from "@/lib/booking-management-token";
import { syncConfirmedBookingToGoogle } from "@/lib/google-calendar-events";

const bookingSchema = z.object({
  teamSlug: z.string().trim().min(1).max(80),
  eventSlug: z.string().trim().min(1).max(80),
  attendeeName: z.string().trim().min(2).max(100),
  attendeeEmail: z.string().trim().email().max(254),
  attendeeTimeZone: z.string().trim().min(1).max(100),
  startTime: z.string().datetime(),
  notes: z.string().trim().max(1000).optional().default(""),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.string().max(2000),
      }),
    )
    .max(30)
    .default([]),
});

type BookingInput = z.infer<typeof bookingSchema>;

function getWeekStart(date: string) {
  const value = new Date(`${date}T00:00:00.000Z`);
  const day = value.getUTCDay();
  const difference = day === 0 ? 6 : day - 1;

  value.setUTCDate(value.getUTCDate() - difference);

  return value.toISOString().slice(0, 10);
}

function addDaysToDateString(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);

  return value.toISOString().slice(0, 10);
}

function hasConflict(
  startTime: Date,
  endTime: Date,
  newBufferBefore: number,
  newBufferAfter: number,
  bookings: Array<{
    startTime: Date;
    endTime: Date;
    eventType: {
      bufferBeforeMinutes: number;
      bufferAfterMinutes: number;
    };
  }>,
) {
  const proposedStart =
    startTime.getTime() - newBufferBefore * 60_000;

  const proposedEnd =
    endTime.getTime() + newBufferAfter * 60_000;

  return bookings.some((booking) => {
    const existingStart =
      booking.startTime.getTime() -
      booking.eventType.bufferBeforeMinutes * 60_000;

    const existingEnd =
      booking.endTime.getTime() +
      booking.eventType.bufferAfterMinutes * 60_000;

    return proposedStart < existingEnd && proposedEnd > existingStart;
  });
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Unable to create your booking.";
}

export async function createTeamBooking(input: BookingInput) {
  const parsed = bookingSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Please check your booking details.",
    };
  }

  const data = parsed.data;
  const startTime = new Date(data.startTime);

  if (!Number.isFinite(startTime.getTime())) {
    return {
      success: false,
      error: "Invalid booking time.",
    };
  }


  const teamEvent = await prisma.teamEvent.findFirst({
    where: {
      team: {
        slug: data.teamSlug,
        isActive: true,
      },
      eventType: {
        slug: data.eventSlug,
        isActive: true,
      },
    },
    select: {
      id: true,
      schedulingMode: true,
      team: {
        select: {
          id: true,
          slug: true,
          name: true,
        },
      },
      eventType: {
        select: {
          id: true,
          title: true,
          duration: true,
          bufferBeforeMinutes: true,
          bufferAfterMinutes: true,
          minimumNoticeMinutes: true,
          bookingWindowDays: true,
          maxBookingsPerDay: true,
          maxBookingsPerWeek: true,
          meetingProvider: true,
          location: true,
          questions: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              label: true,
              type: true,
              required: true,
              options: true,
            },
          },
        },
      },
      members: {
        where: {
          teamMember: {
            isActive: true,
          },
        },
        select: {
          teamMember: {
            select: {
              user: {
                select: {
                  id: true,
                  timezone: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!teamEvent || teamEvent.members.length === 0) {
    return {
      success: false,
      error: "This team booking is no longer available.",
    };
  }

  const event = teamEvent.eventType;

  const endTime = new Date(
    startTime.getTime() + event.duration * 60_000,
  );

  const now = new Date();

  const earliestAllowed = new Date(
    now.getTime() + event.minimumNoticeMinutes * 60_000,
  );

  const latestAllowed = new Date(
    now.getTime() +
      Math.min(event.bookingWindowDays, 90) * 24 * 60 * 60_000,
  );

  if (startTime < earliestAllowed || startTime > latestAllowed) {
    return {
      success: false,
      error: "This time is outside the permitted booking window.",
    };
  }

  const memberUsers = teamEvent.members
    .map(({ teamMember }) => teamMember.user)
    .sort((a, b) => a.id.localeCompare(b.id));

  const memberSlots = await Promise.all(
    memberUsers.map((member) =>
      getMemberSlots({
        userId: member.id,
        timezone: member.timezone || "UTC",
        event: {
          id: event.id,
          duration: event.duration,
          bufferBeforeMinutes: event.bufferBeforeMinutes,
          bufferAfterMinutes: event.bufferAfterMinutes,
          minimumNoticeMinutes: event.minimumNoticeMinutes,
          bookingWindowDays: event.bookingWindowDays,
          maxBookingsPerDay: event.maxBookingsPerDay,
          maxBookingsPerWeek: event.maxBookingsPerWeek,
        },
        days: 90,
      }),
    ),
  );

  const requestedStart = startTime.toISOString();

  let selectedHosts: string[] = [];

  if (teamEvent.schedulingMode === "COLLECTIVE") {
    const everyMemberAvailable = memberSlots.every((slots) =>
      slots.some((slot) => slot.startTime === requestedStart),
    );

    if (!everyMemberAvailable) {
      return {
        success: false,
        error: "That time is no longer available for the whole team.",
      };
    }

    selectedHosts = memberUsers.map((member) => member.id);
  } else {
    const availableMembers = memberUsers.filter((member, index) =>
      memberSlots[index].some(
        (slot) => slot.startTime === requestedStart,
      ),
    );

    if (availableMembers.length === 0) {
      return {
        success: false,
        error: "That time is no longer available. Please select another.",
      };
    }

    // Prefer the member with the fewest recent bookings.
    const availableMemberIds = availableMembers.map(
      (member) => member.id,
    );

    const recentBookings = await prisma.booking.findMany({
      where: {
        OR: [
          { hostId: { in: availableMemberIds } },
          {
            teamHosts: {
              some: {
                userId: { in: availableMemberIds },
              },
            },
          },
        ],
        status: { in: ["PENDING", "CONFIRMED"] },
        startTime: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60_000),
        },
      },
      select: {
        hostId: true,
        teamHosts: {
          select: { userId: true },
        },
      },
    });

    const counts = new Map<string, number>();

    for (const member of availableMembers) {
      counts.set(member.id, 0);
    }

    for (const booking of recentBookings) {
      const hosts = new Set([
        booking.hostId,
        ...booking.teamHosts.map((host) => host.userId),
      ]);

      for (const hostId of hosts) {
        if (counts.has(hostId)) {
          counts.set(hostId, (counts.get(hostId) ?? 0) + 1);
        }
      }
    }

    availableMembers.sort((a, b) => {
      const countDifference =
        (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0);

      return countDifference || a.id.localeCompare(b.id);
    });

    selectedHosts = [availableMembers[0].id];
  }

  const primaryHostId = selectedHosts[0];

  if (!primaryHostId) {
    return {
      success: false,
      error: "No available team member was found.",
    };
  }

  const questionMap = new Map(
    event.questions.map((question) => [question.id, question]),
  );

  const seenQuestionIds = new Set<string>();

  for (const answer of data.answers) {
    if (
      seenQuestionIds.has(answer.questionId) ||
      !questionMap.has(answer.questionId)
    ) {
      return {
        success: false,
        error: "Invalid booking questions.",
      };
    }

    seenQuestionIds.add(answer.questionId);
  }

  for (const question of event.questions) {
    const answer = data.answers.find(
      (item) => item.questionId === question.id,
    );

    const value = answer?.answer.trim() ?? "";

    if (question.required && !value) {
      return {
        success: false,
        error: `Please answer: ${question.label}`,
      };
    }

    if (value && question.type.toUpperCase() === "SELECT") {
      let options: string[] = [];

      try {
        const parsedOptions: unknown = question.options
          ? JSON.parse(question.options)
          : [];

        if (Array.isArray(parsedOptions)) {
          options = parsedOptions.filter(
            (option): option is string =>
              typeof option === "string",
          );
        }
      } catch {
        options = [];
      }

      if (!options.includes(value)) {
        return {
          success: false,
          error: `Invalid answer for: ${question.label}`,
        };
      }
    }
  }

  // Recheck Google Calendar for every selected host immediately
  // before starting the database transaction.
  try {
    const calendarConflicts = await Promise.all(
      selectedHosts.map((userId) =>
        hasGoogleCalendarConflict({
          userId,
          startTime,
          endTime,
          bufferBeforeMinutes: event.bufferBeforeMinutes,
          bufferAfterMinutes: event.bufferAfterMinutes,
        }),
      ),
    );

    if (calendarConflicts.some(Boolean)) {
      return {
        success: false,
        error:
          "A team member's calendar has just become busy at this time. Please select another slot.",
      };
    }
  } catch (error) {
    console.error("Final team calendar availability check failed:", error);

    return {
      success: false,
      error:
        "We couldn't verify the team's calendars. Please try again shortly.",
    };
  }

  const tokenData = generateBookingManagementToken();

  let bookingId = "";

  try {
    bookingId = await prisma.$transaction(
      async (tx) => {
        // Lock every selected host in a consistent order.
        for (const userId of [...selectedHosts].sort()) {
          await tx.$queryRaw`
            SELECT id FROM "User"
            WHERE id = ${userId}
            FOR UPDATE
          `;
        }

        // Recheck team membership after acquiring locks.
        const currentMembers = await tx.teamEventMember.findMany({
          where: {
            teamEventId: teamEvent.id,
            teamMember: {
              isActive: true,
              userId: { in: selectedHosts },
            },
          },
          select: {
            teamMember: {
              select: { userId: true },
            },
          },
        });

        const stillActive = new Set(
          currentMembers.map(
            (member) => member.teamMember.userId,
          ),
        );

        if (selectedHosts.some((id) => !stillActive.has(id))) {
          throw new Error(
            "A selected team member is no longer active.",
          );
        }

        const conflictsByHost = await tx.booking.findMany({
          where: {
            OR: [
              { hostId: { in: selectedHosts } },
              {
            teamHosts: {
                  some: {
                    userId: { in: selectedHosts },
                  },
                },
              },
            ],
            status: { notIn: ["CANCELLED", "REJECTED"] },
            startTime: {
              lt: new Date(
                endTime.getTime() +
                  (event.bufferAfterMinutes + 24 * 60) * 60_000,
              ),
            },
            endTime: {
              gt: new Date(
                startTime.getTime() -
                  (event.bufferBeforeMinutes + 24 * 60) * 60_000,
              ),
            },
          },
          include: {
            teamHosts: {
              select: { userId: true },
            },
            eventType: {
              select: {
                bufferBeforeMinutes: true,
                bufferAfterMinutes: true,
              },
            },
          },
        });

        for (const userId of selectedHosts) {
          const memberBookings = conflictsByHost.filter(
            (booking) =>
              booking.hostId === userId ||
              booking.teamHosts.some(
                (host) => host.userId === userId,
              ),
          );

          if (
            hasConflict(
              startTime,
              endTime,
              event.bufferBeforeMinutes,
              event.bufferAfterMinutes,
              memberBookings,
            )
          ) {
            throw new Error(
              "That time was just booked by someone else. Please choose another.",
            );
          }

          // Recheck per-member event limits under the same lock.
          const member = memberUsers.find(
            (item) => item.id === userId,
          );

          const timezone = member?.timezone || "UTC";

          const localDate = formatInTimeZone(
            startTime,
            timezone,
            "yyyy-MM-dd",
          );

          const weekStart = getWeekStart(localDate);

          const dayStart = fromZonedTime(
            `${localDate}T00:00:00`,
            timezone,
          );

          const nextLocalDate = addDaysToDateString(
            localDate,
            1,
          );

          const nextDay = fromZonedTime(
            `${nextLocalDate}T00:00:00`,
            timezone,
          );

          const dayCount = await tx.booking.count({
            where: {
              eventTypeId: event.id,
              status: { in: ["PENDING", "CONFIRMED"] },
              startTime: {
                gte: dayStart,
                lt: nextDay,
              },
              OR: [
                { hostId: userId },
                {
            teamHosts: {
                    some: { userId },
                  },
                },
              ],
            },
          });

          if (
            event.maxBookingsPerDay > 0 &&
            dayCount >= event.maxBookingsPerDay
          ) {
            throw new Error(
              "A team member has reached their daily booking limit.",
            );
          }

          if (event.maxBookingsPerWeek > 0) {
            const weekEndDate = addDaysToDateString(
              weekStart,
              7,
            );

            const weekStartTime = fromZonedTime(
              `${weekStart}T00:00:00`,
              timezone,
            );

            const weekEndTime = fromZonedTime(
              `${weekEndDate}T00:00:00`,
              timezone,
            );

            const weekCount = await tx.booking.count({
              where: {
                eventTypeId: event.id,
                status: { in: ["PENDING", "CONFIRMED"] },
                startTime: {
                  gte: weekStartTime,
                  lt: weekEndTime,
                },
                OR: [
                  { hostId: userId },
                  {
            teamHosts: {
                      some: { userId },
                    },
                  },
                ],
              },
            });

            if (weekCount >= event.maxBookingsPerWeek) {
              throw new Error(
                "A team member has reached their weekly booking limit.",
              );
            }
          }
        }

        const booking = await tx.booking.create({
          data: {
            title: event.title,
            startTime,
            endTime,
            status: "CONFIRMED",
            attendeeName: data.attendeeName,
            attendeeEmail: data.attendeeEmail.toLowerCase(),
            attendeeTimeZone: data.attendeeTimeZone,
            notes: data.notes || null,
            meetingProvider: event.meetingProvider,
            location: event.location,
            hostId: primaryHostId,
            eventTypeId: event.id,
            manageTokenHash: tokenData.tokenHash,
            manageTokenExpiresAt: tokenData.expiresAt,
            activities: {
              create: {
                action: "CREATED",
                actorType: "ATTENDEE",
                description: "Team booking created by attendee.",
              },
            },
            teamHosts: {
              create: selectedHosts
                .filter((userId) => userId !== primaryHostId)
                .map((userId) => ({ userId })),
            },
            bookingAnswers: {
              create: data.answers
                .filter((answer) => answer.answer.trim())
                .map((answer) => {
                  const question = questionMap.get(
                    answer.questionId,
                  )!;

                  return {
                    questionId: question.id,
                    questionLabel: question.label,
                    questionType: question.type,
                    answer: answer.answer.trim(),
                  };
                }),
            },
          },
          select: { id: true },
        });

        return booking.id;
      },
      {
        maxWait: 10_000,
        timeout: 20_000,
      },
    );
  } catch (error) {
    console.error("Team booking transaction failed:", error);

    return {
      success: false,
      error: getErrorMessage(error),
    };
  }

  // Synchronize the confirmed booking with connected calendars.
  try {
    await syncConfirmedBookingToGoogle(bookingId);
  } catch (error) {
    console.error("Team booking calendar sync failed:", error);
  }

  await dispatchBookingWorkflow(bookingId, "BOOKING_CREATED");
  await dispatchBookingWebhooks(bookingId, "BOOKING_CREATED");
  await dispatchBookingWorkflow(bookingId, "BOOKING_CONFIRMED");
  await dispatchBookingWebhooks(bookingId, "BOOKING_CONFIRMED");

  revalidatePath(`/team/${data.teamSlug}/${data.eventSlug}`);

  return {
    success: true,
    bookingId,
    manageUrl: `/manage-booking?token=${encodeURIComponent(
      tokenData.token,
    )}`,
  };
}






