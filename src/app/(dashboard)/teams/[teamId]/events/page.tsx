
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getTeamDetails } from "../../actions";
import { getTeamEvents } from "../../team-event-actions";
import TeamEventsClient from "./team-events-client";

type PageProps = {
  params: Promise<{ teamId: string }>;
};

async function TeamEventsContent({ params }: PageProps) {
  await connection();

  const { teamId } = await params;

  const [teamResult, eventsResult] = await Promise.all([
    getTeamDetails(teamId),
    getTeamEvents(teamId),
  ]);

  if (!teamResult.success || !eventsResult.success) {
    redirect(`/teams/${teamId}`);
  }

  const { team, currentUserRole } = teamResult;

  return (
    <TeamEventsClient
      teamId={team.id}
      teamSlug={team.slug}
      teamName={team.name}
      currentUserRole={currentUserRole}
      members={team.members.map((member) => ({
        id: member.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
      }))}
      events={eventsResult.events.map((event) => ({
        id: event.id,
        schedulingMode: event.schedulingMode,
        eventType: {
          id: event.eventType.id,
          title: event.eventType.title,
          slug: event.eventType.slug,
          description: event.eventType.description,
          duration: event.eventType.duration,
          isActive: event.eventType.isActive,
          location: event.eventType.location,
          meetingProvider: event.eventType.meetingProvider,
          bookingCount: event.eventType._count.bookings,
        },
        members: event.members,
      }))}
    />
  );
}

export default function TeamEventsPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading team events...
        </div>
      }
    >
      <TeamEventsContent params={params} />
    </Suspense>
  );
}
