import { describe, expect, it } from "vitest";
import { composeResume } from "@/lib/engine/compose";
import { runQualityChecks } from "@/lib/quality/checks";
import { makeExperience, makeProfile, makeResume, row } from "../fixtures";

describe("runQualityChecks", () => {
  it("flags missing contact info", () => {
    const profile = makeProfile();
    profile.contact.email = "";
    profile.contact.phone = "";
    const report = runQualityChecks(profile, composeResume(profile, makeResume()), makeResume(), null);
    expect(report.issues.map((i) => i.id)).toEqual(
      expect.arrayContaining(["missing-email", "missing-phone"]),
    );
    expect(report.scores.completeness).toBeLessThan(100);
  });

  it("flags weak openers and first-person pronouns", () => {
    const profile = makeProfile();
    profile.sections.experience = [
      row(
        makeExperience({
          achievements: [],
          responsibilities: ["Responsible for maintaining the build system", "I wrote unit tests for my team"],
        }),
      ),
    ];
    const report = runQualityChecks(profile, composeResume(profile, makeResume()), makeResume(), null);
    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain("weak-openers");
    expect(ids).toContain("first-person");
  });

  it("every score is explainable through its factor list", () => {
    const profile = makeProfile();
    profile.contact.email = "";
    const report = runQualityChecks(profile, composeResume(profile, makeResume()), makeResume(), null);
    for (const [category, score] of Object.entries(report.scores)) {
      const deducted = report.factors[category as keyof typeof report.factors].reduce((s, f) => s + f.deduction, 0);
      expect(score).toBe(Math.max(0, 100 - Math.round(deducted)));
    }
  });

  it("flags duplicate skills across categories", () => {
    const profile = makeProfile();
    profile.sections.skills.push(
      row({
        name: "Extra",
        skills: [{ id: "x", name: "TypeScript", proficiency: "", yearsOfExperience: null, lastUsed: "", evidence: "", certification: "", relevance: "normal" }],
      }),
    );
    const report = runQualityChecks(profile, composeResume(profile, makeResume()), makeResume(), null);
    expect(report.issues.map((i) => i.id)).toContain("duplicate-skills");
  });

  it("notes the two-column ATS trade-off", () => {
    const resume = makeResume({ templateId: "modern-compact" });
    const profile = makeProfile();
    const report = runQualityChecks(profile, composeResume(profile, resume), resume, null);
    expect(report.issues.map((i) => i.id)).toContain("two-column-note");
  });
});
