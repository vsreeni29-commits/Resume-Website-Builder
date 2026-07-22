import { describe, expect, it } from "vitest";
import { composeResume } from "@/lib/engine/compose";
import { fitResume } from "@/lib/engine/fit";
import { approximateMeasurer } from "@/lib/engine/measure";
import { MIN_BODY_PT, resolveMetrics } from "@/lib/engine/metrics";
import { themeSchema } from "@/lib/schemas/resume";
import { makeExperience, makeProfile, makeResume, row } from "../fixtures";

const settings = (pageLimit = 1) => ({
  pageSize: "A4" as const,
  density: "comfortable" as const,
  pageLimit,
  theme: themeSchema.parse({}),
  mainColumnFraction: 1,
});

function bigProfile(positions: number) {
  const profile = makeProfile();
  profile.sections.experience = Array.from({ length: positions }, (_, i) =>
    row(makeExperience({ title: `Role ${i}`, employer: `Company ${i}` }), { sortOrder: i }),
  );
  return profile;
}

describe("fitResume", () => {
  it("applies no adjustments when content already fits", () => {
    const fit = fitResume(composeResume(makeProfile(), makeResume()), settings(2), approximateMeasurer, {
      twoColumn: false,
      autoTighten: true,
    });
    expect(fit.layout.fitsPageLimit).toBe(true);
    expect(fit.appliedAdjustments).toHaveLength(0);
    expect(fit.effectiveDensity).toBe("comfortable");
  });

  it("tightens spacing progressively and reports each reversible step", () => {
    const fit = fitResume(composeResume(bigProfile(6), makeResume()), settings(1), approximateMeasurer, {
      twoColumn: false,
      autoTighten: true,
    });
    expect(fit.appliedAdjustments.length).toBeGreaterThan(0);
    expect(["compact", "ultra"]).toContain(fit.effectiveDensity);
  });

  it("suggests exclusions and reports an unrealistic page limit instead of hiding content", () => {
    const composed = composeResume(bigProfile(10), makeResume());
    const fit = fitResume(composed, settings(1), approximateMeasurer, { twoColumn: false, autoTighten: true });
    expect(fit.layout.fitsPageLimit).toBe(false);
    // Content still fully present.
    const placed = fit.layout.pages.flatMap((p) => p.blocks).filter((b) => b.kind === "itemHead").length;
    expect(placed).toBeGreaterThanOrEqual(10);
    expect(fit.suggestions.some((s) => s.id.startsWith("exclude:"))).toBe(true);
    expect(fit.suggestions.some((s) => s.id === "page-limit" && s.kind === "warning")).toBe(true);
  });

  it("never tightens when autoTighten is off", () => {
    const fit = fitResume(composeResume(bigProfile(10), makeResume()), settings(1), approximateMeasurer, {
      twoColumn: false,
      autoTighten: false,
    });
    expect(fit.effectiveDensity).toBe("comfortable");
    expect(fit.appliedAdjustments).toHaveLength(0);
  });
});

describe("density and font floors", () => {
  it("never resolves body text below the 9.5pt accessibility floor", () => {
    for (const density of ["comfortable", "compact", "ultra"] as const) {
      const metrics = resolveMetrics({
        pageSize: "A4",
        density,
        pageLimit: 1,
        theme: themeSchema.parse({ fontScale: 0.95 }),
        mainColumnFraction: 1,
      });
      expect(metrics.bodyPt).toBeGreaterThanOrEqual(MIN_BODY_PT);
    }
  });

  it("clamps margins to safe limits", () => {
    const wide = resolveMetrics({
      pageSize: "A4",
      density: "comfortable",
      pageLimit: 1,
      theme: themeSchema.parse({ marginScale: 1.25 }),
      mainColumnFraction: 1,
    });
    expect(wide.marginPt).toBeLessThanOrEqual(72);
    expect(wide.marginPt).toBeGreaterThanOrEqual(28);
  });
});
