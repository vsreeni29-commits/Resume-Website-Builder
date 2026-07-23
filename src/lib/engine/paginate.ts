import type { ResolvedMetrics } from "./metrics";
import type { LayoutBlock, LayoutPage, LayoutResult } from "./types";

/**
 * Assigns blocks to pages, honouring the non-negotiable break rules:
 * - a section heading is never separated from its first following block;
 * - an item head keeps at least one bullet with it (no orphaned heading);
 * - a bullet is never left alone at the top of a page when its item started
 *   on the previous page and had room to bring a companion (no widowed bullet).
 *
 * Content is NEVER dropped: blocks that do not fit within `pageLimit` pages
 * still flow onto additional pages and are reported as overflow.
 */
export function paginate(
  mainBlocks: LayoutBlock[],
  sidebarBlocks: LayoutBlock[],
  metrics: ResolvedMetrics,
  pageLimit: number,
): LayoutResult {
  // Safety factor absorbs minor divergence between estimated and real text wrap.
  const capacity = metrics.contentHeightPt * 0.985;
  const pages: LayoutPage[] = [];
  let current: LayoutPage = { blocks: [], usedPt: 0 };

  const startNewPage = () => {
    pages.push(current);
    current = { blocks: [], usedPt: 0 };
  };

  const place = (block: LayoutBlock) => {
    const gap = current.blocks.length === 0 ? 0 : block.gapAbovePt;
    current.blocks.push(block);
    current.usedPt += gap + block.heightPt;
  };

  const heightWithGap = (block: LayoutBlock, first: boolean) =>
    (first ? 0 : block.gapAbovePt) + block.heightPt;

  let i = 0;
  while (i < mainBlocks.length) {
    const block = mainBlocks[i]!;
    const first = current.blocks.length === 0;
    const needed = heightWithGap(block, first);

    if (current.usedPt + needed <= capacity) {
      // Keep-with-next: if this block requires followers, check that the
      // minimum group also fits; otherwise push the whole group to next page.
      const group = groupSize(mainBlocks, i);
      if (group > 1 && !first) {
        let groupHeight = needed;
        for (let g = 1; g < group; g++) {
          groupHeight += heightWithGap(mainBlocks[i + g]!, false);
        }
        if (current.usedPt + groupHeight > capacity && needed < capacity) {
          startNewPage();
        }
      }
      place(mainBlocks[i]!);
      i += 1;
      continue;
    }

    if (first) {
      // Block taller than a whole page: place it anyway (never drop content).
      place(block);
      i += 1;
      startNewPage();
      continue;
    }

    // Widow avoidance: never break so that a single trailing bullet of an
    // item lands alone on the next page — move the previous bullet with it.
    if (
      block.kind === "bullet" &&
      i + 1 < mainBlocks.length &&
      mainBlocks[i + 1]!.itemId !== block.itemId
    ) {
      const prev = current.blocks[current.blocks.length - 1];
      if (prev && prev.kind === "bullet" && prev.itemId === block.itemId && current.blocks.length > 1) {
        current.blocks.pop();
        current.usedPt -= prev.gapAbovePt + prev.heightPt;
        startNewPage();
        place(prev);
        continue; // retry current block on the new page
      }
    }

    startNewPage();
  }
  if (current.blocks.length > 0) pages.push(current);
  if (pages.length === 0) pages.push({ blocks: [], usedPt: 0 });

  const overflowBlocks = pages.slice(pageLimit).flatMap((p) => p.blocks);

  // Sidebar (two-column templates): rendered on page one; report overflow.
  let sidebarUsed = 0;
  sidebarBlocks.forEach((b, idx) => {
    sidebarUsed += heightWithGap(b, idx === 0);
  });
  const sidebarOverflowPt = Math.max(0, sidebarUsed - capacity);

  return {
    pages,
    sidebarBlocks,
    sidebarOverflowPt,
    overflowBlocks,
    totalPages: pages.length,
    fitsPageLimit: pages.length <= pageLimit && sidebarOverflowPt === 0,
    contentHeightPt: metrics.contentHeightPt,
  };
}

/** Size of the keep-together group starting at index i (1 = no constraint). */
function groupSize(blocks: LayoutBlock[], i: number): number {
  const block = blocks[i]!;
  if (!block.keepWithNext) return 1;
  let size = 1 + Math.max(1, block.minFollowers);
  size = Math.min(size, blocks.length - i);
  // A heading followed by an item head extends the group through the item's
  // minimum followers so the heading is never stranded with an orphan item.
  if (block.kind === "sectionHeading" && i + 1 < blocks.length) {
    const next = blocks[i + 1]!;
    if (next.keepWithNext) size = Math.min(blocks.length - i, 1 + 1 + Math.max(1, next.minFollowers));
  }
  return size;
}
