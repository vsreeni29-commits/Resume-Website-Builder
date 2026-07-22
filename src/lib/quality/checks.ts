import { findEmploymentGaps } from "@/lib/engine/dates";
import { findDuplicateContent, hasQuantifiedImpact } from "@/lib/engine/relevance";
import type { ComposedResume, FitResult, FullProfile, ResumeConfig } from "@/lib/engine/types";
import type { SkillCategoryData, WorkExperienceData } from "@/lib/schemas/sections";

export type QualityCategory = "completeness" | "readability" | "impact" | "ats" | "relevance";
export type QualitySeverity = "info" | "warning" | "error";

export interface QualityIssue {
  id: string;
  category: QualityCategory;
  severity: QualitySeverity;
  title: string;
  detail: string;
  targetId?: string;
  /** Score points deducted from the category (explains the score). */
  deduction: number;
}

export interface QualityReport {
  issues: QualityIssue[];
  scores: Record<QualityCategory, number>;
  /** Explicit factor list per category so every score is explainable. */
  factors: Record<QualityCategory, { label: string; deduction: number }[]>;
}

const ACTION_VERBS = new Set([
  "led", "built", "designed", "developed", "launched", "delivered", "reduced", "increased",
  "improved", "migrated", "automated", "optimized", "optimised", "architected", "created",
  "implemented", "shipped", "scaled", "mentored", "owned", "drove", "established", "streamlined",
  "modernized", "modernised", "refactored", "accelerated", "cut", "grew", "saved", "won",
  "negotiated", "managed", "coordinated", "spearheaded", "founded", "initiated", "transformed",
]);

const WEAK_OPENERS = ["responsible for", "worked on", "helped with", "involved in", "tasked with", "duties included"];
const FIRST_PERSON = /\b(i|my|me|we, |our)\b/i;

/**
 * Runs every explainable quality/ATS check against the profile + composed
 * resume + layout. Pure and deterministic; each issue carries the deduction
 * that produced the category score.
 */
export function runQualityChecks(
  profile: FullProfile,
  composed: ComposedResume,
  resume: ResumeConfig,
  fit: FitResult | null,
): QualityReport {
  const issues: QualityIssue[] = [];
  const push = (issue: Omit<QualityIssue, "deduction"> & { deduction?: number }) =>
    issues.push({ deduction: 8, ...issue });

  // --- Completeness -------------------------------------------------------
  const c = profile.contact;
  if (!c.email) push({ id: "missing-email", category: "completeness", severity: "error", title: "Missing email address", detail: "Recruiters need a way to contact you. Add an email in Contact information.", deduction: 20 });
  if (!c.phone) push({ id: "missing-phone", category: "completeness", severity: "warning", title: "Missing phone number", detail: "Most recruiters expect a phone number. Add one in Contact information.", deduction: 8 });
  if (!c.fullName) push({ id: "missing-name", category: "completeness", severity: "error", title: "Missing full name", detail: "Add your full name in Contact information.", deduction: 20 });
  if (!composed.summaryText.trim()) {
    push({ id: "missing-summary", category: "completeness", severity: "warning", title: "No professional summary", detail: "A 2–3 line summary helps a 6-second scan. Add one in the Summary section.", deduction: 10 });
  } else if (composed.summaryText.trim().length < 60) {
    push({ id: "weak-summary", category: "completeness", severity: "info", title: "Professional summary is very short", detail: "Your summary is under 60 characters. Consider expanding it to 2–3 lines covering scope, strengths and target role.", deduction: 5 });
  }
  if (!resume.targetRole.trim()) {
    push({ id: "no-target-role", category: "relevance", severity: "info", title: "No target role set", detail: "Setting a target role lets CompactCV rank content relevance and tailor checks.", deduction: 10 });
  }
  const expRows = profile.sections.experience.filter((r) => !r.hidden);
  if (expRows.length === 0 && profile.sections.projects.filter((r) => !r.hidden).length === 0) {
    push({ id: "no-experience", category: "completeness", severity: "warning", title: "No experience or projects", detail: "Add work experience or projects so the resume shows evidence of your skills.", deduction: 20 });
  }

  // --- Link validation ----------------------------------------------------
  for (const link of composed.header.links) {
    try {
      const u = new URL(link.url);
      if (!["http:", "https:"].includes(u.protocol)) throw new Error("bad protocol");
    } catch {
      push({ id: `bad-link:${link.label}`, category: "ats", severity: "error", title: `Invalid ${link.label} URL`, detail: `The ${link.label} link is not a valid http(s) URL and will be broken in the PDF.`, deduction: 10 });
    }
  }

  // --- Bullet-level checks ------------------------------------------------
  const allBullets: { id: string; text: string; itemId: string }[] = [];
  for (const section of composed.sections) {
    for (const item of section.items) {
      for (const bullet of item.bullets) allBullets.push({ id: bullet.id, text: bullet.text, itemId: item.id });
    }
  }

  const verbCounts = new Map<string, number>();
  let weakBullets = 0;
  let noMetricBullets = 0;
  let longBullets = 0;
  let firstPerson = 0;
  for (const bullet of allBullets) {
    const lower = bullet.text.toLowerCase();
    const firstWord = lower.split(/\s+/)[0] ?? "";
    verbCounts.set(firstWord, (verbCounts.get(firstWord) ?? 0) + 1);
    if (WEAK_OPENERS.some((w) => lower.startsWith(w))) weakBullets += 1;
    else if (!ACTION_VERBS.has(firstWord.replace(/[^a-z]/g, ""))) {
      // not weak, but also not a recognised action verb — softer signal
    }
    if (!hasQuantifiedImpact(bullet.text)) noMetricBullets += 1;
    if (bullet.text.length > 220) longBullets += 1;
    if (FIRST_PERSON.test(bullet.text)) firstPerson += 1;
  }
  if (weakBullets > 0) {
    push({ id: "weak-openers", category: "impact", severity: "warning", title: `${weakBullets} bullet${weakBullets > 1 ? "s" : ""} start with weak phrasing`, detail: `Phrases like "responsible for" or "worked on" undersell impact. Open with an action verb such as "Led", "Built" or "Reduced".`, deduction: Math.min(20, weakBullets * 4) });
  }
  if (allBullets.length > 0 && noMetricBullets / allBullets.length > 0.6) {
    push({ id: "few-metrics", category: "impact", severity: "warning", title: "Most bullets lack measurable results", detail: `${noMetricBullets} of ${allBullets.length} bullets have no numbers. Where truthful, add scale, %, time or money — never invent figures.`, deduction: 15 });
  }
  if (longBullets > 0) {
    push({ id: "long-bullets", category: "readability", severity: "info", title: `${longBullets} very long bullet${longBullets > 1 ? "s" : ""}`, detail: "Bullets over ~220 characters are hard to scan. Aim for one outcome per bullet in 1–2 lines.", deduction: Math.min(15, longBullets * 3) });
  }
  if (firstPerson > 0) {
    push({ id: "first-person", category: "readability", severity: "warning", title: "First-person pronouns found", detail: `${firstPerson} bullet${firstPerson > 1 ? "s use" : " uses"} "I/my/we". Resume convention drops pronouns: "Led migration…" not "I led migration…".`, deduction: Math.min(12, firstPerson * 3) });
  }
  for (const [verb, count] of verbCounts) {
    if (count >= 4 && verb.length > 2) {
      push({ id: `repeated-verb:${verb}`, category: "readability", severity: "info", title: `"${capitalize(verb)}" starts ${count} bullets`, detail: "Vary opening verbs so consecutive bullets don't blur together.", deduction: 4 });
    }
  }
  const duplicates = findDuplicateContent(allBullets.map((b) => ({ id: b.id, text: b.text })));
  if (duplicates.length > 0) {
    push({ id: "duplicate-bullets", category: "readability", severity: "warning", title: `${duplicates.length} near-duplicate bullet pair${duplicates.length > 1 ? "s" : ""}`, detail: "Some bullets say almost the same thing. Merge or differentiate them to save space and attention.", deduction: Math.min(12, duplicates.length * 4) });
  }

  // --- Punctuation consistency -------------------------------------------
  if (allBullets.length >= 3) {
    const withPeriod = allBullets.filter((b) => b.text.trim().endsWith(".")).length;
    if (withPeriod > 0 && withPeriod < allBullets.length) {
      push({ id: "punctuation", category: "readability", severity: "info", title: "Inconsistent bullet punctuation", detail: `${withPeriod} of ${allBullets.length} bullets end with a period. Pick one style and apply it everywhere.`, deduction: 4 });
    }
  }

  // --- Dates & gaps -------------------------------------------------------
  const periods = expRows.map((r) => {
    const d = r.data as WorkExperienceData;
    return { id: r.id, start: d.startDate, end: d.endDate, current: d.current };
  });
  const missingDates = periods.filter((p) => !p.start || (!p.end && !p.current));
  if (missingDates.length > 0) {
    push({ id: "missing-dates", category: "ats", severity: "warning", title: `${missingDates.length} position${missingDates.length > 1 ? "s" : ""} missing dates`, detail: "ATS parsers and recruiters expect start and end dates on every position.", deduction: 10 });
  }
  const gaps = findEmploymentGaps(periods, 6);
  const explainedBreaks = profile.sections.careerBreaks.filter((r) => !r.hidden).length;
  if (gaps.length > explainedBreaks) {
    push({ id: "employment-gaps", category: "completeness", severity: "info", title: `${gaps.length} employment gap${gaps.length > 1 ? "s" : ""} of 6+ months`, detail: "Consider adding a Career break entry to explain the gap on your terms — recruiters prefer a stated reason over a silent gap.", deduction: 5 });
  }

  // --- Skills -------------------------------------------------------------
  const skillNames: string[] = [];
  for (const row of profile.sections.skills.filter((r) => !r.hidden)) {
    for (const s of (row.data as SkillCategoryData).skills) skillNames.push(s.name.toLowerCase());
  }
  const dupSkills = skillNames.filter((s, i) => skillNames.indexOf(s) !== i);
  if (dupSkills.length > 0) {
    push({ id: "duplicate-skills", category: "ats", severity: "warning", title: "Duplicate skills listed", detail: `${[...new Set(dupSkills)].slice(0, 5).join(", ")} appear${dupSkills.length === 1 ? "s" : ""} more than once across categories.`, deduction: 6 });
  }
  // Keyword stuffing: any single skill token repeated excessively in bullets.
  const corpus = allBullets.map((b) => b.text.toLowerCase()).join(" ");
  for (const skill of new Set(skillNames)) {
    if (skill.length < 3) continue;
    const count = corpus.split(skill).length - 1;
    if (count >= 8) {
      push({ id: `stuffing:${skill}`, category: "ats", severity: "info", title: `"${skill}" appears ${count} times`, detail: "Repeating a keyword too often reads as keyword stuffing to reviewers. Mentioning it 2–4 times in context is enough.", deduction: 4 });
    }
  }

  // --- Layout / ATS formatting -------------------------------------------
  if (fit) {
    if (!fit.layout.fitsPageLimit) {
      push({ id: "overflow", category: "ats", severity: "warning", title: "Content exceeds the selected page count", detail: `The resume currently needs ${fit.layout.totalPages} pages. See the Overflow panel for exactly what doesn't fit and reversible ways to resolve it.`, deduction: 12 });
    }
    if (fit.effectiveDensity === "ultra") {
      push({ id: "ultra-density", category: "readability", severity: "info", title: "Ultra-compact spacing in use", detail: "Spacing is at the tightest safe level. The text size remains ≥ 9.5pt, but consider trimming content for easier scanning.", deduction: 5 });
    }
  }
  if (resume.templateId === "modern-compact") {
    push({ id: "two-column-note", category: "ats", severity: "info", title: "Two-column layout in use", detail: "CompactCV keeps a linear reading order for text extraction, but strict ATS systems still parse single-column resumes most reliably. ATS Classic is the safest choice for automated screeners.", deduction: 4 });
  }
  if (c.includePhoto && c.photoUrl) {
    push({ id: "photo", category: "ats", severity: "info", title: "Photo enabled", detail: "Photos are discouraged for US/UK applications and can trip ATS parsers. Keep it only for regions where photos are expected.", deduction: 4 });
  }

  return buildReport(issues);
}

function buildReport(issues: QualityIssue[]): QualityReport {
  const categories: QualityCategory[] = ["completeness", "readability", "impact", "ats", "relevance"];
  const scores = {} as Record<QualityCategory, number>;
  const factors = {} as Record<QualityCategory, { label: string; deduction: number }[]>;
  for (const cat of categories) {
    const catIssues = issues.filter((i) => i.category === cat);
    const deducted = catIssues.reduce((sum, i) => sum + i.deduction, 0);
    scores[cat] = Math.max(0, Math.round(100 - deducted));
    factors[cat] = catIssues.map((i) => ({ label: i.title, deduction: i.deduction }));
  }
  return { issues, scores, factors };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
