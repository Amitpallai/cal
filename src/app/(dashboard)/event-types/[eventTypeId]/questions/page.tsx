
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  MessageSquareText,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import QuestionsForm from "./questions-form";

type PageProps = {
  params: Promise<{ eventTypeId: string }>;
};

function QuestionsFallback() {
  return (
    <div className="mx-auto max-w-[1000px] space-y-6 p-5 md:p-8">
      <div className="h-7 w-48 animate-pulse rounded bg-muted" />
      <div className="h-24 animate-pulse rounded-xl border bg-muted/40" />
      <div className="h-64 animate-pulse rounded-xl border bg-muted/40" />
    </div>
  );
}

async function EventQuestionsContent({ params }: PageProps) {
  const { eventTypeId } = await params;

  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  const event = await prisma.eventType.findFirst({
    where: {
      id: eventTypeId,
      userId: user.id,
    },
    select: {
      id: true,
      title: true,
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
    },
  });

  if (!event) {
    notFound();
  }

  const initialQuestions = event.questions.map((question) => {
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
      description: question.description ?? "",
      type: question.type as "TEXT" | "TEXTAREA" | "SELECT",
      required: question.required,
      options,
    };
  });

  return (
    <div className="mx-auto w-full max-w-[1000px] space-y-7 p-5 md:p-8">
      <div>
        <Link
          href={`/event-types/${event.id}/settings`}
          className="inline-flex items-center gap-2 text-xs text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to event settings
        </Link>

        <div className="mt-5">
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/event-types" className="hover:text-foreground">
              Event types
            </Link>
            <span>/</span>
            <Link
              href={`/event-types/${event.id}/settings`}
              className="hover:text-foreground"
            >
              Settings
            </Link>
            <span>/</span>
            <span className="text-foreground">Booking questions</span>
          </div>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border bg-card">
                <ClipboardList className="size-5 text-muted-foreground" />
              </div>

              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight">
                  Booking questions
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Customize what attendees tell you when booking.
                </p>
              </div>
            </div>

            <Link
              href={`/event-types/${event.id}/settings`}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border bg-card px-3 text-sm font-medium transition hover:bg-muted"
            >
              Event settings
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MessageSquareText className="size-4" />
          </div>

          <div>
            <h2 className="text-sm font-semibold">
              Questions for {event.title}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Add custom questions to collect the information you need
              before each meeting. You can choose the answer type and
              whether a question is required.
            </p>
            <p className="mt-2 text-xs font-medium text-muted-foreground">
              {initialQuestions.length} active{" "}
              {initialQuestions.length === 1 ? "question" : "questions"}
            </p>
          </div>
        </div>
      </div>

      <QuestionsForm
        eventTypeId={event.id}
        eventTitle={event.title}
        initialQuestions={initialQuestions}
      />
    </div>
  );
}

export default function EventQuestionsPage({ params }: PageProps) {
  return (
    <Suspense fallback={<QuestionsFallback />}>
      <EventQuestionsContent params={params} />
    </Suspense>
  );
}
