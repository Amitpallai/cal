
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { saveEventQuestions } from "./actions";

type Question = {
  id?: string;
  label: string;
  description: string;
  type: "TEXT" | "TEXTAREA" | "SELECT";
  required: boolean;
  options: string[];
};

type QuestionsFormProps = {
  eventTypeId: string;
  eventTitle: string;
  initialQuestions: Question[];
};

const inputClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20";

const labelClass = "text-sm font-medium text-foreground";

export default function QuestionsForm({
  eventTypeId,
  eventTitle,
  initialQuestions,
}: QuestionsFormProps) {
  const router = useRouter();

  const [questions, setQuestions] = useState<Question[]>(initialQuestions);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateQuestion(index: number, updates: Partial<Question>) {
    setQuestions((current) =>
      current.map((question, i) =>
        i === index ? { ...question, ...updates } : question,
      ),
    );
    setError("");
    setSuccess("");
  }

  function addQuestion() {
    if (questions.length >= 20) {
      setError("You can add a maximum of 20 questions.");
      return;
    }

    setQuestions((current) => [
      ...current,
      {
        label: "",
        description: "",
        type: "TEXT",
        required: false,
        options: [],
      },
    ]);

    setError("");
    setSuccess("");
  }

  function deleteQuestion(index: number) {
    setQuestions((current) => current.filter((_, i) => i !== index));
    setError("");
    setSuccess("");
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction;

    if (target < 0 || target >= questions.length) return;

    setQuestions((current) => {
      const updated = [...current];
      [updated[index], updated[target]] = [
        updated[target],
        updated[index],
      ];
      return updated;
    });

    setError("");
    setSuccess("");
  }

  async function handleSave() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await saveEventQuestions({
        eventTypeId,
        questions,
      });

      if (!result.success) {
        setError(result.error || "Unable to save questions.");
        return;
      }

      setSuccess("Booking questions saved successfully.");
      router.refresh();
    } catch {
      setError("Something went wrong while saving questions.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-24">
      {/* Page introduction */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Event types</span>
            <span>/</span>
            <span className="truncate">{eventTitle}</span>
            <span>/</span>
            <span className="text-foreground">Booking questions</span>
          </div>

          <h2 className="text-xl font-semibold tracking-tight">
            Booking questions
          </h2>

          <p className="text-sm text-muted-foreground">
            Customize the information you collect from attendees when they
            book this event.
          </p>
        </div>

        <button
          type="button"
          onClick={addQuestion}
          disabled={questions.length >= 20 || loading}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
        >
          <Plus className="size-4" />
          Add question
        </button>
      </div>

      {/* Question count */}
      <div className="flex items-center justify-between rounded-lg border bg-card px-4 py-3">
        <div>
          <p className="text-sm font-medium">Your booking form</p>
          <p className="text-xs text-muted-foreground">
            Questions appear in this order on your public booking page.
          </p>
        </div>

        <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">
          {questions.length} / 20
        </span>
      </div>

      {/* Empty state */}
      {questions.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-card px-6 py-16 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted">
            <Plus className="size-5 text-muted-foreground" />
          </div>

          <h3 className="text-sm font-semibold">
            No custom questions yet
          </h3>

          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Add questions to collect additional information from attendees
            before your meeting.
          </p>

          <button
            type="button"
            onClick={addQuestion}
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-muted"
          >
            <Plus className="size-4" />
            Create your first question
          </button>
        </div>
      )}

      {/* Questions */}
      <div className="space-y-3">
        {questions.map((question, index) => (
          <section
            key={question.id ?? `new-${index}`}
            className="overflow-hidden rounded-lg border bg-card shadow-sm"
          >
            {/* Card header */}
            <div className="flex items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-background text-xs font-semibold tabular-nums">
                  {index + 1}
                </div>

                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold">
                    {question.label.trim() || `Question ${index + 1}`}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {question.type === "TEXT"
                      ? "Short text"
                      : question.type === "TEXTAREA"
                        ? "Long text"
                        : "Dropdown"}
                    {" · "}
                    {question.required ? "Required" : "Optional"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveQuestion(index, -1)}
                  disabled={index === 0 || loading}
                  aria-label="Move question up"
                  title="Move up"
                  className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowUp className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={() => moveQuestion(index, 1)}
                  disabled={index === questions.length - 1 || loading}
                  aria-label="Move question down"
                  title="Move down"
                  className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowDown className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={() => deleteQuestion(index)}
                  disabled={loading}
                  aria-label="Delete question"
                  title="Delete question"
                  className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>

            {/* Card body */}
            <div className="space-y-5 p-4 sm:p-5">
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <label className={labelClass}>
                    Question label
                  </label>

                  <input
                    value={question.label}
                    onChange={(e) =>
                      updateQuestion(index, { label: e.target.value })
                    }
                    placeholder="e.g. What would you like to discuss?"
                    maxLength={200}
                    disabled={loading}
                    className={inputClass}
                  />

                  <p className="text-xs text-muted-foreground">
                    The question attendees will see.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className={labelClass}>
                    Description
                    <span className="ml-1 font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </label>

                  <input
                    value={question.description}
                    onChange={(e) =>
                      updateQuestion(index, {
                        description: e.target.value,
                      })
                    }
                    placeholder="Add additional instructions"
                    maxLength={300}
                    disabled={loading}
                    className={inputClass}
                  />

                  <p className="text-xs text-muted-foreground">
                    Help attendees understand what to enter.
                  </p>
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <label className={labelClass}>
                    Answer type
                  </label>

                  <div className="relative">
                    <select
                      value={question.type}
                      disabled={loading}
                      onChange={(e) => {
                        const type = e.target.value as Question["type"];

                        updateQuestion(index, {
                          type,
                          options:
                            type === "SELECT"
                              ? question.options.length >= 2
                                ? question.options
                                : ["Option 1", "Option 2"]
                              : [],
                        });
                      }}
                      className={`${inputClass} appearance-none pr-9`}
                    >
                      <option value="TEXT">Short text</option>
                      <option value="TEXTAREA">Long text</option>
                      <option value="SELECT">Dropdown</option>
                    </select>

                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>

                <div className="flex items-end">
                  <label className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2 transition-colors hover:bg-muted/40">
                    <div>
                      <p className="text-sm font-medium">
                        Required question
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Attendees must answer this question.
                      </p>
                    </div>

                    <input
                      type="checkbox"
                      checked={question.required}
                      disabled={loading}
                      onChange={(e) =>
                        updateQuestion(index, {
                          required: e.target.checked,
                        })
                      }
                      className="size-4 shrink-0 accent-primary"
                    />
                  </label>
                </div>
              </div>

              {/* Dropdown options */}
              {question.type === "SELECT" && (
                <div className="space-y-2 rounded-md border bg-muted/20 p-4">
                  <label className={labelClass}>
                    Dropdown options
                  </label>

                  <p className="text-xs text-muted-foreground">
                    Enter one option per line.
                  </p>

                  <textarea
                    value={question.options.join("\n")}
                    onChange={(e) =>
                      updateQuestion(index, {
                        options: e.target.value.split("\n"),
                      })
                    }
                    rows={4}
                    disabled={loading}
                    placeholder={"Option 1\nOption 2"}
                    className={`${inputClass} min-h-24 resize-y`}
                  />
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      {/* Feedback */}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-green-600/20 bg-green-500/5 px-4 py-3 text-sm text-green-700 dark:text-green-400"
        >
          <Check className="size-4 shrink-0" />
          {success}
        </div>
      )}

      {/* Sticky save bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:left-[240px]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <p className="hidden text-xs text-muted-foreground sm:block">
            Changes are applied after saving.
          </p>

          <button
            type="button"
            onClick={handleSave}
            disabled={loading}
            className="ml-auto inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
          >
            <Save className="size-4" />
            {loading ? "Saving..." : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
