import { Suspense } from "react";
import TeamsClient from "./teams-client";

export default function TeamsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading teams...</div>}>
      <TeamsClient />
    </Suspense>
  );
}
