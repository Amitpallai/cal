
import { Suspense } from "react";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import PublicBookingPage from "./booking-client";

type PageProps = {
  params: Promise<{
    username: string;
    eventSlug: string;
  }>;
};

async function PublicEventContent({ params }: PageProps) {
  const { username, eventSlug } = await params;

  const event = await prisma.eventType.findFirst({
    where: {
      slug: eventSlug,
      isActive: true,
      user: {
        username,
      },
    },
    select: {
      title: true,
      description: true,
      duration: true,
      location: true,
      meetingProvider: true,
      allowRecurring: true,
      maxOccurrences: true,
      questions: {
        where: {
          isActive: true,
        },
        orderBy: {
          sortOrder: "asc",
        },
        select: {
          id: true,
          label: true,
          description: true,
          type: true,
          required: true,
          options: true,
        },
      },
      user: {
        select: {
          username: true,
          name: true,
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const questions = event.questions.map((question) => {
    let options: string[] = [];

    if (question.options) {
      try {
        const parsed: unknown = JSON.parse(question.options);

        if (Array.isArray(parsed)) {
          options = parsed.filter(
            (option): option is string =>
              typeof option === "string",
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
    <PublicBookingPage
      username={username}
      eventSlug={eventSlug}
      event={{
        title: event.title,
        description: event.description,
        duration: event.duration,
        location: event.location,
        meetingProvider: event.meetingProvider,
        hostName: event.user.name,
        hostUsername: event.user.username,
        allowRecurring: event.allowRecurring,
        maxOccurrences: event.maxOccurrences,
      }}
      questions={questions}
    />
  );
}

export default function PublicEventPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center p-6">
          <p className="text-sm text-muted-foreground">
            Loading booking page...
          </p>
        </main>
      }
    >
      <PublicEventContent params={params} />
    </Suspense>
  );
}

