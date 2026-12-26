"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  Check,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Workflow,
  X,
  Zap,
} from "lucide-react";

import {
  getWorkflows,
  createWorkflow,
  updateWorkflow,
  setWorkflowActive,
  deleteWorkflow,
  getWorkflowRuns,
} from "./actions";

type WorkflowItem = Extract<
  Awaited<ReturnType<typeof getWorkflows>>,
  { success: true }
>["workflows"][number];

type RunItem = Extract<
  Awaited<ReturnType<typeof getWorkflowRuns>>,
  { success: true }
>["runs"][number];

type Trigger =
  | "BOOKING_CREATED"
  | "BOOKING_CONFIRMED"
  | "BOOKING_REJECTED"
  | "BOOKING_CANCELLED"
  | "BOOKING_RESCHEDULED";

type DialogMode = "create" | "edit" | null;

const triggers: { value: Trigger; label: string }[] = [
  { value: "BOOKING_CREATED", label: "Booking created" },
  { value: "BOOKING_CONFIRMED", label: "Booking confirmed" },
  { value: "BOOKING_REJECTED", label: "Booking rejected" },
  { value: "BOOKING_CANCELLED", label: "Booking cancelled" },
  { value: "BOOKING_RESCHEDULED", label: "Booking rescheduled" },
];

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50";

function triggerLabel(trigger: string) {
  return (
    triggers.find((item) => item.value === trigger)?.label ??
    trigger.replaceAll("_", " ").toLowerCase()
  );
}

function formatDate(value: Date | string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function StatusLabel({ status }: { status: string }) {
  const styles: Record<string, string> = {
    SUCCESS: "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400",
    FAILED: "border-destructive/30 bg-destructive/10 text-destructive",
    PENDING: "border-yellow-500/30 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
        styles[status] ?? "border-border bg-muted text-muted-foreground"
      }`}
    >
      {status.toLowerCase()}
    </span>
  );
}

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [runs, setRuns] = useState<RunItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [runsLoading, setRunsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [selectedWorkflow, setSelectedWorkflow] =
    useState<WorkflowItem | null>(null);
  const [historyWorkflow, setHistoryWorkflow] =
    useState<WorkflowItem | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] = useState<Trigger>("BOOKING_CREATED");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");

  const loadWorkflows = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getWorkflows();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setWorkflows(result.workflows);
    } catch {
      setError("Unable to load workflows. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkflows();
  }, [loadWorkflows]);

  const loadRuns = useCallback(async (workflow: WorkflowItem) => {
    setHistoryWorkflow(workflow);
    setRunsLoading(true);
    setRuns([]);
    setError("");

    try {
      const result = await getWorkflowRuns(workflow.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setRuns(result.runs);
    } catch {
      setError("Could not load workflow execution history.");
    } finally {
      setRunsLoading(false);
    }
  }, []);

  function openCreateDialog() {
    setSelectedWorkflow(null);
    setName("");
    setDescription("");
    setTrigger("BOOKING_CREATED");
    setWebhookUrl("");
    setWebhookSecret("");
    setError("");
    setSuccessMessage("");
    setDialogMode("create");
  }

  function openEditDialog(workflow: WorkflowItem) {
    setSelectedWorkflow(workflow);
    setName(workflow.name);
    setDescription(workflow.description ?? "");
    setTrigger(workflow.trigger as Trigger);
    setWebhookUrl(workflow.webhookUrl);
    setWebhookSecret("");
    setError("");
    setSuccessMessage("");
    setDialogMode("edit");
  }

  function closeDialog() {
    if (busy) return;
    setDialogMode(null);
    setSelectedWorkflow(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim() || !webhookUrl.trim()) {
      setError("Please complete the required fields.");
      return;
    }

    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const input = {
        name: name.trim(),
        description: description.trim(),
        trigger,
        webhookUrl: webhookUrl.trim(),
        webhookSecret: webhookSecret,
      };

      const result =
        dialogMode === "edit" && selectedWorkflow
          ? await updateWorkflow(selectedWorkflow.id, input)
          : await createWorkflow(input);

      if (!result.success) {
        setError(result.error);
        return;
      }

      const wasEditing = dialogMode === "edit";
      setDialogMode(null);
      setSelectedWorkflow(null);
      setSuccessMessage(
        wasEditing
          ? "Workflow updated successfully."
          : "Workflow created successfully.",
      );

      await loadWorkflows();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(workflow: WorkflowItem) {
    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const result = await setWorkflowActive(
        workflow.id,
        !workflow.isActive,
      );

      if (!result.success) {
        setError(result.error);
        return;
      }

      setSuccessMessage(
        workflow.isActive ? "Workflow disabled." : "Workflow enabled.",
      );

      await loadWorkflows();
    } catch {
      setError("Could not update workflow status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(workflow: WorkflowItem) {
    const confirmed = window.confirm(
      `Delete "${workflow.name}"? Its execution history will also be deleted.`,
    );

    if (!confirmed || busy) return;

    setBusy(true);
    setError("");
    setSuccessMessage("");

    try {
      const result = await deleteWorkflow(workflow.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      if (historyWorkflow?.id === workflow.id) {
        setHistoryWorkflow(null);
        setRuns([]);
      }

      setSuccessMessage("Workflow deleted successfully.");
      await loadWorkflows();
    } catch {
      setError("Could not delete this workflow.");
    } finally {
      setBusy(false);
    }
  }

  const activeCount = workflows.filter((item) => item.isActive).length;
  const totalRuns = workflows.reduce(
    (total, item) => total + item._count.runs,
    0,
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 p-5 md:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Workflow className="h-4 w-4" />
            Automation
            <span>/</span>
            <span className="text-foreground">Workflows</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Automated workflows
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Send booking events to your own webhook endpoints automatically.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadWorkflows()}
            disabled={loading || busy}
            className={buttonClass}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>

          <button
            type="button"
            onClick={openCreateDialog}
            disabled={loading || busy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create workflow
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
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            Total workflows
            <Workflow className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {workflows.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Your automation rules
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            Active workflows
            <Zap className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Currently enabled
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            Executions
            <Activity className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {totalRuns}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Recorded webhook attempts
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Your workflows</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose which booking events should trigger your webhooks.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading workflows...
          </div>
        ) : workflows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
              <Workflow className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold">
              No workflows yet
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Create a workflow to send booking events to an external service
              using a secure HTTPS webhook.
            </p>
            <button
              type="button"
              onClick={openCreateDialog}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              Create your first workflow
            </button>
          </div>
        ) : (
          <div className="divide-y">
            {workflows.map((workflow) => (
              <div
                key={workflow.id}
                className="flex flex-col gap-4 p-5 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/30">
                    <Zap className="h-5 w-5 text-muted-foreground" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">
                        {workflow.name}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          workflow.isActive
                            ? "bg-green-500/10 text-green-700 dark:text-green-400"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {workflow.isActive ? "Active" : "Disabled"}
                      </span>
                    </div>

                    {workflow.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {workflow.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{triggerLabel(workflow.trigger)}</span>
                      <span>·</span>
                      <span>{workflow._count.runs} executions</span>
                      <span>·</span>
                      <span>{formatDate(workflow.createdAt)}</span>
                    </div>

                    <p className="mt-2 max-w-xl truncate text-xs text-muted-foreground">
                      {workflow.webhookUrl}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => void loadRuns(workflow)}
                    disabled={busy || runsLoading}
                    className={buttonClass}
                  >
                    <Activity className="h-3.5 w-3.5" />
                    History
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditDialog(workflow)}
                    disabled={busy}
                    className={buttonClass}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggle(workflow)}
                    disabled={busy}
                    className={buttonClass}
                  >
                    {workflow.isActive ? "Disable" : "Enable"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDelete(workflow)}
                    disabled={busy}
                    title="Delete workflow"
                    aria-label={`Delete ${workflow.name}`}
                    className="rounded-lg border border-destructive/30 p-2.5 text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {historyWorkflow && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold">Execution history</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Recent attempts for {historyWorkflow.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHistoryWorkflow(null);
                setRuns([]);
              }}
              className={buttonClass}
            >
              <X className="h-4 w-4" />
              Close history
            </button>
          </div>

          {runsLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading execution history...
            </div>
          ) : runs.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No executions recorded yet.
            </div>
          ) : (
            <div className="divide-y">
              {runs.map((run) => (
                <div
                  key={run.id}
                  className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusLabel status={run.status} />
                      {run.responseStatus && (
                        <span className="text-xs text-muted-foreground">
                          HTTP {run.responseStatus}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {run.attempts} attempt(s)
                      </span>
                    </div>
                    {run.error && (
                      <p className="mt-1 break-words text-xs text-destructive">
                        {run.error}
                      </p>
                    )}
                    {run.bookingId && (
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        Booking: {run.bookingId}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDate(run.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {dialogMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="workflow-dialog-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-background p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="workflow-dialog-title"
                  className="text-lg font-semibold tracking-tight"
                >
                  {dialogMode === "create"
                    ? "Create workflow"
                    : "Edit workflow"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Configure the booking event and webhook destination.
                </p>
              </div>

              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="workflow-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Workflow name
                </label>
                <input
                  id="workflow-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  required
                  placeholder="e.g. Notify my CRM"
                  className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />
              </div>

              <div>
                <label
                  htmlFor="workflow-description"
                  className="mb-2 block text-sm font-medium"
                >
                  Description
                </label>
                <textarea
                  id="workflow-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="What does this workflow do?"
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />
              </div>

              <div>
                <label
                  htmlFor="workflow-trigger"
                  className="mb-2 block text-sm font-medium"
                >
                  Trigger event
                </label>
                <select
                  id="workflow-trigger"
                  value={trigger}
                  onChange={(event) =>
                    setTrigger(event.target.value as Trigger)
                  }
                  className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  {triggers.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="workflow-url"
                  className="mb-2 block text-sm font-medium"
                >
                  Webhook URL
                </label>
                <input
                  id="workflow-url"
                  type="url"
                  value={webhookUrl}
                  onChange={(event) => setWebhookUrl(event.target.value)}
                  required
                  maxLength={2048}
                  placeholder="https://example.com/webhooks/bookings"
                  className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Must be a public HTTPS endpoint.
                </p>
              </div>

              <div>
                <label
                  htmlFor="workflow-secret"
                  className="mb-2 block text-sm font-medium"
                >
                  Webhook signing secret
                </label>
                <input
                  id="workflow-secret"
                  type="password"
                  value={webhookSecret}
                  onChange={(event) => setWebhookSecret(event.target.value)}
                  maxLength={500}
                  autoComplete="new-password"
                  placeholder={
                    dialogMode === "edit"
                      ? "Leave blank to keep the current secret"
                      : "Optional secret"
                  }
                  className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Stored encrypted. Use it to verify webhook signatures.
                </p>
              </div>

              <div className="rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
                This workflow sends booking events to your endpoint. Email
                delivery and other actions must be handled by the service
                receiving the webhook.
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={closeDialog}
                  disabled={busy}
                  className={buttonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={busy || !name.trim() || !webhookUrl.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {dialogMode === "create" ? "Create workflow" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
