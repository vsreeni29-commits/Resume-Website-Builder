"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { ResumeConfig } from "@/lib/engine/types";
import { Button, EmptyState, Input, Skeleton, useToast } from "@/components/ui";

interface VersionRow {
  id: string;
  label: string;
  createdAt: string;
}

/**
 * Version history: save immutable snapshots and restore them. Restoring
 * first saves a safety snapshot of the current state, so restores are
 * themselves reversible.
 */
export function VersionsPanel({
  resumeId,
  onRestored,
}: {
  resumeId: string;
  onRestored: (fresh: ResumeConfig) => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [label, setLabel] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["versions", resumeId],
    queryFn: () => api<{ versions: VersionRow[] }>(`/api/resumes/${resumeId}/versions`),
  });

  const create = useMutation({
    mutationFn: () =>
      api(`/api/resumes/${resumeId}/versions`, {
        method: "POST",
        body: { label: label.trim() || `Saved ${new Date().toLocaleString()}` },
      }),
    onSuccess: () => {
      toast("Version saved");
      setLabel("");
      queryClient.invalidateQueries({ queryKey: ["versions", resumeId] });
    },
    onError: () => toast("Could not save version", "error"),
  });

  const restore = useMutation({
    mutationFn: (versionId: string) =>
      api<{ resume: ResumeConfig }>(`/api/resumes/${resumeId}/versions/${versionId}/restore`, {
        method: "POST",
      }),
    onSuccess: (res) => {
      onRestored(res.resume);
      queryClient.invalidateQueries({ queryKey: ["versions", resumeId] });
      queryClient.invalidateQueries({ queryKey: ["resume", resumeId] });
    },
    onError: () => toast("Could not restore version", "error"),
  });

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="flex-1">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Version label, e.g. Sent to Acme"
            aria-label="Version label"
          />
        </div>
        <Button onClick={() => create.mutate()} loading={create.isPending}>
          Save version
        </Button>
      </div>
      <p className="text-xs text-ink-500">
        A version is an immutable snapshot of this resume's settings and composed content. It stays
        recoverable even after your Master Profile changes.
      </p>

      {isLoading ? (
        <Skeleton className="h-32" />
      ) : !data || data.versions.length === 0 ? (
        <EmptyState
          title="No versions yet"
          description="Save a version before big edits or every time you send the resume out."
        />
      ) : (
        <ul className="space-y-2">
          {data.versions.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 rounded-lg border border-ink-100 bg-white px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink-900">{v.label}</p>
                <p className="text-xs text-ink-400">{new Date(v.createdAt).toLocaleString()}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (window.confirm(`Restore "${v.label}"? The current state is saved as a safety version first.`)) {
                    restore.mutate(v.id);
                  }
                }}
                loading={restore.isPending}
              >
                Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
