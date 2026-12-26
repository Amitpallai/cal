"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

import {
  createRoutingForm,
  deleteRoutingForm,
  getRoutingFormData,
  setRoutingFormPublished,
  updateRoutingForm,
} from "./actions";

type Data = Extract<
  Awaited<ReturnType<typeof getRoutingFormData>>,
  { success: true }
>;

type FormItem = Data["forms"][number];
type Destination = Data["destinations"][number];

type FieldType = "TEXT" | "EMAIL" | "SELECT" | "RADIO" | "TEXTAREA";

type FormField = {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
};

type RoutingRule = {
  fieldId: string;
  value: string;
  eventTypeId: string;
};

const buttonClass =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

const fieldTypes: { value: FieldType; label: string }[] = [
  { value: "TEXT", label: "Short text" },
  { value: "EMAIL", label: "Email" },
  { value: "TEXTAREA", label: "Long text" },
  { value: "SELECT", label: "Dropdown" },
  { value: "RADIO", label: "Multiple choice" },
];

function makeField(): FormField {
  return {
    id: crypto.randomUUID(),
    label: "New question",
    type: "TEXT",
    required: false,
  };
}

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export default function RoutingFormsClient() {
  const [forms, setForms] = useState<FormItem[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [fields, setFields] = useState<FormField[]>([{ id: "initial-question", label: "New question", type: "TEXT", required: false }]);
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [fallbackEventTypeId, setFallbackEventTypeId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getRoutingFormData();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setForms(result.forms);
      setDestinations(result.destinations);
      setUsername(result.username);
    } catch {
      setError("Unable to load routing forms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function resetEditor() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setSlug("");
    setFields([makeField()]);
    setRules([]);
    setFallbackEventTypeId("");
  }

  function openCreate() {
    resetEditor();
    setError("");
    setSuccessMessage("");
    setEditingId("new");
  }

  function openEdit(form: FormItem) {
    setEditingId(form.id);
    setTitle(form.title);
    setDescription(form.description ?? "");
    setSlug(form.slug);
    setFields(form.fields as unknown as FormField[]);
    setRules(form.rules as unknown as RoutingRule[]);
    setFallbackEventTypeId(form.fallbackEventTypeId ?? "");
    setError("");
    setSuccessMessage("");
  }

  function updateField(index: number, patch: Partial<FormField>) {
    setFields((current) =>
      current.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    );
  }

  function removeField(index: number) {
    const removed = fields[index];
    setFields((current) => current.filter((_, i) => i !== index));
    if (removed) {
      setRules((current) => current.filter((rule) => rule.fieldId !== removed.id));
    }
  }

  function addRule() {
    const usableField = fields.find(
      (field) => field.type === "SELECT" || field.type === "RADIO",
    );

    if (!usableField) {
      setError("Add a dropdown or multiple-choice question before creating a rule.");
      return;
    }

    setRules((current) => [
      ...current,
      {
        fieldId: usableField.id,
        value: usableField.options?.[0] ?? "",
        eventTypeId: destinations[0]?.id ?? "",
      },
    ]);
    setError("");
  }

  function updateRule(index: number, patch: Partial<RoutingRule>) {
    setRules((current) =>
      current.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)),
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim() || !slug.trim()) {
      setError("Enter a form title and URL slug.");
      return;
    }

    if (fields.length === 0) {
      setError("Add at least one question.");
      return;
    }

    if (rules.some((rule) => !rule.eventTypeId || !rule.value.trim())) {
      setError("Complete every routing rule or remove the incomplete rule.");
      return;
    }

    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const input = {
        title: title.trim(),
        description: description.trim(),
        slug: slug.trim(),
        fields,
        rules,
        fallbackEventTypeId: fallbackEventTypeId || null,
      };

      const result =
        editingId && editingId !== "new"
          ? await updateRoutingForm(editingId, input)
          : await createRoutingForm(input);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setSuccessMessage(
        editingId === "new"
          ? "Routing form created."
          : "Routing form updated.",
      );
      resetEditor();
      await loadData();
    } catch {
      setError("Could not save this routing form.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublished(form: FormItem) {
    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const result = await setRoutingFormPublished(form.id, !form.isPublished);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setSuccessMessage(
        form.isPublished ? "Form unpublished." : "Form published.",
      );
      await loadData();
    } catch {
      setError("Could not change publishing status.");
    } finally {
      setBusy(false);
    }
  }

  async function removeForm(form: FormItem) {
    if (
      !window.confirm(
        `Delete "${form.title}"? Its saved submissions will also be deleted.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      const result = await deleteRoutingForm(form.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      if (editingId === form.id) resetEditor();
      setSuccessMessage("Routing form deleted.");
      await loadData();
    } catch {
      setError("Could not delete this form.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(form: FormItem) {
    const url = `${window.location.origin}/forms/${username}/${form.slug}`;

    try {
      await navigator.clipboard.writeText(url);
      setSuccessMessage("Public form link copied.");
      setError("");
    } catch {
      setError("Could not copy the link. Please copy it from the address manually.");
    }
  }

  const publishedCount = forms.filter((form) => form.isPublished).length;
  const totalSubmissions = forms.reduce(
    (total, form) => total + form._count.submissions,
    0,
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 p-5 md:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <GitBranch className="h-4 w-4" />
            Automation
            <span>/</span>
            <span className="text-foreground">Routing forms</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Routing forms
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Qualify visitors and direct them to the right booking page.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading || busy}
            className={buttonClass}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreate}
            disabled={loading || busy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create form
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm"
        >
          <Check className="h-4 w-4 text-green-600" />
          {successMessage}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total forms</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{forms.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Published forms</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{publishedCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total submissions</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{totalSubmissions}</p>
        </div>
      </section>

      {destinations.length === 0 && !loading && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          Create an active personal or team event type before configuring a
          routing destination.
        </div>
      )}

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Your forms</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Published forms are available through their public links.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading routing forms...
          </div>
        ) : forms.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <GitBranch className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-4 text-sm font-semibold">No routing forms yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Create a form to ask visitors questions and send them to the
              appropriate booking page.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              Create your first form
            </button>
          </div>
        ) : (
          <div className="divide-y">
            {forms.map((form) => (
              <div
                key={form.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{form.title}</h3>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        form.isPublished
                          ? "bg-green-500/10 text-green-700 dark:text-green-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {form.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  {form.description && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {form.description}
                    </p>
                  )}
                  <p className="mt-2 truncate text-xs text-muted-foreground">
                    /forms/{username}/{form.slug}
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <Activity className="h-3.5 w-3.5" />
                    {form._count.submissions} submissions
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyLink(form)}
                    disabled={busy || !form.isPublished}
                    className={buttonClass}
                    title={form.isPublished ? "Copy public link" : "Publish this form first"}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy link
                  </button>
                  {form.isPublished && (
                    <a
                      href={`/forms/${username}/${form.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonClass}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(form)}
                    disabled={busy}
                    className={buttonClass}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void togglePublished(form)}
                    disabled={busy}
                    className={buttonClass}
                  >
                    {form.isPublished ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeForm(form)}
                    disabled={busy}
                    aria-label={`Delete ${form.title}`}
                    className="rounded-lg border border-destructive/30 p-2 text-destructive hover:bg-destructive/5 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editingId && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b p-5">
            <div>
              <h2 className="font-semibold">
                {editingId === "new" ? "Create routing form" : "Edit routing form"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Configure questions and where visitors should be sent.
              </p>
            </div>
            <button
              type="button"
              onClick={resetEditor}
              disabled={busy}
              aria-label="Close editor"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-6 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">Form title</label>
                <input
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (!editingId || editingId === "new") {
                      setSlug(makeSlug(event.target.value));
                    }
                  }}
                  maxLength={120}
                  required
                  placeholder="e.g. Find the right consultation"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">URL slug</label>
                <input
                  value={slug}
                  onChange={(event) => setSlug(makeSlug(event.target.value))}
                  maxLength={60}
                  minLength={3}
                  required
                  placeholder="consultation"
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  /forms/{username || "username"}/{slug || "your-form"}
                </p>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Description</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={1000}
                rows={2}
                placeholder="Tell visitors what this form is for."
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Questions</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Add the information you need from visitors.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFields((current) => [...current, makeField()])}
                  disabled={fields.length >= 20}
                  className={buttonClass}
                >
                  <Plus className="h-4 w-4" />
                  Add question
                </button>
              </div>

              {fields.map((field, index) => (
                <div key={field.id} className="space-y-3 rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">
                      QUESTION {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeField(index)}
                      disabled={fields.length === 1}
                      className="rounded-md p-1.5 text-destructive hover:bg-destructive/5 disabled:opacity-30"
                      aria-label={`Remove question ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <input
                      value={field.label}
                      onChange={(event) => updateField(index, { label: event.target.value })}
                      maxLength={120}
                      required
                      placeholder="Question label"
                      className={inputClass}
                    />
                    <select
                      value={field.type}
                      onChange={(event) => {
                        const type = event.target.value as FieldType;
                        updateField(index, {
                          type,
                          options:
                            type === "SELECT" || type === "RADIO"
                              ? field.options?.length
                                ? field.options
                                : ["Option 1", "Option 2"]
                              : undefined,
                        });
                      }}
                      className={inputClass}
                    >
                      {fieldTypes.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(field.type === "SELECT" || field.type === "RADIO") && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        Options (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={(field.options ?? []).join("\n")}
                        onChange={(event) =>
                          updateField(index, {
                            options: event.target.value
                              .split("\n")
                              .map((option) => option.trim())
                              .filter(Boolean)
                              .slice(0, 30),
                          })
                        }
                        placeholder={"Option 1\nOption 2"}
                        className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                      />
                    </div>
                  )}

                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) => updateField(index, { required: event.target.checked })}
                      className="size-4 rounded border"
                    />
                    Required question
                  </label>
                </div>
              ))}
            </div>

            <div className="space-y-4 border-t pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Routing rules</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Send visitors to an event type when an answer matches.
                    Rules are evaluated in the order shown.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addRule}
                  disabled={destinations.length === 0}
                  className={buttonClass}
                >
                  <Plus className="h-4 w-4" />
                  Add rule
                </button>
              </div>

              {rules.length === 0 && (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  No rules yet. Add a dropdown or multiple-choice question to
                  create answer-based routing.
                </p>
              )}

              {rules.map((rule, index) => {
                const selectedField = fields.find((field) => field.id === rule.fieldId);
                const answerOptions = selectedField?.options ?? [];

                return (
                  <div key={`${rule.fieldId}-${index}`} className="grid gap-2 rounded-lg border p-3 md:grid-cols-[1fr_1fr_1fr_auto]">
                    <select
                      value={rule.fieldId}
                      onChange={(event) => {
                        const nextField = fields.find((field) => field.id === event.target.value);
                        updateRule(index, {
                          fieldId: event.target.value,
                          value: nextField?.options?.[0] ?? "",
                        });
                      }}
                      className={inputClass}
                    >
                      {fields
                        .filter((field) => field.type === "SELECT" || field.type === "RADIO")
                        .map((field) => (
                          <option key={field.id} value={field.id}>{field.label}</option>
                        ))}
                    </select>

                    {answerOptions.length > 0 ? (
                      <select
                        value={rule.value}
                        onChange={(event) => updateRule(index, { value: event.target.value })}
                        className={inputClass}
                      >
                        {answerOptions.map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={rule.value}
                        onChange={(event) => updateRule(index, { value: event.target.value })}
                        placeholder="Matching answer"
                        className={inputClass}
                      />
                    )}

                    <select
                      value={rule.eventTypeId}
                      onChange={(event) => updateRule(index, { eventTypeId: event.target.value })}
                      className={inputClass}
                    >
                      <option value="">Choose destination</option>
                      {destinations.map((destination) => (
                        <option key={destination.id} value={destination.id}>
                          {destination.kind}: {destination.title}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setRules((current) => current.filter((_, i) => i !== index))}
                      aria-label="Remove routing rule"
                      className="rounded-lg border border-destructive/30 p-2 text-destructive hover:bg-destructive/5"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="border-t pt-5">
              <label className="mb-2 block text-sm font-medium">
                Fallback destination
              </label>
              <select
                value={fallbackEventTypeId}
                onChange={(event) => setFallbackEventTypeId(event.target.value)}
                className={inputClass}
              >
                <option value="">No fallback destination</option>
                {destinations.map((destination) => (
                  <option key={destination.id} value={destination.id}>
                    {destination.kind}: {destination.title}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                Used when no routing rule matches. Without a match or fallback,
                the visitor will see an error instead of being redirected.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={resetEditor}
                disabled={busy}
                className={buttonClass}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !title.trim() || !slug.trim()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingId === "new" ? "Create form" : "Save changes"}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}