import type { Density } from "@/lib/schemas/resume";
import { countLines } from "./measure";
import { flattenToBlocks } from "./measure";
import { resolveMetrics, tighterDensity, type LayoutSettings } from "./metrics";
import { paginate } from "./paginate";
import type {
  ComposedResume,
  FitResult,
  LayoutResult,
  OverflowSuggestion,
  TextMeasurer,
} from "./types";

/**
 * Deterministic fitting pipeline implementing the overflow resolution order:
 * 1–3. safe automatic spacing/density tightening (reversible, reported);
 * 4.   suggest shortening long/repetitive content;
 * 5.   lower-priority content flows to the next page (pagination handles it);
 * 6.   suggest excluding low-relevance items;
 * 7.   report that the selected page count is unrealistic.
 *
 * Facts are never altered, content is never hidden and body text never drops
 * below the accessible minimum (enforced in resolveMetrics).
 */
export function fitResume(
  composed: ComposedResume,
  settings: LayoutSettings,
  measure: TextMeasurer,
  options: { twoColumn: boolean; autoTighten: boolean },
): FitResult {
  const applied: OverflowSuggestion[] = [];
  const suggestions: OverflowSuggestion[] = [];

  const layoutFor = (density: Density): LayoutResult => {
    const metrics = resolveMetrics({ ...settings, density });
    const { main, sidebar } = flattenToBlocks(composed, metrics, measure, options);
    return paginate(main, sidebar, metrics, settings.pageLimit);
  };

  let effectiveDensity = settings.density;
  let layout = layoutFor(effectiveDensity);

  // Steps 1–3: progressively tighter safe spacing, only while it helps.
  while (!layout.fitsPageLimit && options.autoTighten) {
    const next = tighterDensity(effectiveDensity);
    if (!next) break;
    const candidate = layoutFor(next);
    effectiveDensity = next;
    applied.push({
      id: `density:${next}`,
      kind: "auto-applied",
      title: next === "compact" ? "Applied compact spacing" : "Applied ultra-compact spacing",
      detail:
        "Section, item and bullet spacing were reduced within safe limits. Font size stays at or above 9.5pt. You can revert this in Design settings.",
    });
    layout = candidate;
    if (layout.fitsPageLimit) break;
  }

  if (!layout.fitsPageLimit) {
    const metrics = resolveMetrics({ ...settings, density: effectiveDensity });

    // Step 4: suggest shortening bullets that wrap to 3+ lines.
    const seen = new Set<string>();
    for (const page of layout.pages) {
      for (const block of page.blocks) {
        if (block.kind !== "bullet" || !block.itemId || seen.has(block.id)) continue;
        seen.add(block.id);
        const approxLines = Math.round(block.heightPt / (metrics.bodyPt * metrics.lineHeight));
        if (approxLines >= 3) {
          suggestions.push({
            id: `shorten:${block.id}`,
            kind: "suggestion",
            title: "Shorten a long bullet",
            detail: `A bullet in this item wraps to ${approxLines} lines. Tightening it to 1–2 lines will recover space without losing meaning.`,
            targetId: block.itemId,
          });
        }
      }
    }

    // Step 6: suggest excluding the lowest-priority overflowing items.
    const overflowItemIds = [
      ...new Set(layout.overflowBlocks.map((b) => b.itemId).filter((v): v is string => Boolean(v))),
    ];
    for (const itemId of overflowItemIds.slice(0, 5)) {
      suggestions.push({
        id: `exclude:${itemId}`,
        kind: "suggestion",
        title: "Consider excluding a lower-priority item",
        detail:
          "This item currently lands beyond your selected page count. Excluding it from this resume (it stays safely in your Master Profile) would help the document fit.",
        targetId: itemId,
      });
    }

    // Step 7: honest verdict when the target page count is unrealistic.
    if (layout.totalPages > settings.pageLimit) {
      suggestions.push({
        id: "page-limit",
        kind: "warning",
        title: `Content needs ${layout.totalPages} pages`,
        detail: `The selected content cannot fit in ${settings.pageLimit} page${settings.pageLimit > 1 ? "s" : ""} without hiding information or shrinking text below readable limits — neither of which CompactCV will do automatically. Increase the page limit or trim content using the suggestions above.`,
      });
    }
    if (layout.sidebarOverflowPt > 0) {
      suggestions.push({
        id: "sidebar-overflow",
        kind: "warning",
        title: "Sidebar content overflows",
        detail:
          "The narrow column of this two-column template holds more than one page of content. Move some sections to the main column, exclude items, or switch to a single-column template.",
      });
    }
  }

  return { layout, effectiveDensity, appliedAdjustments: applied, suggestions };
}

/** Bullets longer than this many rendered lines are flagged as too long. */
export function isBulletTooLong(text: string, widthPt: number, fontPt: number, measure: TextMeasurer): boolean {
  return countLines(text, widthPt, fontPt, measure) > 3;
}
