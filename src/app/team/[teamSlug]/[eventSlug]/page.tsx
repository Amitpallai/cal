
import { Suspense } from "react";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import TeamBookingClient from "./booking-client";

type PageProps = {
  params: Promise<{
    teamSlug: string;
    eventSlug: string;
  }>;
};

async function TeamEventContent({ params }: PageProps) {
  const { teamSlug, eventSlug } = await params;

  const teamEvent = await prisma.teamEvent.findFirst({
    where: {
      team: {
        slug: teamSlug,
        isActive: true,
      },
      eventType: {
        slug: eventSlug,
        isActive: true,
      },
    },
    select: {
      schedulingMode: true,
      team: {
        select: {
          name: true,
          slug: true,
        },
      },
      eventType: {
        select: {
          title: true,
          description: true,
          duration: true,
          location: true,
          meetingProvider: true,
          questions: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              label: true,
              description: true,
              type: true,
              required: true,
              options: true,
            },
          },
        },
      },
      members: {
        where: {
          teamMember: { isActive: true },
        },
        select: {
          teamMember: {
            select: {
              user: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!teamEvent || teamEvent.members.length === 0) {
    notFound();
  }

  const questions = teamEvent.eventType.questions.map((question) => {
    let options: string[] = [];

    if (question.options) {
      try {
        const parsed: unknown = JSON.parse(question.options);

        if (Array.isArray(parsed)) {
          options = parsed.filter(
            (option): option is string => typeof option === "string",
          );
        }
      } catch {
        options = [];
      }
    }

    return {
      id: question.id,
      label: question.label,
      description: question.description,
      type: question.type,
      required: question.required,
      options,
    };
  });

  return (
    <TeamBookingClient
      teamSlug={teamSlug}
      eventSlug={eventSlug}
      event={{
        teamName: teamEvent.team.name,
        title: teamEvent.eventType.title,
        description: teamEvent.eventType.description,
        duration: teamEvent.eventType.duration,
        location: teamEvent.eventType.location,
        meetingProvider: teamEvent.eventType.meetingProvider,
        schedulingMode: teamEvent.schedulingMode,
        hostNames: teamEvent.members
          .map((member) => member.teamMember.user.name)
          .filter((name): name is string => Boolean(name)),
      }}
      questions={questions}
    />
  );
}

export default function TeamEventPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center p-6">
          <p className="text-sm text-muted-foreground">
            Loading team booking page...
          </p>
        </main>
      }
    >
      <TeamEventContent params={params} />
    </Suspense>
  );
}
