"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { AppHeader, useCurrentUser } from "@/components/layout/AppHeader";
import { Button, Card, Dialog, Input, Textarea, useToast } from "@/components/ui";
import { IS_STATIC } from "@/lib/nav";

export default function SettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useCurrentUser();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  if (!isLoading && !user) {
    router.replace("/signin");
    return null;
  }

  const exportData = async () => {
    let blob: Blob;
    if (IS_STATIC) {
      const { localExportPayload } = await import("@/lib/local/local-api");
      blob = new Blob([JSON.stringify(localExportPayload(), null, 2)], { type: "application/json" });
    } else {
      const res = await fetch("/api/account/export");
      if (!res.ok) {
        toast("Export failed", "error");
        return;
      }
      blob = await res.blob();
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "compactcv-export.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Data exported");
  };

  const deleteAccount = async () => {
    try {
      await api("/api/account", { method: "DELETE" });
      queryClient.clear();
      router.push("/");
    } catch {
      toast("Could not delete the account", "error");
    }
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold text-ink-950">Account &amp; privacy</h1>

        <Card className="mt-6 p-5">
          <h2 className="text-base font-semibold text-ink-900">Account</h2>
          <p className="mt-1 text-sm text-ink-600">
            {user?.isGuest ? (
              <>Guest session — data is retained for 7 days unless you create an account.</>
            ) : (
              <>
                Signed in as <strong>{user?.email}</strong>
                {user && !user.emailVerified && " (email not verified — check the verification link)"}
              </>
            )}
          </p>
        </Card>

        <Card className="mt-4 p-5">
          <h2 className="text-base font-semibold text-ink-900">Your data</h2>
          <p className="mt-1 text-sm text-ink-600">
            Resumes are private by default and are never shared without an explicit action from you.
            Export everything as JSON (re-importable), or import a previous export.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={exportData}>
              Export all data (JSON)
            </Button>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              Import profile JSON
            </Button>
          </div>
        </Card>

        <Card className="mt-4 border border-red-100 p-5">
          <h2 className="text-base font-semibold text-red-700">Danger zone</h2>
          <p className="mt-1 text-sm text-ink-600">
            Permanently delete your account, Master Profile, resumes, versions and history. This
            cannot be undone.
          </p>
          <Button variant="danger" className="mt-3" onClick={() => setDeleteOpen(true)}>
            Delete account…
          </Button>
        </Card>
      </main>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete account permanently">
        <p className="text-sm text-ink-600">
          This deletes everything: profile, resumes, versions and export history. Consider exporting
          your data first. Type <strong>DELETE</strong> to confirm.
        </p>
        <div className="mt-3">
          <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} aria-label="Type DELETE to confirm" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" disabled={confirmText !== "DELETE"} onClick={deleteAccount}>
            Delete everything
          </Button>
        </div>
      </Dialog>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [raw, setRaw] = useState("");
  const [preview, setPreview] = useState<{
    contact: boolean;
    summary: boolean;
    sections: Record<string, { valid: number; invalid: { index: number; message: string }[] }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const parsePayload = () => {
    try {
      const parsed = JSON.parse(raw) as { profile?: { contact?: unknown; summary?: unknown; sections?: Record<string, unknown[]> } };
      const src = parsed.profile ?? (parsed as Record<string, unknown>);
      const sections: Record<string, { data: unknown }[]> = {};
      const srcSections = (src as { sections?: Record<string, unknown[]> }).sections ?? {};
      for (const [key, items] of Object.entries(srcSections)) {
        sections[key] = (items as { data?: unknown }[]).map((i) => ({ data: i.data ?? i }));
      }
      return { contact: (src as { contact?: unknown }).contact, summary: (src as { summary?: unknown }).summary, sections };
    } catch {
      return null;
    }
  };

  const run = async (mode: "preview" | "commit") => {
    const payload = parsePayload();
    if (!payload) {
      toast("Paste valid JSON (a CompactCV export)", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ report: NonNullable<typeof preview> }>("/api/import/json", {
        method: "POST",
        body: { mode, payload },
      });
      if (mode === "preview") {
        setPreview(res.report);
      } else {
        toast("Import complete");
        queryClient.invalidateQueries({ queryKey: ["profile"] });
        onClose();
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Import failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Import profile JSON" wide>
      <p className="text-sm text-ink-600">
        Paste a CompactCV export. You'll see exactly what will be imported before anything is saved —
        parsing is treated as imperfect and invalid entries are reported, never guessed at.
      </p>
      <div className="mt-3">
        <Textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          className="min-h-[10rem] font-mono text-xs"
          aria-label="JSON to import"
          placeholder='{"profile": { "contact": {...}, "sections": {...} }}'
        />
      </div>
      {preview && (
        <div className="mt-3 rounded-lg bg-ink-50 p-3 text-sm">
          <p className="font-medium text-ink-900">Review before committing:</p>
          <ul className="mt-1 space-y-0.5 text-ink-700">
            {preview.contact && <li>· Contact information will be replaced</li>}
            {preview.summary && <li>· Summary will be replaced</li>}
            {Object.entries(preview.sections).map(([key, r]) => (
              <li key={key}>
                · {key}: {r.valid} item{r.valid !== 1 ? "s" : ""} to add
                {r.invalid.length > 0 && (
                  <span className="text-red-600"> ({r.invalid.length} invalid, skipped: {r.invalid[0]?.message})</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="secondary" onClick={() => run("preview")} loading={busy && !preview}>
          Preview import
        </Button>
        <Button onClick={() => run("commit")} disabled={!preview} loading={busy && Boolean(preview)}>
          Commit import
        </Button>
      </div>
    </Dialog>
  );
}
