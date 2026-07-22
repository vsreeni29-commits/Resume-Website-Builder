import { describe, expect, it } from "vitest";
import { paginate } from "@/lib/engine/paginate";
import { resolveMetrics } from "@/lib/engine/metrics";
import { themeSchema } from "@/lib/schemas/resume";
import type { LayoutBlock } from "@/lib/engine/types";

const metrics = resolveMetrics({
  pageSize: "A4",
  density: "comfortable",
  pageLimit: 1,
  theme: themeSchema.parse({}),
  mainColumnFraction: 1,
});

let counter = 0;
function block(partial: Partial<LayoutBlock>): LayoutBlock {
  counter += 1;
  return {
    id: partial.id ?? `b${counter}`,
    kind: partial.kind ?? "bullet",
    sectionKey: partial.sectionKey ?? "experience",
    itemId: partial.itemId ?? null,
    heightPt: partial.heightPt ?? 20,
    gapAbovePt: partial.gapAbovePt ?? 4,
    keepWithNext: partial.keepWithNext ?? false,
    minFollowers: partial.minFollowers ?? 0,
    sidebar: false,
  };
}

describe("paginate", () => {
  it("keeps everything on one page when it fits", () => {
    const blocks = Array.from({ length: 5 }, () => block({ heightPt: 30 }));
    const result = paginate(blocks, [], metrics, 1);
    expect(result.totalPages).toBe(1);
    expect(result.fitsPageLimit).toBe(true);
    expect(result.overflowBlocks).toHaveLength(0);
  });

  it("never drops content — overflow flows to extra pages and is reported", () => {
    const blocks = Array.from({ length: 60 }, () => block({ heightPt: 30 }));
    const result = paginate(blocks, [], metrics, 1);
    expect(result.totalPages).toBeGreaterThan(1);
    expect(result.fitsPageLimit).toBe(false);
    const placed = result.pages.flatMap((p) => p.blocks).length;
    expect(placed).toBe(60);
    expect(result.overflowBlocks.length).toBeGreaterThan(0);
  });

  it("never separates a section heading from its first item", () => {
    const filler = Array.from({ length: 24 }, () => block({ heightPt: 30 }));
    const heading = block({ id: "heading", kind: "sectionHeading", keepWithNext: true, minFollowers: 1, heightPt: 18 });
    const item = block({ id: "item", kind: "itemHead", itemId: "x", keepWithNext: true, minFollowers: 1, heightPt: 30 });
    const bullet = block({ id: "bullet", itemId: "x", heightPt: 24 });
    const result = paginate([...filler, heading, item, bullet], [], metrics, 2);
    for (const page of result.pages) {
      const idx = page.blocks.findIndex((b) => b.id === "heading");
      if (idx >= 0) {
        // Heading must not be the last block on its page.
        expect(idx).toBeLessThan(page.blocks.length - 1);
        expect(page.blocks[idx + 1]!.id).toBe("item");
      }
    }
  });

  it("avoids a single orphaned bullet at the top of a page", () => {
    // Fill so the item's final bullet would land alone on page 2.
    const filler = Array.from({ length: 23 }, () => block({ heightPt: 30 }));
    const item = block({ id: "item", kind: "itemHead", itemId: "x", keepWithNext: true, minFollowers: 2, heightPt: 30 });
    const bullets = Array.from({ length: 3 }, (_, i) => block({ id: `bl${i}`, itemId: "x", heightPt: 24 }));
    const after = block({ id: "after", kind: "itemHead", itemId: "y", heightPt: 30 });
    const result = paginate([...filler, item, ...bullets, after], [], metrics, 3);
    for (let p = 1; p < result.pages.length; p++) {
      const firstBlock = result.pages[p]!.blocks[0]!;
      if (firstBlock.kind === "bullet" && firstBlock.itemId === "x") {
        const sameItem = result.pages[p]!.blocks.filter((b) => b.itemId === "x").length;
        expect(sameItem).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("places an over-tall block rather than dropping it", () => {
    const giant = block({ id: "giant", heightPt: metrics.contentHeightPt * 2 });
    const result = paginate([giant], [], metrics, 1);
    expect(result.pages[0]!.blocks[0]!.id).toBe("giant");
  });

  it("reports sidebar overflow", () => {
    const sidebar = Array.from({ length: 60 }, () => block({ heightPt: 30 }));
    const result = paginate([block({})], sidebar, metrics, 1);
    expect(result.sidebarOverflowPt).toBeGreaterThan(0);
    expect(result.fitsPageLimit).toBe(false);
  });
});
