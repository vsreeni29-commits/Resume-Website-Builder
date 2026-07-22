import { composeResume } from "@/lib/engine/compose";
import { fitResume } from "@/lib/engine/fit";
import { approximateMeasurer } from "@/lib/engine/measure";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { TEMPLATES } from "@/lib/templates/meta";

export interface PreflightIssue {
  id: string;
  severity: "error" | "warning";
  title: string;
  detail: string;
}

export interface PreflightResult {
  ok: boolean;
  issues: PreflightIssue[];
  estimatedPages: number;
  fitsPageLimit: boolean;
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/;

/**
 * Export preflight: runs before PDF generation and blocks on hard errors
 * (empty document, invalid links, control characters) while surfacing
 * warnings (overflow, empty-looking sections) the user can override.
 */
export function runPreflight(profile: FullProfile, resume: ResumeConfig): PreflightResult {
  const issues: PreflightIssue[] = [];
  const composed = composeResume(profile, resume);
  const template = TEMPLATES[resume.templateId];
  const fit = fitResume(
    composed,
    {
      pageSize: resume.pageSize,
      density: resume.density,
      pageLimit: resume.pageLimit,
      theme: resume.theme,
      mainColumnFraction: template.mainColumnFraction,
    },
    approximateMeasurer,
    { twoColumn: template.twoColumn, autoTighten: true },
  );

  if (!composed.header.name || composed.header.name === "Your Name") {
    issues.push({
      id: "no-name",
      severity: "error",
      title: "Missing name",
      detail: "Add your full name in Contact information before exporting.",
    });
  }
  if (composed.sections.length === 0 && !composed.summaryText.trim()) {
    issues.push({
      id: "empty-document",
      severity: "error",
      title: "The resume is empty",
      detail: "No sections are selected for this resume. Include at least one section.",
    });
  }
  for (const section of composed.sections) {
    if (section.items.length === 0) {
      issues.push({
        id: `empty-section:${section.key}`,
        severity: "warning",
        title: `"${section.title}" has no items`,
        detail: "The section heading would print with nothing under it.",
      });
    }
  }
  for (const link of composed.header.links) {
    try {
      const u = new URL(link.url);
      if (!["http:", "https:"].includes(u.protocol)) throw new Error("protocol");
    } catch {
      issues.push({
        id: `bad-link:${link.label}`,
        severity: "error",
        title: `Broken ${link.label} link`,
        detail: `"${link.url}" is not a valid http(s) URL and would produce a broken hyperlink.`,
      });
    }
  }
  const allText = JSON.stringify(composed);
  if (CONTROL_CHARS.test(allText)) {
    issues.push({
      id: "control-chars",
      severity: "error",
      title: "Invalid characters found",
      detail: "Some text contains control characters that break text extraction. Re-paste the affected content as plain text.",
    });
  }
  if (!fit.layout.fitsPageLimit) {
    issues.push({
      id: "overflow",
      severity: "warning",
      title: `Content needs ${fit.layout.totalPages} pages (limit ${resume.pageLimit})`,
      detail: "The PDF will include every page rather than cutting content. Resolve overflow in the builder or raise the page limit.",
    });
  }

  return {
    ok: !issues.some((i) => i.severity === "error"),
    issues,
    estimatedPages: fit.layout.totalPages,
    fitsPageLimit: fit.layout.fitsPageLimit,
  };
}
