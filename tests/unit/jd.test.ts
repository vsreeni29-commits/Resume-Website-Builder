import { describe, expect, it } from "vitest";
import { extractJobDescription } from "@/lib/jd/extract";
import { matchProfileToJd } from "@/lib/jd/match";
import { makeProfile } from "../fixtures";

const JD = `Senior Software Engineer

We are looking for a Senior Software Engineer to join our payments team.

Responsibilities:
- Design and build scalable services in TypeScript and Node.js
- Operate Kubernetes workloads in production
- Mentor junior engineers

Requirements:
- 5+ years of software engineering experience
- Strong TypeScript and PostgreSQL skills
- Experience with Kubernetes required

Nice to have:
- Terraform
- Kafka experience is a plus
`;

describe("extractJobDescription", () => {
  it("extracts title, skills, seniority and years", () => {
    const ex = extractJobDescription(JD);
    expect(ex.jobTitle).toBe("Senior Software Engineer");
    expect(ex.requiredSkills).toEqual(expect.arrayContaining(["typescript", "postgresql", "kubernetes"]));
    expect(ex.preferredSkills).toEqual(expect.arrayContaining(["terraform"]));
    expect(ex.yearsOfExperience).toBe(5);
    expect(ex.seniority).toBe("senior");
  });
});

describe("matchProfileToJd", () => {
  it("classifies strong matches, partial matches and genuine gaps", () => {
    const profile = makeProfile();
    const result = matchProfileToJd(profile, extractJobDescription(JD));
    const strong = result.matches.filter((m) => m.strength === "strong").map((m) => m.keyword);
    expect(strong).toContain("typescript");
    // Kubernetes appears in achievements but not the skills list → partial.
    const partial = result.matches.filter((m) => m.strength === "partial").map((m) => m.keyword);
    expect(partial).toContain("kubernetes");
    // Kafka is nowhere in the profile → genuine gap, never a suggestion to add.
    expect(result.genuineGaps).toContain("kafka");
    const missingKafka = result.missing.find((m) => m.keyword === "kafka");
    expect(missingKafka?.possibleEvidence).toHaveLength(0);
  });

  it("ranks relevant experience for prioritisation", () => {
    const result = matchProfileToJd(makeProfile(), extractJobDescription(JD));
    expect(result.prioritise.length).toBeGreaterThan(0);
    expect(result.coveragePercent).toBeGreaterThan(0);
    expect(result.coveragePercent).toBeLessThanOrEqual(100);
  });
});
