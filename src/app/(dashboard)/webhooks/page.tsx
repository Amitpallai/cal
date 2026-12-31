"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Webhook,
  Plus,
  Copy,
  Trash2,
  Power,
  RefreshCw,
  X,
  CheckCircle2,
  XCircle,
  Clock3,
} from "lucide-react";

import {
  createWebhookSubscription,
  deleteWebhookSubscription,
  getWebhookDeliveries,
  getWebhookSubscriptions,
  retryWebhookDeliveryAction,
  setWebhookSubscriptionActive,
} from "./actions";

const events = [
  { value: "BOOKING_CREATED", label: "Booking created" },
  { value: "BOOKING_CONFIRMED", label: "Booking confirmed" },
  { value: "BOOKING_REJECTED", label: "Booking rejected" },
  { value: "BOOKING_CANCELLED", label: "Booking cancelled" },
  { value: "BOOKING_RESCHEDULED", label: "Booking rescheduled" },
];

type Subscription = {
  id: string;
  name: string;
  url: string;
  events: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count: { deliveries: number };
};

type Delivery = {
  id: string;
  event: string;
  status: string;
  attempts: number;
  responseStatus: number | null;
  error: string | null;
  deliveredAt: Date | null;
  nextAttemptAt: Date | null;
  createdAt: Date;
};

export default function WebhooksPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    "BOOKING_CREATED",
    "BOOKING_CONFIRMED",
  ]);
  const [error, setError] = useState("");
  const [newSecret, setNewSecret] = useState("");
  const [selectedSubscription, setSelectedSubscription] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const result = await getWebhookSubscriptions();
    if (result.success) {
      setSubscriptions(result.subscriptions as Subscription[]);
      setError("");
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const result = await createWebhookSubscription({
      name,
      url,
      events: selectedEvents,
    });

    if (!result.success) {
      setError(result.error);
      setSaving(false);
      return;
    }

    setNewSecret(result.secret);
    setName("");
    setUrl("");
    setShowCreate(false);
    await load();
    setSaving(false);
  }

  async function toggle(subscription: Subscription) {
    const result = await setWebhookSubscriptionActive(
      subscription.id,
      !subscription.isActive,
    );
    if (!result.success) {
      setError(result.error);
      return;
    }
    await load();
  }

  async function remove(subscription: Subscription) {
    if (!window.confirm(`Delete webhook "${subscription.name}" and its delivery history?`)) {
      return;
    }
    const result = await deleteWebhookSubscription(subscription.id);
    if (!result.success) {
      setError(result.error);
      return;
    }
    if (selectedSubscription === subscription.id) {
      setSelectedSubscription(null);
      setDeliveries([]);
    }
    await load();
  }

  async function showDeliveries(subscriptionId: string) {
    setSelectedSubscription(subscriptionId);
    setDeliveryLoading(true);
    const result = await getWebhookDeliveries(subscriptionId);
    if (result.success) {
      setDeliveries(result.deliveries as Delivery[]);
    } else {
      setError(result.error);
    }
    setDeliveryLoading(false);
  }

  async function retry(deliveryId: string) {
    setDeliveryLoading(true);
    setError("");

    const result = await retryWebhookDeliveryAction(deliveryId);

    if (!result.success) {
      setError(result.error);
    }

    if (selectedSubscription) {
      await showDeliveries(selectedSubscription);
    } else {
      setDeliveryLoading(false);
    }

    await load();
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied to clipboard.");
      window.setTimeout(() => setNotice(""), 2500);
    } catch {
      setError("Clipboard access failed. Select and copy the text manually.");
    }
  }

  function toggleEvent(value: string) {
    setSelectedEvents((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  const activeCount = subscriptions.filter((item) => item.isActive).length;
  const deliveryCount = subscriptions.reduce(
    (total, item) => total + item._count.deliveries,
    0,
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 p-6 md:p-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Webhook className="h-6 w-6" />
            <h1 className="text-2xl font-semibold tracking-tight">Webhooks</h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Send booking event notifications to your own applications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
        >
          <Plus className="h-4 w-4" /> Add endpoint
        </button>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">Total endpoints</p>
          <p className="mt-2 text-3xl font-semibold">{subscriptions.length}</p>
        </div>
        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">Active endpoints</p>
          <p className="mt-2 text-3xl font-semibold">{activeCount}</p>
        </div>
        <div className="rounded-xl border p-5">
          <p className="text-sm text-muted-foreground">Recorded deliveries</p>
          <p className="mt-2 text-3xl font-semibold">{deliveryCount}</p>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border p-3 text-sm">{notice}</div>
      )}

      {newSecret && (
        <section className="space-y-3 rounded-xl border border-amber-500/40 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Save your signing secret</h2>
            <button
              type="button"
              onClick={() => setNewSecret("")}
              className="rounded-md p-2 hover:bg-muted"
              aria-label="Close secret panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            This secret is shown only once. Store it securely to verify webhook signatures.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-muted p-3 text-sm">
              {newSecret}
            </code>
            <button
              type="button"
              onClick={() => void copy(newSecret)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <Copy className="h-4 w-4" /> Copy
            </button>
          </div>
        </section>
      )}

      {showCreate && (
        <section className="rounded-xl border p-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-semibold">Add webhook endpoint</h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-md p-2 hover:bg-muted"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={create} className="space-y-5">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">Endpoint name</span>
              <input
                required
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="My application"
                className="w-full rounded-lg border bg-background px-3 py-2.5"
              />
            </label>

            <label className="block space-y-2 text-sm">
              <span className="font-medium">HTTPS endpoint URL</span>
              <input
                required
                type="url"
                maxLength={2048}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/api/webhooks"
                className="w-full rounded-lg border bg-background px-3 py-2.5"
              />
            </label>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Events to send</legend>
              {events.map((item) => (
                <label key={item.value} className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(item.value)}
                    onChange={() => toggleEvent(item.value)}
                    className="h-4 w-4 accent-primary"
                  />
                  {item.label}
                </label>
              ))}
            </fieldset>

            <button
              type="submit"
              disabled={saving || selectedEvents.length === 0}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create endpoint"}
            </button>
          </form>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your endpoints</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="rounded-xl border p-10 text-center text-sm text-muted-foreground">
            Loading endpoints...
          </div>
        ) : subscriptions.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <Webhook className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">No webhook endpoints yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add an endpoint to receive booking event notifications.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {subscriptions.map((subscription) => (
              <article key={subscription.id} className="rounded-xl border p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{subscription.name}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-xs ${subscription.isActive ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
                        {subscription.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <p className="break-all text-sm text-muted-foreground">{subscription.url}</p>
                    <div className="flex flex-wrap gap-2">
                      {subscription.events.map((event) => (
                        <span key={event} className="rounded-md bg-muted px-2 py-1 text-xs">
                          {event.replaceAll("_", " ").toLowerCase()}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {subscription._count.deliveries} recorded deliveries
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void showDeliveries(subscription.id)}
                      className="rounded-lg border px-3 py-2 text-sm"
                    >
                      Delivery history
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggle(subscription)}
                      className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                    >
                      <Power className="h-4 w-4" />
                      {subscription.isActive ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(subscription)}
                      className="rounded-lg border border-destructive/40 p-2 text-destructive"
                      aria-label={`Delete ${subscription.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedSubscription && (
        <section className="space-y-4 rounded-xl border p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Delivery history</h2>
            <button
              type="button"
              onClick={() => setSelectedSubscription(null)}
              className="rounded-md p-2 hover:bg-muted"
              aria-label="Close delivery history"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {deliveryLoading ? (
            <p className="text-sm text-muted-foreground">Loading deliveries...</p>
          ) : deliveries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No deliveries recorded yet.</p>
          ) : (
            <div className="divide-y">
              {deliveries.map((delivery) => (
                <div key={delivery.id} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    {delivery.status === "SUCCESS" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                    ) : delivery.status === "FAILED" ? (
                      <XCircle className="mt-0.5 h-4 w-4 text-destructive" />
                    ) : (
                      <Clock3 className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    )}
                    <div>
                      <p className="text-sm font-medium">{delivery.event}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(delivery.createdAt).toLocaleString()} · {delivery.attempts} attempts
                      </p>
                      {delivery.error && (
                        <p className="mt-1 break-all text-xs text-destructive">{delivery.error}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">
                      {delivery.status} {delivery.responseStatus ? `· HTTP ${delivery.responseStatus}` : ""}
                    </span>
                    {delivery.status === "FAILED" && (
                      <button
                        type="button"
                        onClick={() => void retry(delivery.id)}
                        disabled={deliveryLoading}
                        className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

