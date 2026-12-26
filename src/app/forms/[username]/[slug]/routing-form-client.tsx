"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitPublicRoutingForm } from "./actions";

type FormField = {
  id: string;
  label: string;
  type: "TEXT" | "EMAIL" | "SELECT" | "RADIO" | "TEXTAREA";
  required: boolean;
  options?: string[];
};

export default function RoutingFormClient({
  username,
  slug,
  fields,
}: {
  username: string;
  slug: string;
  fields: FormField[];
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateAnswer(fieldId: string, value: string) {
    setAnswers((current) => ({ ...current, [fieldId]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      const result = await submitPublicRoutingForm(username, slug, answers);

      if (!result.success) {
        setError(result.error);
        return;
      }

      router.push(result.bookingUrl);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {fields.map((field) => (
        <div key={field.id} className="space-y-2">
          <label
            htmlFor={field.id}
            className="block text-sm font-medium"
          >
            {field.label}
            {field.required && (
              <span className="ml-1 text-destructive">*</span>
            )}
          </label>

          {field.type === "TEXT" && (
            <input
              id={field.id}
              type="text"
              required={field.required}
              maxLength={2000}
              value={answers[field.id] ?? ""}
              onChange={(event) => updateAnswer(field.id, event.target.value)}
              className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          )}

          {field.type === "EMAIL" && (
            <input
              id={field.id}
              type="email"
              required={field.required}
              maxLength={254}
              value={answers[field.id] ?? ""}
              onChange={(event) => updateAnswer(field.id, event.target.value)}
              className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          )}

          {field.type === "TEXTAREA" && (
            <textarea
              id={field.id}
              required={field.required}
              maxLength={2000}
              rows={4}
              value={answers[field.id] ?? ""}
              onChange={(event) => updateAnswer(field.id, event.target.value)}
              className="w-full resize-y rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          )}

          {field.type === "SELECT" && (
            <select
              id={field.id}
              required={field.required}
              value={answers[field.id] ?? ""}
              onChange={(event) => updateAnswer(field.id, event.target.value)}
              className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            >
              <option value="">Choose an option</option>
              {(field.options ?? []).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          )}

          {field.type === "RADIO" && (
            <div className="space-y-3 rounded-lg border bg-background p-3">
              {(field.options ?? []).map((option) => (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-3 text-sm"
                >
                  <input
                    type="radio"
                    name={field.id}
                    value={option}
                    required={field.required}
                    checked={answers[field.id] === option}
                    onChange={() => updateAnswer(field.id, option)}
                    className="size-4 accent-primary"
                  />
                  {option}
                </label>
              ))}
            </div>
          )}
        </div>
      ))}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Continue to booking"}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        Your answers help us direct you to the right booking option.
      </p>
    </form>
  );
}