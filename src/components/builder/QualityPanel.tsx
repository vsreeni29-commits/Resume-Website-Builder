"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { QualityReport } from "@/lib/quality/checks";
import { Badge, Skeleton, cx } from "@/components/ui";

const CATEGORY_LABELS: Record<string, string> = {
  completeness: "Completeness",
  readability: "Readability",
  impact: "Impact",
  ats: "ATS compatibility",
  relevance: "Target-role relevance",
};

/**
 * Explainable quality panel: five scores, each with the exact factors that
 * produced it. Scores are guidance only — no claim of guaranteed selection.
 */
export function QualityPanel({ resumeId, configVersion }: { resumeId: string; configVersion: number }) {
  const { data, isLoading } = useQuery({
    queryKey: ["quality", resumeId, configVersion],
    queryFn: () => api<{ report: QualityReport; pages: number; fits: boolean }>(`/api/resumes/${resumeId}/quality`),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const { report } = data;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Object.entries(report.scores).map(([category, score]) => (
          <div key={category} className="rounded-lg border border-ink-100 bg-white p-3">
            <p className="text-xs text-ink-500">{CATEGORY_LABELS[category]}</p>
            <p
              className={cx(
                "text-xl font-bold tabular-nums",
                score >= 80 ? "text-emerald-700" : score >= 55 ? "text-amber-600" : "text-red-600",
              )}
            >
              {score}
            </p>
          </div>
        ))}
      </div>
      <p className="text-xs text-ink-400">
        Scores explain what the checks found — they can't guarantee selection or that a specific ATS
        will parse perfectly. Every deduction is listed below.
      </p>

      {report.issues.length === 0 ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          No issues found by the automated checks. A human proofread is still worth it.
        </p>
      ) : (
        <ul className="space-y-2">
          {report.issues.map((issue) => (
            <li
              key={issue.id}
              className={cx(
                "rounded-lg border p-3",
                issue.severity === "error"
                  ? "border-red-200 bg-red-50"
                  : issue.severity === "warning"
                    ? "border-amber-200 bg-amber-50"
                    : "border-ink-100 bg-white",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-900">{issue.title}</p>
                <span className="flex items-center gap-1.5">
                  <Badge tone="neutral">{CATEGORY_LABELS[issue.category]}</Badge>
                  <Badge tone={issue.severity === "error" ? "red" : issue.severity === "warning" ? "amber" : "neutral"}>
                    −{issue.deduction}
                  </Badge>
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">{issue.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
