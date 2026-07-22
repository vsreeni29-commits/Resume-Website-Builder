import type {
  AwardData,
  CareerBreakData,
  CertificationData,
  CourseData,
  CustomSectionData,
  EducationData,
  LanguageData,
  MembershipData,
  PatentData,
  ProjectData,
  PublicationData,
  SkillCategoryData,
  SummaryVariantData,
  VolunteerData,
  WorkExperienceData,
} from "@/lib/schemas/sections";
import type { SectionKey, Selections } from "@/lib/schemas/resume";
import { DEFAULT_SECTION_ORDER } from "@/lib/schemas/resume";
import type { SectionItemRow } from "@/lib/sections/registry";
import { formatDateRange, formatMonthDate } from "./dates";
import type {
  ComposedItem,
  ComposedResume,
  ComposedSection,
  FullProfile,
  ResumeConfig,
} from "./types";

export const SECTION_TITLES: Record<SectionKey, string> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  awards: "Awards",
  publications: "Publications",
  patents: "Patents",
  volunteering: "Volunteer Experience",
  languages: "Languages",
  courses: "Courses & Training",
  memberships: "Memberships",
  careerBreaks: "Career Breaks",
  custom: "Additional",
};

/** Sections placed in the narrow column by two-column templates. */
export const SIDEBAR_SECTIONS: ReadonlySet<SectionKey> = new Set([
  "skills",
  "languages",
  "certifications",
  "memberships",
]);

const emptyItem = (id: string): ComposedItem => ({
  id,
  primary: "",
  secondary: "",
  meta: "",
  summary: "",
  bullets: [],
  tags: [],
  links: [],
  overriddenFields: [],
});

function joinMeta(parts: Array<string | undefined>): string {
  return parts.filter((p): p is string => Boolean(p && p.trim())).join("  ·  ");
}

/**
 * Composes the renderable document for one resume: applies section
 * order/visibility, item selections, per-resume ordering and wording
 * overrides, and formats dates per the theme. Pure and deterministic.
 */
export function composeResume(profile: FullProfile, resume: ResumeConfig): ComposedResume {
  const dateStyle = resume.theme.dateStyle;
  const overridesFor = (itemId: string) => resume.overrides[itemId] ?? {};

  const field = (itemId: string, name: string, master: string, tracked: string[]): string => {
    const value = overridesFor(itemId)[name];
    if (value !== undefined && value !== master) {
      tracked.push(name);
      return value;
    }
    return master;
  };

  const excludedHiddenIds: string[] = [];

  function selectRows<T>(sectionKey: SectionKey, rows: SectionItemRow[]): SectionItemRow<T>[] {
    const selection = resume.selections[sectionKey] ?? {};
    const visible = rows.filter((row) => {
      if (row.hidden) {
        excludedHiddenIds.push(row.id);
        return false;
      }
      return selection[row.id]?.included !== false;
    });
    return visible
      .slice()
      .sort((a, b) => {
        const sa = selection[a.id]?.sortOrder ?? null;
        const sb = selection[b.id]?.sortOrder ?? null;
        if (sa !== null && sb !== null) return sa - sb;
        if (sa !== null) return -1;
        if (sb !== null) return 1;
        return a.sortOrder - b.sortOrder;
      }) as SectionItemRow<T>[];
  }

  const builders: Record<SectionKey, () => ComposedItem[]> = {
    summary: () => [],
    experience: () =>
      selectRows<WorkExperienceData>("experience", profile.sections.experience).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = field(row.id, "title", d.title, item.overriddenFields);
        item.secondary = joinMeta([
          field(row.id, "employer", d.employer, item.overriddenFields),
          d.client ? `Client: ${d.client}` : "",
        ]);
        item.meta = joinMeta([
          formatDateRange(d.startDate, d.endDate, d.current, dateStyle),
          joinMeta([d.city, d.country].map((v) => v)) || undefined,
          d.workMode ? labelForWorkMode(d.workMode) : undefined,
        ]);
        item.summary = field(row.id, "summary", d.summary, item.overriddenFields);
        const achievementBullets = d.achievements
          .filter((a) => !a.hidden && bulletIncluded(resume.selections, "experience", a.id))
          .map((a) => ({
            id: a.id,
            text: field(row.id, `achievement:${a.id}`, a.metric ? `${a.text} (${a.metric})` : a.text, item.overriddenFields),
            overridden: false,
          }));
        const responsibilityBullets = d.responsibilities.map((text, i) => ({
          id: `${row.id}:resp:${i}`,
          text: field(row.id, `responsibility:${i}`, text, item.overriddenFields),
          overridden: false,
        }));
        item.bullets = [...achievementBullets, ...responsibilityBullets].map((b) => ({
          ...b,
          overridden: item.overriddenFields.some((f) => f.endsWith(b.id) || f === `responsibility:${b.id.split(":resp:")[1]}`),
        }));
        item.tags = d.technologies;
        return item;
      }),
    projects: () =>
      selectRows<ProjectData>("projects", profile.sections.projects).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = field(row.id, "name", d.displayName || d.name, item.overriddenFields);
        item.secondary = joinMeta([d.role, d.client]);
        item.meta = joinMeta([formatDateRange(d.startDate, d.endDate, d.status === "ongoing", dateStyle)]);
        item.summary = field(
          row.id,
          "solution",
          [d.problem, d.solution].filter(Boolean).join(" "),
          item.overriddenFields,
        );
        item.bullets = d.contributions.map((text, i) => ({
          id: `${row.id}:contrib:${i}`,
          text: field(row.id, `contribution:${i}`, text, item.overriddenFields),
          overridden: false,
        }));
        item.tags = d.technologies;
        item.links = [
          d.repoUrl && { label: "Repository", url: d.repoUrl },
          d.demoUrl && { label: "Live demo", url: d.demoUrl },
          d.caseStudyUrl && { label: "Case study", url: d.caseStudyUrl },
        ].filter((l): l is { label: string; url: string } => Boolean(l));
        if (d.outcome) {
          item.bullets.push({
            id: `${row.id}:outcome`,
            text: field(row.id, "outcome", d.outcome, item.overriddenFields),
            overridden: false,
          });
        }
        return item;
      }),
    education: () =>
      selectRows<EducationData>("education", profile.sections.education).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = joinMeta([d.degree, d.field ? `in ${d.field}` : ""]).replace("  ·  in ", " in ");
        item.secondary = d.institution;
        item.meta = joinMeta([
          formatDateRange(d.startYear, d.endYear, false, "YYYY"),
          d.location,
          d.grade ? `Grade: ${d.grade}` : "",
        ]);
        const detailParts = [
          d.specialisation ? `Specialisation: ${d.specialisation}` : "",
          d.thesis ? `Thesis: ${d.thesis}` : "",
          d.honours.length ? `Honours: ${d.honours.join(", ")}` : "",
        ].filter(Boolean);
        item.summary = detailParts.join(". ");
        return item;
      }),
    skills: () =>
      selectRows<SkillCategoryData>("skills", profile.sections.skills).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.inline = { label: d.name, values: d.skills.map((s) => s.name) };
        return item;
      }),
    certifications: () =>
      selectRows<CertificationData>("certifications", profile.sections.certifications).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.name;
        item.secondary = d.issuer;
        item.meta = joinMeta([
          formatMonthDate(d.issueDate, dateStyle),
          d.expiryDate ? `Expires ${formatMonthDate(d.expiryDate, dateStyle)}` : "",
          d.credentialId ? `ID: ${d.credentialId}` : "",
        ]);
        if (d.credentialUrl) item.links = [{ label: "Credential", url: d.credentialUrl }];
        return item;
      }),
    awards: () =>
      selectRows<AwardData>("awards", profile.sections.awards).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.title;
        item.secondary = d.issuer;
        item.meta = formatMonthDate(d.date, dateStyle);
        item.summary = d.description;
        return item;
      }),
    publications: () =>
      selectRows<PublicationData>("publications", profile.sections.publications).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.title;
        item.secondary = joinMeta([d.venue, d.authors]);
        item.meta = formatMonthDate(d.date, dateStyle);
        item.summary = d.description;
        if (d.url) item.links = [{ label: "Publication", url: d.url }];
        return item;
      }),
    patents: () =>
      selectRows<PatentData>("patents", profile.sections.patents).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.title;
        item.secondary = joinMeta([d.number, d.status]);
        item.meta = formatMonthDate(d.date, dateStyle);
        item.summary = d.description;
        return item;
      }),
    volunteering: () =>
      selectRows<VolunteerData>("volunteering", profile.sections.volunteering).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.role;
        item.secondary = d.organization;
        item.meta = formatDateRange(d.startDate, d.endDate, false, dateStyle);
        item.summary = d.description;
        return item;
      }),
    languages: () => {
      const rows = selectRows<LanguageData>("languages", profile.sections.languages);
      if (rows.length === 0) return [];
      const item = emptyItem("languages-inline");
      item.inline = {
        label: "Languages",
        values: rows.map((r) => joinMeta([r.data.name, r.data.proficiency]).replace("  ·  ", " — ")),
      };
      return [item];
    },
    courses: () =>
      selectRows<CourseData>("courses", profile.sections.courses).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.title;
        item.secondary = d.provider;
        item.meta = formatMonthDate(d.date, dateStyle);
        item.summary = d.description;
        return item;
      }),
    memberships: () =>
      selectRows<MembershipData>("memberships", profile.sections.memberships).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.organization;
        item.secondary = d.role;
        item.meta = formatDateRange(d.startDate, d.endDate, false, dateStyle);
        return item;
      }),
    careerBreaks: () =>
      selectRows<CareerBreakData>("careerBreaks", profile.sections.careerBreaks).map((row) => {
        const d = row.data;
        const item = emptyItem(row.id);
        item.primary = d.reason || "Career break";
        item.meta = formatDateRange(d.startDate, d.endDate, false, dateStyle);
        item.summary = d.description;
        return item;
      }),
    custom: () =>
      selectRows<CustomSectionData>("custom", profile.sections.custom).flatMap((row) =>
        row.data.items
          .filter((i) => !i.hidden)
          .map((i) => {
            const item = emptyItem(i.id);
            item.primary = i.title;
            item.secondary = i.subtitle;
            item.meta = formatMonthDate(i.date, dateStyle);
            item.summary = i.description;
            if (i.url) item.links = [{ label: "Link", url: i.url }];
            return item;
          }),
      ),
  };

  const configured = resume.sections.length > 0 ? resume.sections : DEFAULT_SECTION_ORDER;
  const sections: ComposedSection[] = configured
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((c) => c.visible && c.key !== "summary")
    .map((c) => ({
      key: c.key,
      id: `section:${c.key}`,
      title: c.customTitle || SECTION_TITLES[c.key],
      items: builders[c.key](),
      sidebar: SIDEBAR_SECTIONS.has(c.key),
    }))
    .filter((s) => s.items.length > 0);

  // Custom section titles come from the section rows themselves.
  const customRows = profile.sections.custom.filter((r) => !r.hidden);
  const customIdx = sections.findIndex((s) => s.key === "custom");
  if (customIdx >= 0 && customRows.length === 1) {
    const data = customRows[0]!.data as CustomSectionData;
    if (data.title) sections[customIdx]!.title = data.title;
  }

  return {
    header: buildHeader(profile, resume),
    summaryText: buildSummaryText(profile, resume),
    sections,
    excludedHiddenIds,
  };
}

function bulletIncluded(selections: Selections, sectionKey: string, bulletId: string): boolean {
  return selections[sectionKey]?.[bulletId]?.included !== false;
}

function labelForWorkMode(mode: string): string {
  return mode === "onsite" ? "On-site" : mode.charAt(0).toUpperCase() + mode.slice(1);
}

function buildHeader(profile: FullProfile, resume: ResumeConfig) {
  const c = profile.contact;
  const contactLine = [
    c.email,
    c.phone,
    joinMeta([c.city, c.state, c.country].filter(Boolean)).replaceAll("  ·  ", ", "),
  ].filter(Boolean);
  if (c.includePostalAddress && c.postalAddress) contactLine.push(c.postalAddress);

  const links = [
    c.linkedin && { label: "LinkedIn", url: c.linkedin },
    c.github && { label: "GitHub", url: c.github },
    c.portfolio && { label: "Portfolio", url: c.portfolio },
    c.website && { label: "Website", url: c.website },
    ...c.otherLinks.filter((l) => l.url).map((l) => ({ label: l.label || "Link", url: l.url })),
  ].filter((l): l is { label: string; url: string } => Boolean(l));

  const extraLine = [
    c.workAuthorization,
    c.includeNationality && c.nationality ? `Nationality: ${c.nationality}` : "",
    c.includePronouns && c.pronouns ? c.pronouns : "",
    c.willingToRelocate ? "Open to relocation" : "",
  ].filter(Boolean);

  const summaryOverride = resume.overrides["header"] ?? {};
  return {
    name: c.fullName || "Your Name",
    headline: summaryOverride["headline"] ?? (resume.targetRole || c.headline || profile.summary.headline),
    contactLine,
    links,
    extraLine,
  };
}

function buildSummaryText(profile: FullProfile, resume: ResumeConfig): string {
  const override = resume.overrides["summary"]?.["text"];
  if (override !== undefined) return override;
  const selection = resume.selections["summary"] ?? {};
  const variants = profile.sections.summaryVariants.filter((v) => !v.hidden);
  const chosen = variants.find((v) => selection[v.id]?.included === true);
  if (chosen) return (chosen.data as SummaryVariantData).summary;
  return profile.summary.summary;
}
