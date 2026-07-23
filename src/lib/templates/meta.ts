import type { TemplateId } from "@/lib/schemas/resume";

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  description: string;
  twoColumn: boolean;
  /** Fraction of content width given to the main column. */
  mainColumnFraction: number;
  atsNote: string;
}

export const TEMPLATES: Record<TemplateId, TemplateMeta> = {
  "ats-classic": {
    id: "ats-classic",
    name: "ATS Classic",
    description: "Single column, strong typographic hierarchy, maximum ATS compatibility.",
    twoColumn: false,
    mainColumnFraction: 1,
    atsNote: "Safest choice for automated screeners.",
  },
  "modern-compact": {
    id: "modern-compact",
    name: "Modern Compact",
    description: "Controlled two-column layout: contact and secondary skills in a narrow column, experience in the primary column.",
    twoColumn: true,
    mainColumnFraction: 0.68,
    atsNote: "Keeps linear text-extraction order, but strict ATS systems parse single columns best.",
  },
  technical: {
    id: "technical",
    name: "Technical Specialist",
    description: "Highlights technical skills, architecture, projects and measurable impact.",
    twoColumn: false,
    mainColumnFraction: 1,
    atsNote: "Single column — ATS friendly.",
  },
  executive: {
    id: "executive",
    name: "Executive",
    description: "Emphasises leadership, business outcomes and strategic achievements.",
    twoColumn: false,
    mainColumnFraction: 1,
    atsNote: "Single column — ATS friendly.",
  },
};

export const TEMPLATE_LIST = Object.values(TEMPLATES);
