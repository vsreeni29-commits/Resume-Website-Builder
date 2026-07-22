"use client";

import type { ResumeConfig } from "@/lib/engine/types";
import type { ResumeDocumentData } from "@/components/resume/ResumeDocument";
import { Badge, Button, EmptyState, cx } from "@/components/ui";

/**
 * Overflow panel: explains exactly why the document doesn't fit the selected
 * page count and offers reversible actions. Content is never hidden
 * automatically — every change here is explicit and undoable.
 */
export function OverflowPanel({
  layoutData,
  config,
  applyChange,
}: {
  layoutData: ResumeDocumentData | null;
  config: ResumeConfig;
  applyChange: (updater: (c: ResumeConfig) => ResumeConfig) => void;
}) {
  if (!layoutData) {
    return <EmptyState title="Preview is still rendering" description="Overflow details appear once the layout is computed." />;
  }
  const { fit } = layoutData;
  const { layout } = fit;

  const excludeItem = (itemId: string) => {
    // Find which section holds the item so the selection lands in the right map.
    for (const section of layoutData.composed.sections) {
      if (section.items.some((i) => i.id === itemId)) {
        applyChange((c) => ({
          ...c,
          selections: {
            ...c.selections,
            [section.key]: {
              ...(c.selections[section.key] ?? {}),
              [itemId]: { included: false, sortOrder: c.selections[section.key]?.[itemId]?.sortOrder ?? null },
            },
          },
        }));
        return;
      }
    }
  };

  const itemLabel = (itemId: string): string => {
    for (const section of layoutData.composed.sections) {
      const item = section.items.find((i) => i.id === itemId);
      if (item) return item.primary || item.inline?.label || "Item";
    }
    return "Item";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Badge tone={layout.fitsPageLimit ? "green" : "amber"}>
          {layout.totalPages} page{layout.totalPages !== 1 ? "s" : ""} / limit {config.pageLimit}
        </Badge>
        <Badge tone="neutral">Density: {fit.effectiveDensity}</Badge>
      </div>

      {layout.fitsPageLimit && fit.appliedAdjustments.length === 0 && (
        <EmptyState
          title="Everything fits"
          description={`The selected content fits within ${config.pageLimit} page${config.pageLimit > 1 ? "s" : ""} without any automatic adjustments.`}
        />
      )}

      {fit.appliedAdjustments.length > 0 && (
        <section aria-label="Automatic adjustments">
          <h3 className="text-sm font-semibold text-ink-900">Automatic adjustments (reversible)</h3>
          <ul className="mt-2 space-y-2">
            {fit.appliedAdjustments.map((a) => (
              <li key={a.id} className="rounded-lg border border-ink-100 bg-ink-50/60 p-3">
                <p className="text-sm font-medium text-ink-800">{a.title}</p>
                <p className="mt-0.5 text-xs text-ink-600">{a.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {fit.suggestions.length > 0 && (
        <section aria-label="Suggestions">
          <h3 className="text-sm font-semibold text-ink-900">What's preventing a clean fit</h3>
          <ul className="mt-2 space-y-2">
            {fit.suggestions.map((s) => (
              <li
                key={s.id}
                className={cx(
                  "rounded-lg border p-3",
                  s.kind === "warning" ? "border-amber-200 bg-amber-50" : "border-ink-100",
                )}
              >
                <p className="text-sm font-medium text-ink-800">
                  {s.title}
                  {s.targetId && <span className="text-ink-500"> — {itemLabel(s.targetId)}</span>}
                </p>
                <p className="mt-0.5 text-xs text-ink-600">{s.detail}</p>
                {s.id.startsWith("exclude:") && s.targetId && (
                  <Button size="sm" variant="secondary" className="mt-2" onClick={() => excludeItem(s.targetId!)}>
                    Exclude from this resume
                  </Button>
                )}
                {s.id === "page-limit" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-2"
                    onClick={() => applyChange((c) => ({ ...c, pageLimit: layout.totalPages }))}
                  >
                    Accept {layout.totalPages}-page layout
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
