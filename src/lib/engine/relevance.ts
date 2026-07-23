import type { WorkExperienceData, ProjectData } from "@/lib/schemas/sections";
import { recencyScore } from "./dates";

export interface RelevanceFactor {
  label: string;
  score: number;
  weight: number;
}

export interface RelevanceResult {
  itemId: string;
  score: number;
  factors: RelevanceFactor[];
}

const METRIC_PATTERN = /\d+(\.\d+)?\s*(%|percent|x|ms|s\b|k\b|m\b|users|requests|hours|days|\$|€|£|₹)/i;

export function hasQuantifiedImpact(text: string): boolean {
  return METRIC_PATTERN.test(text) || /\d/.test(text);
}

function keywordOverlap(corpus: string, keywords: string[]): number {
  if (keywords.length === 0) return 0.5;
  const lower = corpus.toLowerCase();
  const hits = keywords.filter((k) => lower.includes(k.toLowerCase())).length;
  return hits / keywords.length;
}

const IMPORTANCE_SCORE = { high: 1, normal: 0.6, low: 0.25 } as const;

/**
 * Deterministic relevance score (0–100) with explainable factors, used to
 * rank items against a target role and to power "prioritise / consider
 * excluding" recommendations. Never used to hide anything automatically.
 */
export function scoreExperience(
  itemId: string,
  data: WorkExperienceData,
  keywords: string[],
  now = new Date(),
): RelevanceResult {
  const corpus = [
    data.title,
    data.employer,
    data.summary,
    data.domain,
    data.technologies.join(" "),
    data.achievements.map((a) => `${a.text} ${a.technologies.join(" ")} ${a.tags.join(" ")}`).join(" "),
    data.responsibilities.join(" "),
    data.tags.join(" "),
  ].join(" ");

  const visibleAchievements = data.achievements.filter((a) => !a.hidden);
  const quantified =
    visibleAchievements.length === 0
      ? 0.3
      : visibleAchievements.filter((a) => hasQuantifiedImpact(`${a.text} ${a.metric}`)).length /
        visibleAchievements.length;

  const importanceAvg =
    visibleAchievements.length === 0
      ? 0.6
      : visibleAchievements.reduce((sum, a) => sum + IMPORTANCE_SCORE[a.importance], 0) /
        visibleAchievements.length;

  const factors: RelevanceFactor[] = [
    { label: "Keyword match with target role", score: keywordOverlap(corpus, keywords), weight: 0.35 },
    { label: "Recency", score: recencyScore(data.endDate, data.current, now), weight: 0.25 },
    { label: "Quantified impact", score: quantified, weight: 0.2 },
    { label: "Marked importance", score: importanceAvg, weight: 0.2 },
  ];
  return { itemId, score: combine(factors), factors };
}

export function scoreProject(
  itemId: string,
  data: ProjectData,
  keywords: string[],
  now = new Date(),
): RelevanceResult {
  const corpus = [
    data.name,
    data.role,
    data.problem,
    data.solution,
    data.contributions.join(" "),
    data.technologies.join(" "),
    data.tags.join(" "),
  ].join(" ");
  const factors: RelevanceFactor[] = [
    { label: "Keyword match with target role", score: keywordOverlap(corpus, keywords), weight: 0.45 },
    { label: "Recency", score: recencyScore(data.endDate, data.status === "ongoing", now), weight: 0.25 },
    { label: "Measurable outcome", score: data.outcome && hasQuantifiedImpact(data.outcome) ? 1 : 0.3, weight: 0.3 },
  ];
  return { itemId, score: combine(factors), factors };
}

function combine(factors: RelevanceFactor[]): number {
  const total = factors.reduce((sum, f) => sum + f.score * f.weight, 0);
  const weight = factors.reduce((sum, f) => sum + f.weight, 0);
  return Math.round((total / weight) * 100);
}

/** Detects near-duplicate bullet texts across a list (normalized token overlap). */
export function findDuplicateContent(texts: { id: string; text: string }[]): Array<[string, string]> {
  const tokenized = texts.map((t) => ({
    id: t.id,
    tokens: new Set(t.text.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter((w) => w.length > 3)),
  }));
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i < tokenized.length; i++) {
    for (let j = i + 1; j < tokenized.length; j++) {
      const a = tokenized[i]!;
      const b = tokenized[j]!;
      if (a.tokens.size === 0 || b.tokens.size === 0) continue;
      let overlap = 0;
      for (const tok of a.tokens) if (b.tokens.has(tok)) overlap += 1;
      const ratio = overlap / Math.min(a.tokens.size, b.tokens.size);
      if (ratio >= 0.7) pairs.push([a.id, b.id]);
    }
  }
  return pairs;
}
