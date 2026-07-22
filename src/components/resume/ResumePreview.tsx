"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { Badge, Button, cx } from "@/components/ui";
import { createCanvasMeasurer } from "./measure-client";
import { ResumeDocument, useResumeLayout, type ResumeDocumentData } from "./ResumeDocument";

const PX_PER_PT = 4 / 3;

/**
 * Live preview: deterministic pagination with real page boundaries, zoom,
 * fit-to-width/actual-size modes, page count and overflow indication.
 * Layout math runs in useMemo off the already-debounced editor state, so
 * typing never blocks on repagination.
 */
export function ResumePreview({
  profile,
  resume,
  onSelectItem,
  highlightItemId,
  onLayout,
}: {
  profile: FullProfile;
  resume: ResumeConfig;
  onSelectItem?: (itemId: string, sectionKey: string) => void;
  highlightItemId?: string | null;
  onLayout?: (data: ResumeDocumentData) => void;
}) {
  const measurer = useMemo(
    () => createCanvasMeasurer(resume.theme.fontFamily),
    [resume.theme.fontFamily],
  );
  const data = useResumeLayout(profile, resume, measurer);

  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"fit" | "actual" | "zoom">("fit");
  const [zoom, setZoom] = useState(1);
  const [fitScale, setFitScale] = useState(0.7);

  const pageWidthPx = data.metrics.page.widthPt * PX_PER_PT;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const compute = () => setFitScale(Math.min(1.4, (el.clientWidth - 32) / pageWidthPx));
    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageWidthPx]);

  useEffect(() => {
    onLayout?.(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const scale = mode === "fit" ? fitScale : mode === "actual" ? 1 : zoom;
  const { fit } = data;

  return (
    <div className="flex h-full flex-col">
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-ink-100 bg-white px-3 py-2">
        <div className="flex items-center gap-1" role="group" aria-label="Zoom controls">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Zoom out"
            onClick={() => {
              setMode("zoom");
              setZoom((z) => Math.max(0.4, Math.round((z - 0.1) * 10) / 10));
            }}
          >
            −
          </Button>
          <span className="w-12 text-center text-xs tabular-nums text-ink-600">
            {Math.round(scale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Zoom in"
            onClick={() => {
              setMode("zoom");
              setZoom((z) => Math.min(2, Math.round((z + 0.1) * 10) / 10));
            }}
          >
            +
          </Button>
        </div>
        <Button variant={mode === "fit" ? "secondary" : "ghost"} size="sm" onClick={() => setMode("fit")}>
          Fit width
        </Button>
        <Button variant={mode === "actual" ? "secondary" : "ghost"} size="sm" onClick={() => setMode("actual")}>
          Actual size
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <Badge tone="neutral">{resume.pageSize === "A4" ? "A4" : "US Letter"}</Badge>
          <Badge tone={fit.layout.fitsPageLimit ? "green" : "amber"}>
            {fit.layout.totalPages} page{fit.layout.totalPages !== 1 ? "s" : ""}
            {!fit.layout.fitsPageLimit && ` · limit ${resume.pageLimit}`}
          </Badge>
        </div>
      </div>

      <div ref={containerRef} className="flex-1 overflow-auto bg-ink-100/70 p-4">
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: "top center",
            width: `${pageWidthPx}px`,
            margin: "0 auto",
          }}
        >
          <PreviewPages
            data={data}
            resume={resume}
            onSelectItem={onSelectItem}
            highlightItemId={highlightItemId}
            pageLimit={resume.pageLimit}
          />
        </div>
      </div>
    </div>
  );
}

function PreviewPages({
  data,
  resume,
  onSelectItem,
  highlightItemId,
  pageLimit,
}: {
  data: ResumeDocumentData;
  resume: ResumeConfig;
  onSelectItem?: (itemId: string, sectionKey: string) => void;
  highlightItemId?: string | null;
  pageLimit: number;
}) {
  return (
    <div className="relative">
      <style>{`.preview-highlight { outline: 2px solid #59a3ff; outline-offset: 2px; border-radius: 2px; }`}</style>
      <ResumeDocument
        data={data}
        resume={resume}
        onSelectItem={onSelectItem}
        highlightItemId={highlightItemId}
        pageClassName={cx("preview-page")}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center gap-6">
        {data.fit.layout.pages.map((_, i) => (
          <div
            key={i}
            style={{
              width: `${data.metrics.page.widthPt}pt`,
              height: `${data.metrics.page.heightPt}pt`,
              flex: "none",
            }}
            className="relative"
          >
            <span className="absolute -top-5 right-0 text-xs text-ink-400">
              Page {i + 1}
              {i + 1 > pageLimit && " · beyond limit"}
            </span>
            {/* Print-margin guides */}
            <div
              className="absolute border border-dashed border-ink-200/60"
              style={{ inset: `${data.metrics.marginPt}pt` }}
              aria-hidden="true"
            />
            {i + 1 > pageLimit && (
              <div className="absolute inset-0 bg-amber-500/5 ring-2 ring-inset ring-amber-400/60" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
