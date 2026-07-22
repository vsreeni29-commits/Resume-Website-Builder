import type { FullProfile } from "@/lib/engine/types";
import { scoreExperience, scoreProject } from "@/lib/engine/relevance";
import type { SkillCategoryData, WorkExperienceData, ProjectData } from "@/lib/schemas/sections";
import type { JdExtraction } from "./extract";

export interface KeywordMatch {
  keyword: string;
  /** "strong" = listed as a skill; "partial" = appears in experience text only. */
  strength: "strong" | "partial";
  evidence: string[];
}

export interface MissingKeyword {
  keyword: string;
  required: boolean;
  /** Profile snippets that might support adding it — user decides, never auto-added. */
  possibleEvidence: string[];
}

export interface JdMatchResult {
  matches: KeywordMatch[];
  missing: MissingKeyword[];
  /** Keywords with no supporting evidence anywhere in the profile. */
  genuineGaps: string[];
  prioritise: { itemId: string; label: string; score: number }[];
  lowRelevance: { itemId: string; label: string; score: number }[];
  coveragePercent: number;
}

/**
 * Compares an extracted job description against the user's verified profile.
 * Only ever surfaces wording supported by existing profile content — a skill
 * appearing in the JD is NEVER suggested as an addition without evidence.
 */
export function matchProfileToJd(profile: FullProfile, jd: JdExtraction): JdMatchResult {
  const skillNames = new Set<string>();
  for (const row of profile.sections.skills.filter((r) => !r.hidden)) {
    for (const s of (row.data as SkillCategoryData).skills) skillNames.add(s.name.toLowerCase());
  }

  const corpusChunks: { label: string; text: string }[] = [];
  for (const row of profile.sections.experience.filter((r) => !r.hidden)) {
    const d = row.data as WorkExperienceData;
    corpusChunks.push({
      label: `${d.title || "Role"} @ ${d.employer || "—"}`,
      text: [
        d.summary,
        d.technologies.join(" "),
        d.achievements.map((a) => `${a.text} ${a.technologies.join(" ")}`).join(" "),
        d.responsibilities.join(" "),
      ]
        .join(" ")
        .toLowerCase(),
    });
  }
  for (const row of profile.sections.projects.filter((r) => !r.hidden)) {
    const d = row.data as ProjectData;
    corpusChunks.push({
      label: `Project: ${d.displayName || d.name || "—"}`,
      text: [d.problem, d.solution, d.contributions.join(" "), d.technologies.join(" ")].join(" ").toLowerCase(),
    });
  }

  const targetKeywords = [...new Set([...jd.requiredSkills, ...jd.preferredSkills])];
  const matches: KeywordMatch[] = [];
  const missing: MissingKeyword[] = [];

  for (const keyword of targetKeywords) {
    const inSkills = [...skillNames].some((s) => s.includes(keyword) || keyword.includes(s));
    const evidence = corpusChunks.filter((c) => c.text.includes(keyword)).map((c) => c.label);
    if (inSkills) {
      matches.push({ keyword, strength: "strong", evidence });
    } else if (evidence.length > 0) {
      matches.push({ keyword, strength: "partial", evidence });
    } else {
      missing.push({ keyword, required: jd.requiredSkills.includes(keyword), possibleEvidence: [] });
    }
  }

  // For missing keywords, look for weaker supporting evidence (substrings of
  // related terms) so the user can judge whether they genuinely have it.
  const genuineGaps: string[] = [];
  for (const m of missing) {
    const stem = m.keyword.slice(0, Math.max(4, m.keyword.length - 2));
    m.possibleEvidence = corpusChunks.filter((c) => c.text.includes(stem)).map((c) => c.label);
    if (m.possibleEvidence.length === 0) genuineGaps.push(m.keyword);
  }

  // Rank experience/projects by relevance to the JD keywords.
  const scored: { itemId: string; label: string; score: number }[] = [];
  for (const row of profile.sections.experience.filter((r) => !r.hidden)) {
    const d = row.data as WorkExperienceData;
    scored.push({
      itemId: row.id,
      label: `${d.title || "Role"} @ ${d.employer || "—"}`,
      score: scoreExperience(row.id, d, jd.keywords).score,
    });
  }
  for (const row of profile.sections.projects.filter((r) => !r.hidden)) {
    const d = row.data as ProjectData;
    scored.push({
      itemId: row.id,
      label: `Project: ${d.displayName || d.name || "—"}`,
      score: scoreProject(row.id, d, jd.keywords).score,
    });
  }
  scored.sort((a, b) => b.score - a.score);

  const coveragePercent =
    targetKeywords.length === 0
      ? 100
      : Math.round((matches.length / targetKeywords.length) * 100);

  return {
    matches,
    missing,
    genuineGaps,
    prioritise: scored.filter((s) => s.score >= 55).slice(0, 6),
    lowRelevance: scored.filter((s) => s.score < 35).slice(-4),
    coveragePercent,
  };
}
