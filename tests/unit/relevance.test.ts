import { describe, expect, it } from "vitest";
import { findDuplicateContent, hasQuantifiedImpact, scoreExperience } from "@/lib/engine/relevance";
import { makeExperience } from "../fixtures";
import type { WorkExperienceData } from "@/lib/schemas/sections";

describe("hasQuantifiedImpact", () => {
  it("detects metrics", () => {
    expect(hasQuantifiedImpact("Cut costs 31%")).toBe(true);
    expect(hasQuantifiedImpact("Improved things a lot")).toBe(false);
  });
});

describe("scoreExperience", () => {
  const now = new Date(2026, 0, 1);
  it("ranks keyword-matching, recent, quantified work higher", () => {
    const relevant = scoreExperience(
      "a",
      makeExperience() as WorkExperienceData,
      ["kubernetes", "typescript"],
      now,
    );
    const irrelevant = scoreExperience(
      "b",
      makeExperience({
        title: "Shop Assistant",
        employer: "Retail Co",
        summary: "Stocked shelves",
        technologies: [],
        achievements: [],
        startDate: "2010-01",
        endDate: "2012-01",
        current: false,
      }) as WorkExperienceData,
      ["kubernetes", "typescript"],
      now,
    );
    expect(relevant.score).toBeGreaterThan(irrelevant.score);
    expect(relevant.factors.length).toBeGreaterThan(2);
    const weights = relevant.factors.reduce((s, f) => s + f.weight, 0);
    expect(weights).toBeCloseTo(1, 5);
  });
});

describe("findDuplicateContent", () => {
  it("flags near-duplicates and leaves distinct bullets alone", () => {
    const dupes = findDuplicateContent([
      { id: "1", text: "Led migration of payment services to Kubernetes cluster" },
      { id: "2", text: "Led the migration of payment services to a Kubernetes cluster" },
      { id: "3", text: "Wrote automated accessibility tests for the design system" },
    ]);
    expect(dupes).toEqual([["1", "2"]]);
  });
});
