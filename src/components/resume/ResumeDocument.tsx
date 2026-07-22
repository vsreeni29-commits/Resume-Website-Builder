"use client";

import { useMemo } from "react";
import { composeResume } from "@/lib/engine/compose";
import { fitResume } from "@/lib/engine/fit";
import { resolveMetrics, type ResolvedMetrics } from "@/lib/engine/metrics";
import type {
  ComposedItem,
  ComposedResume,
  FitResult,
  FullProfile,
  LayoutBlock,
  ResumeConfig,
  TextMeasurer,
} from "@/lib/engine/types";
import { approximateMeasurer } from "@/lib/engine/measure";
import { TEMPLATES } from "@/lib/templates/meta";
import { cx } from "@/components/ui";

export interface ResumeDocumentData {
  composed: ComposedResume;
  fit: FitResult;
  metrics: ResolvedMetrics;
}

/** Runs the full deterministic pipeline: compose → fit → paginate. */
export function useResumeLayout(
  profile: FullProfile,
  resume: ResumeConfig,
  measurer: TextMeasurer = approximateMeasurer,
): ResumeDocumentData {
  return useMemo(() => {
    const template = TEMPLATES[resume.templateId];
    const composed = composeResume(profile, resume);
    const fit = fitResume(
      composed,
      {
        pageSize: resume.pageSize,
        density: resume.density,
        pageLimit: resume.pageLimit,
        theme: resume.theme,
        mainColumnFraction: template.mainColumnFraction,
      },
      measurer,
      { twoColumn: template.twoColumn, autoTighten: true },
    );
    const metrics = resolveMetrics({
      pageSize: resume.pageSize,
      density: fit.effectiveDensity,
      pageLimit: resume.pageLimit,
      theme: resume.theme,
      mainColumnFraction: template.mainColumnFraction,
    });
    return { composed, fit, metrics };
  }, [profile, resume, measurer]);
}

interface RenderContext {
  composed: ComposedResume;
  metrics: ResolvedMetrics;
  resume: ResumeConfig;
  itemsById: Map<string, ComposedItem>;
  sectionTitles: Map<string, string>;
  onSelectItem?: (itemId: string, sectionKey: string) => void;
  highlightItemId?: string | null;
}

/**
 * Renders the paginated resume document. Both the live preview and the PDF
 * print route use this component with identical page dimensions, so the
 * exported PDF matches the preview.
 */
export function ResumeDocument({
  data,
  resume,
  pageClassName,
  onSelectItem,
  highlightItemId,
}: {
  data: ResumeDocumentData;
  resume: ResumeConfig;
  pageClassName?: string;
  onSelectItem?: (itemId: string, sectionKey: string) => void;
  highlightItemId?: string | null;
}) {
  const { composed, fit, metrics } = data;
  const template = TEMPLATES[resume.templateId];

  const itemsById = useMemo(() => {
    const map = new Map<string, ComposedItem>();
    for (const section of composed.sections) {
      for (const item of section.items) map.set(item.id, item);
    }
    return map;
  }, [composed]);

  const sectionTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const section of composed.sections) map.set(`sec:${section.id}`, section.title);
    if (composed.summaryText.trim()) map.set("sec:summary", titleFor(resume, "summary"));
    return map;
  }, [composed, resume]);

  const ctx: RenderContext = {
    composed,
    metrics,
    resume,
    itemsById,
    sectionTitles,
    onSelectItem,
    highlightItemId,
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {fit.layout.pages.map((page, pageIndex) => (
        <div
          key={pageIndex}
          className={cx("resume-page shadow-page", pageClassName)}
          data-template={resume.templateId}
          data-font={resume.theme.fontFamily}
          data-page={pageIndex + 1}
          style={{
            width: `${metrics.page.widthPt}pt`,
            height: `${metrics.page.heightPt}pt`,
            padding: `${metrics.marginPt}pt`,
            fontSize: `${metrics.bodyPt}pt`,
            lineHeight: metrics.lineHeight,
            ["--resume-accent" as string]: resume.theme.accent,
          }}
        >
          {template.twoColumn && pageIndex === 0 ? (
            <div className="flex flex-col" style={{ height: "100%" }}>
              {page.blocks
                .filter((b) => b.kind === "docHeader")
                .map((block) => (
                  <Block key={block.id} block={block} ctx={ctx} />
                ))}
              <div className="flex" style={{ gap: "18pt", flex: 1, minHeight: 0 }}>
                <div style={{ width: `${metrics.mainColumnWidthPt}pt`, flex: "none" }}>
                  {page.blocks
                    .filter((b) => b.kind !== "docHeader")
                    .map((block) => (
                      <Block key={block.id} block={block} ctx={ctx} />
                    ))}
                </div>
                <div
                  style={{
                    flex: 1,
                    borderLeft: "1px solid #e2e5ea",
                    paddingLeft: "14pt",
                    minWidth: 0,
                  }}
                >
                  {fit.layout.sidebarBlocks.map((block) => (
                    <Block key={block.id} block={block} ctx={ctx} />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            page.blocks.map((block) => <Block key={block.id} block={block} ctx={ctx} />)
          )}
        </div>
      ))}
    </div>
  );
}

function titleFor(resume: ResumeConfig, key: string): string {
  const cfg = resume.sections.find((s) => s.key === key);
  return cfg?.customTitle || (key === "summary" ? "Summary" : key);
}

function Block({ block, ctx }: { block: LayoutBlock; ctx: RenderContext }) {
  const { metrics, composed } = ctx;
  const d = metrics.density;
  const marginTop = `${block.gapAbovePt}pt`;

  if (block.kind === "docHeader") {
    return <DocHeader ctx={ctx} />;
  }

  if (block.kind === "sectionHeading") {
    const title = ctx.sectionTitles.get(block.id) ?? "";
    return (
      <h2
        className="resume-section-heading"
        style={{ fontSize: `${d.headingPt}pt`, marginTop, paddingBottom: "2pt", marginBottom: `${d.headingGapPt}pt` }}
      >
        {title}
      </h2>
    );
  }

  if (block.kind === "summary") {
    return (
      <p style={{ marginTop }} data-item-id="summary">
        {composed.summaryText}
      </p>
    );
  }

  const item = block.itemId ? ctx.itemsById.get(block.itemId) : undefined;
  if (!item) return null;
  const interactive = Boolean(ctx.onSelectItem);
  const highlight = ctx.highlightItemId === item.id;

  if (block.kind === "inlineRow") {
    return (
      <ItemShell block={block} ctx={ctx} style={{ marginTop }}>
        <p className={cx(highlight && "preview-highlight")}>
          <strong>{item.inline!.label}: </strong>
          <span className="resume-tags">{item.inline!.values.join(", ")}</span>
        </p>
      </ItemShell>
    );
  }

  if (block.kind === "itemHead") {
    return (
      <ItemShell block={block} ctx={ctx} style={{ marginTop }}>
        <div className={cx(highlight && "preview-highlight", interactive && "cursor-pointer")}>
          <div className="flex items-baseline justify-between" style={{ gap: "12pt" }}>
            <span style={{ fontSize: `${d.itemTitlePt}pt`, fontWeight: 700 }}>{item.primary}</span>
            {item.meta && (
              <span
                style={{ fontSize: `${d.metaPt}pt`, color: "#565f6e", whiteSpace: "nowrap", flex: "none" }}
              >
                {item.meta}
              </span>
            )}
          </div>
          {item.secondary && <div style={{ fontWeight: 500, color: "#333a45" }}>{item.secondary}</div>}
          {item.summary && <div>{item.summary}</div>}
          {item.tags.length > 0 && (
            <div className="resume-tags" style={{ fontSize: `${d.metaPt}pt`, color: "#565f6e" }}>
              {item.tags.join("  ·  ")}
            </div>
          )}
          {item.links.length > 0 && (
            <div style={{ fontSize: `${d.metaPt}pt` }}>
              {item.links.map((link, i) => (
                <span key={link.url}>
                  {i > 0 && "  ·  "}
                  <a href={link.url} style={{ color: "var(--resume-accent)", textDecoration: "none" }}>
                    {displayUrl(link.url)}
                  </a>
                </span>
              ))}
            </div>
          )}
        </div>
      </ItemShell>
    );
  }

  // bullet
  const bullet = item.bullets.find((b) => `bullet:${b.id}` === block.id);
  if (!bullet) return null;
  const marker = ctx.resume.theme.bulletStyle === "dash" ? "–" : "•";
  return (
    <ItemShell block={block} ctx={ctx} style={{ marginTop }}>
      <div className={cx("resume-bullet", highlight && "preview-highlight")}>
        <span className="bullet-marker" aria-hidden="true">
          {marker}
        </span>
        <span style={{ minWidth: 0 }}>{bullet.text}</span>
      </div>
    </ItemShell>
  );
}

function ItemShell({
  block,
  ctx,
  style,
  children,
}: {
  block: LayoutBlock;
  ctx: RenderContext;
  style: React.CSSProperties;
  children: React.ReactNode;
}) {
  if (!ctx.onSelectItem) {
    return (
      <div style={style} data-item-id={block.itemId ?? undefined}>
        {children}
      </div>
    );
  }
  return (
    <div
      style={style}
      data-item-id={block.itemId ?? undefined}
      onClick={() => block.itemId && ctx.onSelectItem?.(block.itemId, block.sectionKey)}
      role="button"
      tabIndex={-1}
    >
      {children}
    </div>
  );
}

function DocHeader({ ctx }: { ctx: RenderContext }) {
  const { composed, metrics, resume } = ctx;
  const d = metrics.density;
  const center = resume.theme.headerArrangement === "center";
  return (
    <header style={{ textAlign: center ? "center" : "left", marginBottom: "8pt" }}>
      <div className="resume-name" style={{ fontSize: `${d.namePt}pt` }}>
        {composed.header.name}
      </div>
      {composed.header.headline && (
        <div style={{ fontSize: `${metrics.bodyPt + 1}pt`, fontWeight: 500, color: "var(--resume-accent)" }}>
          {composed.header.headline}
        </div>
      )}
      <div style={{ fontSize: `${d.metaPt}pt`, color: "#3c434e", marginTop: "2pt" }}>
        {composed.header.contactLine.map((part, i) => (
          <span key={i}>
            {i > 0 && "  ·  "}
            {part}
          </span>
        ))}
        {composed.header.links.map((link) => (
          <span key={link.url}>
            {"  ·  "}
            <a href={link.url} style={{ color: "var(--resume-accent)", textDecoration: "none" }}>
              {displayUrl(link.url)}
            </a>
          </span>
        ))}
      </div>
      {composed.header.extraLine.length > 0 && (
        <div style={{ fontSize: `${d.metaPt}pt`, color: "#565f6e" }}>
          {composed.header.extraLine.join("  ·  ")}
        </div>
      )}
    </header>
  );
}

function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    return (u.host + u.pathname).replace(/\/$/, "").replace(/^www\./, "");
  } catch {
    return url;
  }
}
