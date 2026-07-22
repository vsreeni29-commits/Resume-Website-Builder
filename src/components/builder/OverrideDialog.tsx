"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api/client";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import type {
  ProjectData,
  SummaryVariantData,
  WorkExperienceData,
} from "@/lib/schemas/sections";
import { Badge, Button, Dialog, Textarea, useToast } from "@/components/ui";

interface OverrideSlot {
  field: string;
  label: string;
  master: string;
}

/** Builds the overridable wording slots for an item from its master data. */
function buildSlots(profile: FullProfile, config: ResumeConfig, itemId: string, sectionKey: string): OverrideSlot[] {
  if (itemId === "summary") {
    const selection = config.selections["summary"] ?? {};
    const variant = profile.sections.summaryVariants.find((v) => selection[v.id]?.included === true);
    const master = variant ? (variant.data as SummaryVariantData).summary : profile.summary.summary;
    return [{ field: "text", label: "Professional summary", master }];
  }
  if (sectionKey === "experience") {
    const row = profile.sections.experience.find((r) => r.id === itemId);
    if (!row) return [];
    const d = row.data as WorkExperienceData;
    return [
      { field: "title", label: "Job title", master: d.title },
      { field: "employer", label: "Employer", master: d.employer },
      { field: "summary", label: "Role summary", master: d.summary },
      ...d.achievements
        .filter((a) => !a.hidden)
        .map((a) => ({
          field: `achievement:${a.id}`,
          label: "Achievement",
          master: a.metric ? `${a.text} (${a.metric})` : a.text,
        })),
      ...d.responsibilities.map((text, i) => ({
        field: `responsibility:${i}`,
        label: `Responsibility ${i + 1}`,
        master: text,
      })),
    ];
  }
  if (sectionKey === "projects") {
    const row = profile.sections.projects.find((r) => r.id === itemId);
    if (!row) return [];
    const d = row.data as ProjectData;
    return [
      { field: "name", label: "Project name", master: d.displayName || d.name },
      { field: "solution", label: "Description", master: [d.problem, d.solution].filter(Boolean).join(" ") },
      ...d.contributions.map((text, i) => ({ field: `contribution:${i}`, label: `Contribution ${i + 1}`, master: text })),
      ...(d.outcome ? [{ field: "outcome", label: "Outcome", master: d.outcome }] : []),
    ];
  }
  return [];
}

/**
 * Resume-specific wording editor. Shows the master value alongside this
 * resume's value; overrides never modify the Master Profile and can be
 * reverted in one click. Rewrite suggestions require explicit accept.
 */
export function OverrideDialog({
  profile,
  config,
  itemRef,
  applyChange,
  onClose,
}: {
  profile: FullProfile;
  config: ResumeConfig;
  itemRef: { itemId: string; sectionKey: string };
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
  onClose: () => void;
}) {
  const slots = buildSlots(profile, config, itemRef.itemId, itemRef.sectionKey);
  const overrides = config.overrides[itemRef.itemId] ?? {};

  const setOverride = (field: string, value: string | undefined) => {
    applyChange((c) => {
      const itemOverrides = { ...(c.overrides[itemRef.itemId] ?? {}) };
      if (value === undefined) delete itemOverrides[field];
      else itemOverrides[field] = value;
      const next = { ...c.overrides };
      if (Object.keys(itemOverrides).length === 0) delete next[itemRef.itemId];
      else next[itemRef.itemId] = itemOverrides;
      return { ...c, overrides: next };
    });
  };

  return (
    <Dialog open onClose={onClose} title="Customise wording for this resume" wide>
      {slots.length === 0 ? (
        <p className="text-sm text-ink-600">
          This item's wording is edited in your{" "}
          <Link href="/profile" className="text-accent-700 underline">
            Master Profile
          </Link>
          . Changes there flow into every resume that includes it.
        </p>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-ink-500">
            Changes here apply only to <strong>{config.name}</strong>. Your Master Profile keeps the
            original wording, and you can restore it any time.
          </p>
          {slots.map((slot) => (
            <OverrideSlotEditor
              key={slot.field}
              slot={slot}
              overrideValue={overrides[slot.field]}
              targetRole={config.targetRole}
              onChange={(v) => setOverride(slot.field, v)}
            />
          ))}
        </div>
      )}
      <div className="mt-5 flex justify-end">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  );
}

function OverrideSlotEditor({
  slot,
  overrideValue,
  targetRole,
  onChange,
}: {
  slot: OverrideSlot;
  overrideValue: string | undefined;
  targetRole: string;
  onChange: (v: string | undefined) => void;
}) {
  const toast = useToast();
  const overridden = overrideValue !== undefined && overrideValue !== slot.master;
  const current = overrideValue ?? slot.master;
  const [suggestion, setSuggestion] = useState<{ suggestion: string; rationale: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchSuggestion = async () => {
    setLoading(true);
    try {
      const res = await api<{ suggestion: string; rationale: string; changed: boolean }>("/api/suggest", {
        method: "POST",
        body: { text: current, targetRole },
      });
      if (!res.changed) toast("No improvement suggested for this text", "info");
      else setSuggestion(res);
    } catch {
      toast("Could not fetch a suggestion", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-ink-100 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink-800">{slot.label}</p>
        <div className="flex items-center gap-2">
          {overridden && <Badge tone="blue">customised</Badge>}
          {overridden && (
            <Button size="sm" variant="ghost" onClick={() => onChange(undefined)}>
              Restore master wording
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={fetchSuggestion} loading={loading}>
            Suggest improvement
          </Button>
        </div>
      </div>
      {overridden && (
        <p className="mt-1 rounded bg-ink-50 px-2 py-1 text-xs text-ink-500">
          <span className="font-medium">Master:</span> {slot.master || "(empty)"}
        </p>
      )}
      <Textarea
        className="mt-2"
        value={current}
        onChange={(e) => onChange(e.target.value === slot.master ? undefined : e.target.value)}
        aria-label={slot.label}
      />
      {suggestion && (
        <div className="mt-2 rounded-lg border border-accent-200 bg-accent-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-800">Suggested rewrite</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div>
              <p className="text-xs text-ink-500">Original</p>
              <p className="mt-0.5 text-sm text-ink-700">{current}</p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Suggestion</p>
              <p className="mt-0.5 text-sm font-medium text-ink-900">{suggestion.suggestion}</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-600">{suggestion.rationale}</p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                onChange(suggestion.suggestion === slot.master ? undefined : suggestion.suggestion);
                setSuggestion(null);
              }}
            >
              Accept
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setSuggestion(null)}>
              Reject
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
