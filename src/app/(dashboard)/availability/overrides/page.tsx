
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { getOrCreateDbUser } from "@/lib/auth";
import OverridesClient from "./overrides-client";

async function DateOverridesContent() {
  const user = await getOrCreateDbUser();

  if (!user) redirect("/");

  const schedules = await prisma.schedule.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      isDefault: true,
    },
    orderBy: [
      { isDefault: "desc" },
      { createdAt: "asc" },
    ],
  });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Date-specific availability
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage holidays, time off, and custom working hours for individual dates.
        </p>
      </div>

      <OverridesClient schedules={schedules} />
    </div>
  );
}

export default function DateOverridesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading date-specific availability...
        </div>
      }
    >
      <DateOverridesContent />
    </Suspense>
  );
}
