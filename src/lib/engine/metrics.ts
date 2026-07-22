import type { Density, PageSize, ResumeTheme } from "@/lib/schemas/resume";

/** All engine measurements are in CSS points (pt). 1pt = 1/72 inch. */
export interface PageMetrics {
  widthPt: number;
  heightPt: number;
}

export const PAGE_SIZES: Record<PageSize, PageMetrics> = {
  A4: { widthPt: 595.28, heightPt: 841.89 },
  LETTER: { widthPt: 612, heightPt: 792 },
};

export interface DensityMetrics {
  /** Base body font size. Never rendered below MIN_BODY_PT. */
  bodyPt: number;
  namePt: number;
  headingPt: number;
  itemTitlePt: number;
  metaPt: number;
  /** Vertical gap after a section. */
  sectionGapPt: number;
  /** Vertical gap between items in a section. */
  itemGapPt: number;
  /** Vertical gap between bullets. */
  bulletGapPt: number;
  headingGapPt: number;
}

export const MIN_BODY_PT = 9.5;

export const DENSITIES: Record<Density, DensityMetrics> = {
  comfortable: {
    bodyPt: 10.5,
    namePt: 22,
    headingPt: 12,
    itemTitlePt: 11,
    metaPt: 9.5,
    sectionGapPt: 14,
    itemGapPt: 9,
    bulletGapPt: 3,
    headingGapPt: 6,
  },
  compact: {
    bodyPt: 10,
    namePt: 20,
    headingPt: 11.5,
    itemTitlePt: 10.5,
    metaPt: 9.5,
    sectionGapPt: 10,
    itemGapPt: 7,
    bulletGapPt: 2,
    headingGapPt: 5,
  },
  ultra: {
    bodyPt: 9.5,
    namePt: 18,
    headingPt: 11,
    itemTitlePt: 10,
    metaPt: 9.5,
    sectionGapPt: 8,
    itemGapPt: 5,
    bulletGapPt: 1.5,
    headingGapPt: 4,
  },
};

export const BASE_MARGIN_PT = 46;

export interface LayoutSettings {
  pageSize: PageSize;
  density: Density;
  pageLimit: number;
  theme: ResumeTheme;
  /** Two-column templates give the main column a fraction of the width. */
  mainColumnFraction: number;
}

export interface ResolvedMetrics {
  page: PageMetrics;
  density: DensityMetrics;
  marginPt: number;
  contentWidthPt: number;
  mainColumnWidthPt: number;
  contentHeightPt: number;
  bodyPt: number;
  lineHeight: number;
}

export function resolveMetrics(settings: LayoutSettings): ResolvedMetrics {
  const page = PAGE_SIZES[settings.pageSize];
  const density = DENSITIES[settings.density];
  const marginPt = clamp(BASE_MARGIN_PT * settings.theme.marginScale, 28, 72);
  const bodyPt = Math.max(MIN_BODY_PT, density.bodyPt * settings.theme.fontScale);
  const contentWidthPt = page.widthPt - marginPt * 2;
  return {
    page,
    density,
    marginPt,
    contentWidthPt,
    mainColumnWidthPt: contentWidthPt * settings.mainColumnFraction,
    contentHeightPt: page.heightPt - marginPt * 2,
    bodyPt,
    lineHeight: settings.theme.lineSpacing,
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Density one notch tighter, or null when already at the tightest safe level. */
export function tighterDensity(d: Density): Density | null {
  if (d === "comfortable") return "compact";
  if (d === "compact") return "ultra";
  return null;
}
