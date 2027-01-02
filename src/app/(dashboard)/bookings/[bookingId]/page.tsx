
import { Suspense, type ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Clock,
  Mail,
  User,
  ArrowLeft,
  MapPin,
  MessageSquare,
  ClipboardList,
  Video,
  ExternalLink,
  Hash,
  CheckCircle2,
  CalendarClock,
  Timer,
  ArrowUpRight,
} from "lucide-react";

import BookingActions from "./booking-actions";
import RescheduleForm from "./reschedule-form";
import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";

type PageProps = {
  params: Promise<{
    bookingId: string;
  }>;
};

const statusStyles: Record<string, string> = {
  CONFIRMED:
    "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400",
  PENDING:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400",
  CANCELLED:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400",
  REJECTED:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400",
  COMPLETED:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-400",
};

function DetailItem({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground">
        {icon}
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="mt-1 break-words text-sm font-medium">{children}</div>
      </div>
    </div>
  );
}

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground">
          {icon}
        </div>
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {description && (
            <p className="mt-1 text-xs text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

async function BookingDetailsContent({ params }: PageProps) {
  const { bookingId } = await params;

  const user = await getOrCreateDbUser();

  if (!user) {
    redirect("/sign-in");
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      hostId: user.id,
    },
    include: {
      eventType: {
        select: {
          title: true,
          duration: true,
          location: true,
          slug: true,
        },
      },
      host: {
        select: {
          timezone: true,
        },
      },
      bookingAnswers: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          questionLabel: true,
          questionType: true,
          answer: true,
        },
      },
      activities: {
        orderBy: {
          createdAt: "desc",
        },
        select: {
          action: true,
          actorType: true,
          description: true,
          oldStartTime: true,
          newStartTime: true,
          createdAt: true,
        },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const timezone = booking.host.timezone || "Asia/Kolkata";

  const dateFormatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const timeFormatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const startDate = dateFormatter.format(booking.startTime);
  const startTime = timeFormatter.format(booking.startTime);
  const endTime = timeFormatter.format(booking.endTime);

  const canManage =
    booking.startTime > new Date() &&
    ["PENDING", "CONFIRMED"].includes(booking.status);

  const statusClass =
    statusStyles[booking.status] ||
    "border-border bg-muted text-muted-foreground";

  const statusLabel =
    booking.status.charAt(0) +
    booking.status.slice(1).toLowerCase();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 pb-12 sm:p-6 lg:p-8">
      {/* Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to bookings
        </Link>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/dashboard" className="hover:text-foreground">
            Dashboard
          </Link>
          <span>/</span>
          <Link href="/bookings" className="hover:text-foreground">
            Bookings
          </Link>
          <span>/</span>
          <span className="text-foreground">Details</span>
        </div>
      </div>

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <CalendarCheckIcon />
            Appointment overview
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Booking details
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            View appointment information, attendee details, and responses.
          </p>
        </div>

        <span
          className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${statusClass}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {statusLabel}
        </span>
      </div>

      {/* Main layout */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="min-w-0 space-y-5">
          {/* Appointment overview */}
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b bg-muted/20 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Event type
                  </p>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight">
                    {booking.eventType.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Hosted by you
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-background text-muted-foreground">
                  <CalendarDays className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium">
                  <Timer className="h-3.5 w-3.5 text-muted-foreground" />
                  {booking.eventType.duration} minutes
                </span>
                <span className="inline-flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  {timezone}
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <Section
                icon={<CalendarClock className="h-4 w-4" />}
                title="Appointment schedule"
                description="Date and time are displayed in the host's timezone."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailItem
                    icon={<CalendarDays className="h-4 w-4" />}
                    label="Date"
                  >
                    {startDate}
                  </DetailItem>

                  <DetailItem
                    icon={<Clock className="h-4 w-4" />}
                    label="Time"
                  >
                    <div>
                      {startTime} – {endTime}
                    </div>
                    <p className="mt-1 text-xs font-normal text-muted-foreground">
                      {timezone}
                    </p>
                  </DetailItem>
                </div>

                {booking.eventType.location && (
                  <DetailItem
                    icon={<MapPin className="h-4 w-4" />}
                    label="Meeting location"
                  >
                    {booking.eventType.location}
                  </DetailItem>
                )}

                {booking.meetingUrl && (
                  <DetailItem
                    icon={<Video className="h-4 w-4" />}
                    label="Video meeting"
                  >
                    <a
                      href={booking.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-primary hover:underline"
                    >
                      Join Google Meet
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </DetailItem>
                )}
              </Section>
            </div>
          </section>

          {/* Attendee information */}
          <section className="rounded-xl border bg-card p-5 sm:p-6">
            <Section
              icon={<User className="h-4 w-4" />}
              title="Attendee information"
              description="Contact information provided when booking."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <DetailItem
                  icon={<User className="h-4 w-4" />}
                  label="Full name"
                >
                  {booking.attendeeName}
                </DetailItem>

                <DetailItem
                  icon={<Mail className="h-4 w-4" />}
                  label="Email address"
                >
                  <a
                    href={`mailto:${booking.attendeeEmail}`}
                    className="break-all text-primary hover:underline"
                  >
                    {booking.attendeeEmail}
                  </a>
                </DetailItem>
              </div>

              <DetailItem
                icon={<Clock className="h-4 w-4" />}
                label="Attendee timezone"
              >
                {booking.attendeeTimeZone}
              </DetailItem>

              {booking.notes && (
                <DetailItem
                  icon={<MessageSquare className="h-4 w-4" />}
                  label="Additional notes"
                >
                  <p className="whitespace-pre-wrap font-normal leading-relaxed">
                    {booking.notes}
                  </p>
                </DetailItem>
              )}
            </Section>
          </section>

          {/* Custom questions and answers */}
          <section className="rounded-xl border bg-card p-5 sm:p-6">
            <Section
              icon={<ClipboardList className="h-4 w-4" />}
              title="Booking questions and answers"
              description="Responses submitted by the attendee."
            >
              {booking.bookingAnswers.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-9 text-center">
                  <ClipboardList className="mx-auto h-7 w-7 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">
                    No additional questions
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    No custom questions were answered for this booking.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {booking.bookingAnswers.map((answer, index) => (
                    <div
                      key={`${answer.questionLabel}-${index}`}
                      className="rounded-xl border bg-muted/20 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">
                          {answer.questionLabel}
                        </p>
                        <span className="rounded-md border bg-background px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          {answer.questionType.replaceAll("_", " ")}
                        </span>
                      </div>

                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                        {answer.answer || "No answer provided"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </section>

          {/* Booking activity timeline */}
          <section className="rounded-xl border bg-card p-5 sm:p-6">
            <Section
              icon={<Clock className="h-4 w-4" />}
              title="Booking activity"
              description="A history of changes and actions for this appointment."
            >
              {booking.activities.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  No activity has been recorded yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {booking.activities.map((activity) => (
                    <div key={`${activity.createdAt.toISOString()}-${activity.action}`} className="flex gap-3">
                      <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {activity.description || activity.action.replaceAll("_", " ")}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {activity.actorType.toLowerCase()} Â· {new Intl.DateTimeFormat("en-IN", {
                            timeZone: timezone,
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(activity.createdAt)}
                        </p>
                        {activity.oldStartTime && activity.newStartTime && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {timeFormatter.format(activity.oldStartTime)} → {timeFormatter.format(activity.newStartTime)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </section>
        </div>
        {/* Right sidebar */}
        <aside className="space-y-5">
          {/* Booking reference */}
          <section className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold">Booking reference</h3>
            </div>

            <div className="mt-4 rounded-lg border bg-muted/20 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Booking ID
              </p>
              <p className="mt-2 break-all font-mono text-xs leading-relaxed">
                {booking.id}
              </p>
            </div>
          </section>

          {/* Status */}
          <section className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold">Appointment status</h3>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  booking.status === "CONFIRMED"
                    ? "bg-green-500"
                    : booking.status === "PENDING"
                      ? "bg-amber-500"
                      : booking.status === "COMPLETED"
                        ? "bg-blue-500"
                        : "bg-red-500"
                }`}
              />
              <span className="text-sm font-medium">{statusLabel}</span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {canManage
                ? "This appointment can still be managed, cancelled, or rescheduled."
                : "This appointment can no longer be modified."}
            </p>
          </section>

          {/* Quick information */}
          <section className="rounded-xl border bg-card p-5">
            <h3 className="text-sm font-semibold">Quick information</h3>

            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-medium">
                  {booking.eventType.duration} min
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Questions</span>
                <span className="font-medium">
                  {booking.bookingAnswers.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Manageable</span>
                <span className="font-medium">
                  {canManage ? "Yes" : "No"}
                </span>
              </div>
            </div>

            <Link
              href="/bookings"
              className="mt-5 flex items-center justify-between border-t pt-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              All bookings
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </section>
        </aside>
      </div>

      {/* Booking actions */}
      {canManage && (
        <BookingActions
          bookingId={booking.id}
          status={booking.status}
        />
      )}

      {/* Rescheduling */}
      {canManage ? (
        <RescheduleForm
          bookingId={booking.id}
          username={user.username}
          eventSlug={booking.eventType.slug}
        />
      ) : (
        <p className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
          This appointment can no longer be rescheduled.
        </p>
      )}
    </main>
  );
}

function CalendarCheckIcon() {
  return <CalendarDays className="h-3.5 w-3.5" />;
}

export default function BookingDetailsPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4 p-6">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-10 w-64 animate-pulse rounded bg-muted" />
          <div className="h-48 animate-pulse rounded-xl border bg-muted/30" />
          <p className="text-sm text-muted-foreground">
            Loading booking details...
          </p>
        </div>
      }
    >
      <BookingDetailsContent params={params} />
    </Suspense>
  );
}
