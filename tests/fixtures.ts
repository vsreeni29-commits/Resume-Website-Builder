import { contactSchema, summaryDefaultsSchema } from "@/lib/schemas/profile";
import {
  educationDataSchema,
  projectDataSchema,
  skillCategoryDataSchema,
  workExperienceDataSchema,
} from "@/lib/schemas/sections";
import { DEFAULT_SECTION_ORDER, themeSchema } from "@/lib/schemas/resume";
import { PROFILE_SECTION_KEYS } from "@/lib/sections/registry";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import type { SectionItemRow } from "@/lib/sections/registry";

let seq = 0;
export const uid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

export function row<T>(data: T, extra: Partial<SectionItemRow<T>> = {}): SectionItemRow<T> {
  return {
    id: extra.id ?? uid(),
    profileId: "profile-1",
    sortOrder: extra.sortOrder ?? 0,
    hidden: extra.hidden ?? false,
    version: 1,
    data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function makeExperience(overrides: Record<string, unknown> = {}) {
  return workExperienceDataSchema.parse({
    employer: "Acme Corp",
    title: "Senior Engineer",
    startDate: "2021-04",
    endDate: "",
    current: true,
    summary: "Owns the payments platform.",
    achievements: [
      {
        id: uid(),
        text: "Led migration to microservices, cutting deploy time from 45 to 6 minutes",
        metric: "45 → 6 min",
        technologies: ["Kubernetes"],
        tags: [],
        importance: "high",
        hidden: false,
      },
      {
        id: uid(),
        text: "Reduced cloud spend 31% by rightsizing workloads",
        metric: "31%",
        technologies: ["AWS"],
        tags: [],
        importance: "normal",
        hidden: false,
      },
    ],
    technologies: ["TypeScript", "Node.js"],
    ...overrides,
  });
}

export function makeProfile(partial: Partial<FullProfile> = {}): FullProfile {
  const sections = Object.fromEntries(
    PROFILE_SECTION_KEYS.map((k) => [k, []]),
  ) as unknown as FullProfile["sections"];
  return {
    id: "profile-1",
    version: 1,
    contact: contactSchema.parse({
      fullName: "Priya Raman",
      headline: "Senior Full-Stack Engineer",
      email: "priya@example.com",
      phone: "+91 98765 43210",
      city: "Bengaluru",
      country: "India",
      linkedin: "https://linkedin.com/in/priya",
    }),
    summary: summaryDefaultsSchema.parse({
      summary: "Full-stack engineer with 8 years of experience building high-traffic platforms.",
    }),
    sections: {
      ...sections,
      experience: [row(makeExperience(), { sortOrder: 0 })],
      education: [
        row(
          educationDataSchema.parse({
            institution: "Anna University",
            degree: "B.E.",
            field: "Computer Science",
            startYear: "2012",
            endYear: "2016",
          }),
        ),
      ],
      skills: [
        row(
          skillCategoryDataSchema.parse({
            name: "Languages",
            skills: [
              { id: uid(), name: "TypeScript" },
              { id: uid(), name: "Python" },
            ],
          }),
        ),
      ],
      projects: [
        row(
          projectDataSchema.parse({
            name: "LedgerLite",
            role: "Creator",
            kind: "personal",
            solution: "Offline-first ledger PWA.",
            contributions: ["Designed CRDT sync engine handling 10k offline transactions"],
            technologies: ["TypeScript"],
            outcome: "1.9k GitHub stars",
          }),
        ),
      ],
    },
    ...partial,
  };
}

export function makeResume(partial: Partial<ResumeConfig> = {}): ResumeConfig {
  return {
    id: "resume-1",
    name: "Test resume",
    targetRole: "Senior Software Engineer",
    region: "international",
    templateId: "ats-classic",
    pageSize: "A4",
    density: "comfortable",
    pageLimit: 1,
    sections: DEFAULT_SECTION_ORDER,
    selections: {},
    overrides: {},
    theme: themeSchema.parse({}),
    version: 1,
    status: "active",
    ...partial,
  };
}
