import type { ContactInfo, SummaryDefaults } from "@/lib/schemas/profile";
import type { ProfileSectionKey, SectionItemRow } from "@/lib/sections/registry";
import type {
  Density,
  Overrides,
  PageSize,
  ResumeTheme,
  SectionConfig,
  SectionKey,
  Selections,
  TemplateId,
} from "@/lib/schemas/resume";

/** Full master profile as fetched from the API — the engine's main input. */
export interface FullProfile {
  id: string;
  version: number;
  contact: ContactInfo;
  summary: SummaryDefaults;
  sections: { [K in ProfileSectionKey]: SectionItemRow[] };
}

/** Resume configuration as stored on the Resume row. */
export interface ResumeConfig {
  id: string;
  name: string;
  targetRole: string;
  region: string;
  templateId: TemplateId;
  pageSize: PageSize;
  density: Density;
  pageLimit: number;
  sections: SectionConfig[];
  selections: Selections;
  overrides: Overrides;
  theme: ResumeTheme;
  version: number;
  status: "active" | "archived";
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// Composed output — a normalized, template-agnostic document model.
// ---------------------------------------------------------------------------

export interface ComposedLink {
  label: string;
  url: string;
}

export interface ComposedBullet {
  id: string;
  text: string;
  overridden: boolean;
}

/**
 * Uniform item shape every template can render:
 * primary (title line), secondary (org line), meta (dates · location),
 * summary paragraph, bullets, tag list and links.
 */
export interface ComposedItem {
  id: string;
  primary: string;
  secondary: string;
  meta: string;
  summary: string;
  bullets: ComposedBullet[];
  tags: string[];
  links: ComposedLink[];
  /** Inline rows (e.g. skills categories) render as "label: values". */
  inline?: { label: string; values: string[] };
  overriddenFields: string[];
}

export interface ComposedSection {
  key: SectionKey;
  /** Stable identity for custom sections (sectionKey:itemRowId). */
  id: string;
  title: string;
  items: ComposedItem[];
  /** True when the section belongs in a sidebar for two-column templates. */
  sidebar: boolean;
}

export interface ComposedHeader {
  name: string;
  headline: string;
  contactLine: string[];
  links: ComposedLink[];
  extraLine: string[];
}

export interface ComposedResume {
  header: ComposedHeader;
  summaryText: string;
  sections: ComposedSection[];
  /** Items excluded because they are hidden on the master profile. */
  excludedHiddenIds: string[];
}

// ---------------------------------------------------------------------------
// Layout blocks — flattened, measurable units used for pagination.
// ---------------------------------------------------------------------------

export type BlockKind = "docHeader" | "sectionHeading" | "itemHead" | "bullet" | "inlineRow" | "summary";

export interface LayoutBlock {
  /** Unique per block: e.g. "head", "sec:experience", "item:<id>", "bullet:<id>". */
  id: string;
  kind: BlockKind;
  sectionKey: SectionKey | "header";
  /** Owning item id for item-derived blocks. */
  itemId: string | null;
  heightPt: number;
  /** Gap applied above this block when it is not first on a page. */
  gapAbovePt: number;
  /** Headings must not be separated from the block that follows them. */
  keepWithNext: boolean;
  /** itemHead blocks keep at least one bullet with them. */
  minFollowers: number;
  sidebar: boolean;
}

export interface LayoutPage {
  blocks: LayoutBlock[];
  usedPt: number;
}

export interface LayoutResult {
  pages: LayoutPage[];
  sidebarBlocks: LayoutBlock[];
  sidebarOverflowPt: number;
  /** Blocks that did not fit within the requested page limit. */
  overflowBlocks: LayoutBlock[];
  totalPages: number;
  fitsPageLimit: boolean;
  contentHeightPt: number;
}

export interface OverflowSuggestion {
  id: string;
  kind: "auto-applied" | "suggestion" | "warning";
  title: string;
  detail: string;
  /** Item/section the suggestion points at, when applicable. */
  targetId?: string;
}

export interface FitResult {
  layout: LayoutResult;
  /** Density actually used after safe automatic tightening. */
  effectiveDensity: Density;
  appliedAdjustments: OverflowSuggestion[];
  suggestions: OverflowSuggestion[];
}

/** Text measurement function: returns width in pt of `text` at `fontPt`. */
export type TextMeasurer = (text: string, fontPt: number, bold?: boolean) => number;
