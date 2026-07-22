"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { ResumeConfig } from "@/lib/engine/types";
import type { JdExtraction } from "@/lib/jd/extract";
import type { JdMatchResult } from "@/lib/jd/match";
import { Badge, Button, Textarea, cx, useToast } from "@/components/ui";

interface AnalysisPayload {
  extraction: JdExtraction;
  match: JdMatchResult;
  analyzedAt: string;
}

/**
 * Job-description tailoring: paste a JD, see strong/partial matches, missing
 * keywords with any supporting evidence, and genuine gaps. Never suggests
 * claiming a skill the profile can't support.
 */
export function JobMatchPanel({
  resumeId,
  config,
  applyChange,
}: {
  resumeId: string;
  config: ResumeConfig;
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");

  const existing = useQuery({
    queryKey: ["jd", resumeId],
    queryFn: () => api<{ analysis: AnalysisPayload | null; title?: string }>(`/api/resumes/${resumeId}/analyze`),
  });

  const analyze = useMutation({
    mutationFn: () =>
      api<{ analysis: AnalysisPayload }>(`/api/resumes/${resumeId}/analyze`, {
        method: "POST",
        body: { text },
      }),
    onSuccess: () => {
      toast("Job description analysed");
      queryClient.invalidateQueries({ queryKey: ["jd", resumeId] });
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Analysis failed", "error"),
  });

  const analysis = existing.data?.analysis ?? null;

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="jd-text" className="text-sm font-medium text-ink-800">
          Paste a target job description
        </label>
        <Textarea
          id="jd-text"
          className="mt-1 min-h-[8rem]"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste the full job posting here (at least 50 characters)…"
        />
        <div className="mt-2 flex items-center justify-between">
          <p className="text-xs text-ink-400">Analysis is rules-based and runs privately on the server.</p>
          <Button size="sm" onClick={() => analyze.mutate()} loading={analyze.isPending} disabled={text.trim().length < 50}>
            Analyse
          </Button>
        </div>
      </div>

      {analysis && (
        <div className="space-y-4 border-t border-ink-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {analysis.extraction.jobTitle && <Badge tone="blue">{analysis.extraction.jobTitle}</Badge>}
            {analysis.extraction.seniority && <Badge tone="neutral">{analysis.extraction.seniority}</Badge>}
            {analysis.extraction.yearsOfExperience !== null && (
              <Badge tone="neutral">{analysis.extraction.yearsOfExperience}+ yrs</Badge>
            )}
            <Badge tone={analysis.match.coveragePercent >= 70 ? "green" : "amber"}>
              {analysis.match.coveragePercent}% keyword coverage
            </Badge>
          </div>

          <MatchList
            title="Strong matches"
            hint="listed in your skills"
            items={analysis.match.matches.filter((m) => m.strength === "strong").map((m) => m.keyword)}
            tone="green"
          />
          <MatchList
            title="Partial matches"
            hint="found in your experience text but not your skills list"
            items={analysis.match.matches.filter((m) => m.strength === "partial").map((m) => m.keyword)}
            tone="amber"
          />

          {analysis.match.missing.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-ink-900">Missing keywords</h3>
              <ul className="mt-1.5 space-y-1.5">
                {analysis.match.missing.map((m) => (
                  <li key={m.keyword} className="rounded-lg border border-ink-100 px-3 py-2 text-sm">
                    <span className="font-medium text-ink-800">{m.keyword}</span>
                    {m.required && <Badge tone="red">required</Badge>}
                    {m.possibleEvidence.length > 0 ? (
                      <p className="mt-0.5 text-xs text-ink-500">
                        Possibly supported by: {m.possibleEvidence.slice(0, 2).join("; ")} — add it to your
                        skills only if you genuinely have it.
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-ink-500">
                        No supporting evidence in your profile. CompactCV won't suggest claiming it.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {analysis.match.prioritise.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-ink-900">Content to prioritise</h3>
              <ul className="mt-1.5 space-y-1.5">
                {analysis.match.prioritise.map((p) => (
                  <li key={p.itemId} className="flex items-center justify-between gap-2 rounded-lg border border-ink-100 px-3 py-2 text-sm">
                    <span className="truncate text-ink-800">{p.label}</span>
                    <Badge tone="green">{p.score} relevance</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {analysis.match.lowRelevance.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-ink-900">Potentially less relevant</h3>
              <ul className="mt-1.5 space-y-1.5">
                {analysis.match.lowRelevance.map((p) => (
                  <li key={p.itemId} className="rounded-lg border border-ink-100 px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-ink-800">{p.label}</span>
                      <Badge tone="neutral">{p.score} relevance</Badge>
                    </div>
                    <ExcludeButton itemId={p.itemId} config={config} applyChange={applyChange} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function MatchList({
  title,
  hint,
  items,
  tone,
}: {
  title: string;
  hint: string;
  items: string[];
  tone: "green" | "amber";
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold text-ink-900">
        {title} <span className="font-normal text-ink-400">— {hint}</span>
      </h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((k) => (
          <span
            key={k}
            className={cx(
              "rounded-full px-2.5 py-1 text-xs font-medium",
              tone === "green" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800",
            )}
          >
            {k}
          </span>
        ))}
      </div>
    </section>
  );
}

function ExcludeButton({
  itemId,
  config,
  applyChange,
}: {
  itemId: string;
  config: ResumeConfig;
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
}) {
  // The item may be an experience or a project; write the exclusion into both
  // maps — compose only reads the one that owns the id.
  const excluded =
    config.selections["experience"]?.[itemId]?.included === false ||
    config.selections["projects"]?.[itemId]?.included === false;
  return (
    <Button
      size="sm"
      variant="ghost"
      className="mt-1"
      onClick={() =>
        applyChange((c) => ({
          ...c,
          selections: {
            ...c.selections,
            experience: {
              ...(c.selections["experience"] ?? {}),
              [itemId]: { included: excluded, sortOrder: c.selections["experience"]?.[itemId]?.sortOrder ?? null },
            },
            projects: {
              ...(c.selections["projects"] ?? {}),
              [itemId]: { included: excluded, sortOrder: c.selections["projects"]?.[itemId]?.sortOrder ?? null },
            },
          },
        }))
      }
    >
      {excluded ? "Re-include in this resume" : "Exclude from this resume"}
    </Button>
  );
}
