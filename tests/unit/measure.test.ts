import { describe, expect, it } from "vitest";
import { approximateMeasurer, countLines, flattenToBlocks } from "@/lib/engine/measure";
import { composeResume } from "@/lib/engine/compose";
import { resolveMetrics } from "@/lib/engine/metrics";
import { themeSchema } from "@/lib/schemas/resume";
import { makeProfile, makeResume } from "../fixtures";

describe("countLines", () => {
  it("is deterministic and monotonic with text length", () => {
    const short = countLines("Short bullet", 300, 10.5, approximateMeasurer);
    const long = countLines("word ".repeat(80), 300, 10.5, approximateMeasurer);
    expect(short).toBe(1);
    expect(long).toBeGreaterThan(short);
    expect(countLines("word ".repeat(80), 300, 10.5, approximateMeasurer)).toBe(long);
  });
  it("handles empty text", () => {
    expect(countLines("", 300, 10.5, approximateMeasurer)).toBe(0);
  });
});

describe("flattenToBlocks", () => {
  const metrics = resolveMetrics({
    pageSize: "A4",
    density: "comfortable",
    pageLimit: 1,
    theme: themeSchema.parse({}),
    mainColumnFraction: 0.68,
  });

  it("produces header, headings, items and bullets with break constraints", () => {
    const { main } = flattenToBlocks(composeResume(makeProfile(), makeResume()), metrics, approximateMeasurer, {
      twoColumn: false,
    });
    expect(main[0]!.kind).toBe("docHeader");
    const heading = main.find((b) => b.kind === "sectionHeading");
    expect(heading?.keepWithNext).toBe(true);
    const itemHead = main.find((b) => b.kind === "itemHead" && b.sectionKey === "experience");
    expect(itemHead?.keepWithNext).toBe(true);
    expect(itemHead!.minFollowers).toBeGreaterThanOrEqual(1);
    expect(main.every((b) => b.heightPt > 0)).toBe(true);
  });

  it("routes sidebar sections to the sidebar for two-column templates", () => {
    const { main, sidebar } = flattenToBlocks(
      composeResume(makeProfile(), makeResume({ templateId: "modern-compact" })),
      metrics,
      approximateMeasurer,
      { twoColumn: true },
    );
    expect(sidebar.some((b) => b.sectionKey === "skills")).toBe(true);
    expect(main.some((b) => b.sectionKey === "skills")).toBe(false);
    expect(main.some((b) => b.sectionKey === "experience")).toBe(true);
  });
});
