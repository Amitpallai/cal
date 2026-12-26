import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTeamAuditLogs } from "../../actions";

type Props = {
  params: Promise<{ teamId: string }>;
};

async function AuditContent({ params }: Props) {
  const { teamId } = await params;
  const result = await getTeamAuditLogs(teamId);

  if (!result.success) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <Link href={`/teams/${teamId}`} className="text-sm text-muted-foreground hover:text-foreground">
        ← Back to team
      </Link>

      <div>
        <h1 className="text-2xl font-semibold">Team audit log</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Activity history for {result.teamName}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border">
        {result.logs.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No activity recorded yet.</p>
        ) : (
          result.logs.map((log) => (
            <div key={log.id} className="border-b p-4 last:border-b-0">
              <p className="font-medium">{log.description || log.action.replaceAll("_", " ")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {log.actor.name || log.actor.email} · {log.entityType}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {new Date(log.createdAt).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
    </main>
  );
}

export default function TeamAuditPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading audit logs...</div>}>
      <AuditContent params={params} />
    </Suspense>
  );
}
