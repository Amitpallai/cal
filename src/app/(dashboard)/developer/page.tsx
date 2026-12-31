"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Check,
  Code2,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

import {
  getApiKeys,
  createApiKey,
  revokeApiKey,
} from "./api-key-actions";

type ApiKeyItem = Extract<
  Awaited<ReturnType<typeof getApiKeys>>,
  { success: true }
>["keys"][number];

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50";

function formatDate(value: Date | string | null) {
  if (!value) return "Never";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function DeveloperPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["read"]);
  const [newKey, setNewKey] = useState("");

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getApiKeys();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setKeys(result.keys);
    } catch {
      setError("Unable to load API keys.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadKeys());
  }, [loadKeys]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim()) {
      setError("Enter a name for this API key.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await createApiKey({
        name: name.trim(),
        scopes,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setNewKey(result.key);
      setShowCreate(false);
      setName("");
      setScopes(["read"]);
      setMessage("API key created. Copy it now; it will not be shown again.");
      await loadKeys();
    } catch {
      setError("Could not create API key.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(item: ApiKeyItem) {
    if (item.revokedAt) return;

    if (!window.confirm(`Revoke API key "${item.name}"? This cannot be undone.`)) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await revokeApiKey(item.id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setMessage("API key revoked.");
      await loadKeys();
    } catch {
      setError("Could not revoke API key.");
    } finally {
      setBusy(false);
    }
  }

  async function copyKey(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied to clipboard.");
    } catch {
      setError("Could not copy. Select and copy the key manually.");
    }
  }

  const activeCount = keys.filter((item) => !item.revokedAt).length;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 p-5 md:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Code2 className="h-4 w-4" />
            Developer
            <span>/</span>
            <span className="text-foreground">API keys</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Developer settings
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Manage API credentials for integrations and external applications.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadKeys()}
            disabled={loading || busy}
            className={buttonClass}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setError("");
              setMessage("");
              setNewKey("");
              setShowCreate(true);
            }}
            disabled={busy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create API key
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="ml-auto" aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {message && (
        <div role="status" className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
          <Check className="h-4 w-4 text-green-600" />
          {message}
        </div>
      )}

      {newKey && (
        <section className="space-y-3 rounded-xl border border-green-500/30 bg-green-500/5 p-5">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-5 w-5 text-green-600" />
            Your new API key
          </div>
          <p className="text-sm text-muted-foreground">
            Copy this key now. For security, the full key cannot be retrieved later.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 break-all rounded-lg border bg-background p-3 text-sm">
              {newKey}
            </code>
            <button type="button" onClick={() => void copyKey(newKey)} className={buttonClass}>
              <Copy className="h-4 w-4" />
              Copy key
            </button>
          </div>
          <button type="button" onClick={() => setNewKey("")} className="text-sm text-muted-foreground underline">
            Hide key
          </button>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            Total API keys
            <KeyRound className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{keys.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">Created credentials</p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            Active keys
            <Activity className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{activeCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">Currently usable credentials</p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            Authentication
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="mt-3 text-lg font-semibold">SHA-256</p>
          <p className="mt-1 text-xs text-muted-foreground">Only key hashes are stored</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Your API keys</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create separate keys for different applications. Revoke any key you no longer use.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading API keys...
          </div>
        ) : keys.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
              <KeyRound className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold">No API keys yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Create an API key to authenticate your external applications.
            </p>
            <button type="button" onClick={() => setShowCreate(true)} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
              <Plus className="h-4 w-4" />
              Create your first key
            </button>
          </div>
        ) : (
          <div className="divide-y">
            {keys.map((item) => (
              <div key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/30">
                    <KeyRound className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">{item.name}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.revokedAt ? "bg-muted text-muted-foreground" : "bg-green-500/10 text-green-700 dark:text-green-400"}`}>
                        {item.revokedAt ? "Revoked" : "Active"}
                      </span>
                    </div>
                    <code className="mt-1 block text-xs text-muted-foreground">{item.keyPrefix}••••••••</code>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>Scopes: {item.scopes.join(", ")}</span>
                      <span>Created: {formatDate(item.createdAt)}</span>
                      <span>Last used: {formatDate(item.lastUsedAt)}</span>
                      {item.expiresAt && <span>Expires: {formatDate(item.expiresAt)}</span>}
                    </div>
                  </div>
                </div>

                {!item.revokedAt && (
                  <button
                    type="button"
                    onClick={() => void handleRevoke(item)}
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-destructive/30 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">API authentication</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          API requests will use the key in the Authorization header. The public API endpoints and scope enforcement are the next implementation step.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-muted p-4 text-xs leading-relaxed">
{`Authorization: Bearer cc_live_your_api_key`}
        </pre>
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setShowCreate(false);
        }}>
          <div role="dialog" aria-modal="true" aria-labelledby="api-key-dialog-title" className="w-full max-w-lg rounded-xl border bg-background p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 id="api-key-dialog-title" className="text-lg font-semibold">Create API key</h2>
                <p className="mt-1 text-sm text-muted-foreground">Give this key a recognizable name and permissions.</p>
              </div>
              <button type="button" onClick={() => setShowCreate(false)} disabled={busy} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close dialog">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label htmlFor="api-key-name" className="mb-2 block text-sm font-medium">Key name</label>
                <input id="api-key-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} placeholder="e.g. My website integration" className="h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30" />
              </div>

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Permissions</legend>
                <label className="flex items-start gap-3 rounded-lg border p-3">
                  <input type="checkbox" checked={scopes.includes("read")} onChange={(event) => setScopes((current) => event.target.checked ? [...new Set([...current, "read"])] : current.filter((scope) => scope !== "read"))} className="mt-1" />
                  <span>
                    <span className="block text-sm font-medium">Read</span>
                    <span className="block text-xs text-muted-foreground">Read booking and event data.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border p-3">
                  <input type="checkbox" checked={scopes.includes("write")} onChange={(event) => setScopes((current) => event.target.checked ? [...new Set([...current, "write"])] : current.filter((scope) => scope !== "write"))} className="mt-1" />
                  <span>
                    <span className="block text-sm font-medium">Write</span>
                    <span className="block text-xs text-muted-foreground">Create or update supported resources.</span>
                  </span>
                </label>
                <p className="text-xs text-muted-foreground">Select at least one permission.</p>
              </fieldset>

              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button type="button" onClick={() => setShowCreate(false)} disabled={busy} className={buttonClass}>Cancel</button>
                <button type="submit" disabled={busy || !name.trim() || scopes.length === 0} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
