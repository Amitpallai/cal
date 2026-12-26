export const instant = false;

import { notFound } from "next/navigation";
import { getPublicRoutingForm } from "./actions";
import RoutingFormClient from "./routing-form-client";

export default async function PublicRoutingFormPage({
  params,
}: {
  params: Promise<{ username: string; slug: string }>;
}) {
  const { username, slug } = await params;
  const result = await getPublicRoutingForm(username, slug);

  if (!result.success) notFound();

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            CalClone
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {result.form.title}
          </h1>
          {result.form.description && (
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {result.form.description}
            </p>
          )}
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <RoutingFormClient
            username={username}
            slug={slug}
            fields={result.form.fields}
          />
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Powered by CalClone
        </p>
      </div>
    </main>
  );
}