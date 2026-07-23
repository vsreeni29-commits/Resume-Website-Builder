import type { ResolvedMetrics } from "./metrics";
import type { ComposedResume, LayoutBlock, TextMeasurer } from "./types";

/**
 * Fallback character-class width table (fractions of font size) approximating
 * common resume fonts. The browser preview and print route replace this with
 * real canvas measurement for exact parity; tests use this deterministic table.
 */
const NARROW = new Set("iljtf.,;:'|!()[] ".split(""));
const WIDE = new Set("mwMW@%&".split(""));
const UPPER = /[A-Z0-9]/;

export const approximateMeasurer: TextMeasurer = (text, fontPt, bold = false) => {
  let units = 0;
  for (const ch of text) {
    if (NARROW.has(ch)) units += 0.32;
    else if (WIDE.has(ch)) units += 0.82;
    else if (UPPER.test(ch)) units += 0.62;
    else units += 0.5;
  }
  return units * fontPt * (bold ? 1.06 : 1);
};

/** Number of wrapped lines for `text` at the given width, greedy word wrap. */
export function countLines(
  text: string,
  widthPt: number,
  fontPt: number,
  measure: TextMeasurer,
  bold = false,
): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  if (widthPt <= 0) return 1;
  const words = trimmed.split(/\s+/);
  let lines = 1;
  let lineWidth = 0;
  const spaceWidth = measure(" ", fontPt, bold);
  for (const word of words) {
    const w = measure(word, fontPt, bold);
    if (lineWidth > 0 && lineWidth + spaceWidth + w > widthPt) {
      lines += 1;
      lineWidth = Math.min(w, widthPt);
    } else {
      lineWidth += (lineWidth > 0 ? spaceWidth : 0) + w;
    }
  }
  return lines;
}

export function textHeightPt(
  text: string,
  widthPt: number,
  fontPt: number,
  lineHeight: number,
  measure: TextMeasurer,
  bold = false,
): number {
  return countLines(text, widthPt, fontPt, measure, bold) * fontPt * lineHeight;
}

/**
 * Flattens a composed resume into measurable layout blocks. Deterministic for
 * a given measurer; the preview injects a canvas-based measurer so estimated
 * heights track real rendering.
 */
export function flattenToBlocks(
  composed: ComposedResume,
  metrics: ResolvedMetrics,
  measure: TextMeasurer,
  options: { twoColumn: boolean },
): { main: LayoutBlock[]; sidebar: LayoutBlock[] } {
  const { density, lineHeight, bodyPt } = metrics;
  const main: LayoutBlock[] = [];
  const sidebar: LayoutBlock[] = [];

  const widthFor = (isSidebar: boolean) =>
    options.twoColumn
      ? isSidebar
        ? metrics.contentWidthPt - metrics.mainColumnWidthPt - 18
        : metrics.mainColumnWidthPt
      : metrics.contentWidthPt;

  // Document header (name + headline + contact + links).
  const headerWidth = metrics.contentWidthPt;
  let headerH = density.namePt * 1.15;
  if (composed.header.headline) headerH += textHeightPt(composed.header.headline, headerWidth, bodyPt + 1, lineHeight, measure);
  const contactText = [...composed.header.contactLine, ...composed.header.links.map((l) => l.url)].join("   ");
  headerH += textHeightPt(contactText || " ", headerWidth, density.metaPt, lineHeight, measure);
  if (composed.header.extraLine.length) {
    headerH += textHeightPt(composed.header.extraLine.join("   "), headerWidth, density.metaPt, lineHeight, measure);
  }
  headerH += 8;
  main.push({
    id: "head",
    kind: "docHeader",
    sectionKey: "header",
    itemId: null,
    heightPt: headerH,
    gapAbovePt: 0,
    keepWithNext: true,
    minFollowers: 0,
    sidebar: false,
  });

  if (composed.summaryText.trim()) {
    main.push({
      id: "sec:summary",
      kind: "sectionHeading",
      sectionKey: "summary",
      itemId: null,
      heightPt: density.headingPt * 1.3 + density.headingGapPt,
      gapAbovePt: density.sectionGapPt,
      keepWithNext: true,
      minFollowers: 1,
      sidebar: false,
    });
    main.push({
      id: "summary:text",
      kind: "summary",
      sectionKey: "summary",
      itemId: "summary",
      heightPt: textHeightPt(composed.summaryText, widthFor(false), bodyPt, lineHeight, measure),
      gapAbovePt: 0,
      keepWithNext: false,
      minFollowers: 0,
      sidebar: false,
    });
  }

  for (const section of composed.sections) {
    const isSidebar = options.twoColumn && section.sidebar;
    const target = isSidebar ? sidebar : main;
    const width = widthFor(isSidebar);

    target.push({
      id: `sec:${section.id}`,
      kind: "sectionHeading",
      sectionKey: section.key,
      itemId: null,
      heightPt: density.headingPt * 1.3 + density.headingGapPt,
      gapAbovePt: density.sectionGapPt,
      keepWithNext: true,
      minFollowers: 1,
      sidebar: isSidebar,
    });

    for (const item of section.items) {
      if (item.inline) {
        const text = `${item.inline.label}: ${item.inline.values.join(", ")}`;
        target.push({
          id: `inline:${section.key}:${item.id}`,
          kind: "inlineRow",
          sectionKey: section.key,
          itemId: item.id,
          heightPt: textHeightPt(text, width, bodyPt, lineHeight, measure) + density.bulletGapPt,
          gapAbovePt: density.bulletGapPt,
          keepWithNext: false,
          minFollowers: 0,
          sidebar: isSidebar,
        });
        continue;
      }

      let headH = 0;
      if (item.primary) headH += textHeightPt(item.primary, width * 0.72, density.itemTitlePt, lineHeight, measure, true);
      if (item.secondary) headH += textHeightPt(item.secondary, width * 0.72, bodyPt, lineHeight, measure);
      if (item.meta) headH += density.metaPt * lineHeight;
      if (item.summary) headH += textHeightPt(item.summary, width, bodyPt, lineHeight, measure);
      if (item.tags.length) {
        headH += textHeightPt(item.tags.join("  ·  "), width, density.metaPt, lineHeight, measure);
      }
      if (item.links.length) headH += density.metaPt * lineHeight;

      target.push({
        id: `item:${item.id}`,
        kind: "itemHead",
        sectionKey: section.key,
        itemId: item.id,
        heightPt: Math.max(headH, density.itemTitlePt * lineHeight),
        gapAbovePt: density.itemGapPt,
        keepWithNext: item.bullets.length > 0,
        minFollowers: Math.min(item.bullets.length, 2),
        sidebar: isSidebar,
      });

      for (const bullet of item.bullets) {
        target.push({
          id: `bullet:${bullet.id}`,
          kind: "bullet",
          sectionKey: section.key,
          itemId: item.id,
          heightPt: textHeightPt(bullet.text, width - 14, bodyPt, lineHeight, measure),
          gapAbovePt: density.bulletGapPt,
          keepWithNext: false,
          minFollowers: 0,
          sidebar: isSidebar,
        });
      }
    }
  }

  return { main, sidebar };
}
