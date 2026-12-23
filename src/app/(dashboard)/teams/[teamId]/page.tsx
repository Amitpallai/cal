
import { Suspense } from "react";
import { notFound } from "next/navigation";

import { getTeamDetails } from "../actions";
import TeamDetailsClient from "./team-details-client";

type PageProps = {
  params: Promise<{ teamId: string }>;
};

async function TeamDetailsContent({ params }: PageProps) {
  const { teamId } = await params;
  const result = await getTeamDetails(teamId);

  if (!result.success) {
    if (result.error === "Team not found or you don't have access.") {
      notFound();
    }

    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {result.error}
        </div>
      </div>
    );
  }

  return (
    <TeamDetailsClient
      team={result.team}
      currentUserRole={result.currentUserRole}
    />
  );
}

export default function TeamDetailsPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-muted-foreground">
          Loading team...
        </div>
      }
    >
      <TeamDetailsContent params={params} />
    </Suspense>
  );
}
