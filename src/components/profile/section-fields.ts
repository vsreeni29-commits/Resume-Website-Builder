import type { ProfileSectionKey } from "@/lib/sections/registry";

export type FieldKind = "text" | "textarea" | "month" | "boolean" | "select" | "list" | "url";

export interface FieldSpec {
  name: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  hint?: string;
  options?: { value: string; label: string }[];
  /** Fields marked advanced collapse under "More details". */
  advanced?: boolean;
  /** Private fields are stored but never rendered on a resume. */
  privateField?: boolean;
  half?: boolean;
}

/**
 * Declarative field specs that drive the generic item form for every
 * repeatable section. Sections with embedded collections (experience
 * achievements, skills) additionally render special editors.
 */
export const SECTION_FIELDS: Record<ProfileSectionKey, FieldSpec[]> = {
  experience: [
    { name: "title", label: "Job title", kind: "text", placeholder: "Senior Software Engineer", half: true },
    { name: "employer", label: "Employer", kind: "text", placeholder: "Acme Corp", half: true },
    {
      name: "employmentType",
      label: "Employment type",
      kind: "select",
      half: true,
      options: [
        { value: "", label: "—" },
        { value: "full-time", label: "Full-time" },
        { value: "part-time", label: "Part-time" },
        { value: "contract", label: "Contract" },
        { value: "freelance", label: "Freelance" },
        { value: "internship", label: "Internship" },
        { value: "apprenticeship", label: "Apprenticeship" },
      ],
    },
    {
      name: "workMode",
      label: "Work mode",
      kind: "select",
      half: true,
      options: [
        { value: "", label: "—" },
        { value: "remote", label: "Remote" },
        { value: "hybrid", label: "Hybrid" },
        { value: "onsite", label: "On-site" },
      ],
    },
    { name: "startDate", label: "Start (YYYY-MM)", kind: "month", half: true },
    { name: "endDate", label: "End (YYYY-MM)", kind: "month", half: true },
    { name: "current", label: "I currently work here", kind: "boolean" },
    { name: "city", label: "City", kind: "text", half: true },
    { name: "country", label: "Country", kind: "text", half: true },
    { name: "summary", label: "Role summary", kind: "textarea", hint: "1–2 lines of scope and ownership" },
    { name: "technologies", label: "Technologies & tools", kind: "list", hint: "press Enter to add" },
    { name: "responsibilities", label: "Responsibilities", kind: "list", hint: "shown as bullets; press Enter to add" },
    { name: "employerDescription", label: "Employer description", kind: "textarea", advanced: true },
    { name: "client", label: "Client / account", kind: "text", advanced: true, half: true },
    { name: "teamSize", label: "Team size", kind: "text", advanced: true, half: true },
    { name: "reporting", label: "Reporting responsibility", kind: "text", advanced: true },
    { name: "domain", label: "Domain / industry", kind: "text", advanced: true, half: true },
    { name: "promotions", label: "Promotions / title changes", kind: "textarea", advanced: true },
    { name: "products", label: "Products / projects", kind: "list", advanced: true },
    { name: "tags", label: "Targeting tags", kind: "list", advanced: true, hint: "used to tailor different resumes" },
    {
      name: "reasonForLeaving",
      label: "Reason for leaving",
      kind: "textarea",
      advanced: true,
      privateField: true,
      hint: "private — never shown on any resume",
    },
  ],
  projects: [
    { name: "name", label: "Project name", kind: "text", half: true },
    { name: "role", label: "Your role", kind: "text", half: true },
    {
      name: "kind",
      label: "Type",
      kind: "select",
      half: true,
      options: [
        { value: "professional", label: "Professional" },
        { value: "personal", label: "Personal" },
        { value: "academic", label: "Academic" },
      ],
    },
    {
      name: "status",
      label: "Status",
      kind: "select",
      half: true,
      options: [
        { value: "", label: "—" },
        { value: "completed", label: "Completed" },
        { value: "ongoing", label: "Ongoing" },
        { value: "paused", label: "Paused" },
      ],
    },
    { name: "startDate", label: "Start (YYYY-MM)", kind: "month", half: true },
    { name: "endDate", label: "End (YYYY-MM)", kind: "month", half: true },
    { name: "problem", label: "Problem statement", kind: "textarea" },
    { name: "solution", label: "Solution overview", kind: "textarea" },
    { name: "contributions", label: "Your contributions", kind: "list", hint: "shown as bullets" },
    { name: "technologies", label: "Technologies", kind: "list" },
    { name: "outcome", label: "Measurable outcome", kind: "text", hint: "e.g. 1.9k stars, 30% faster builds" },
    { name: "repoUrl", label: "Repository URL", kind: "url", half: true },
    { name: "demoUrl", label: "Live demo URL", kind: "url", half: true },
    { name: "caseStudyUrl", label: "Case study URL", kind: "url", advanced: true },
    { name: "client", label: "Employer / client", kind: "text", advanced: true, half: true },
    { name: "teamSize", label: "Team size", kind: "text", advanced: true, half: true },
    { name: "architecture", label: "Architecture summary", kind: "textarea", advanced: true },
    { name: "challenges", label: "Challenges & resolutions", kind: "textarea", advanced: true },
    { name: "features", label: "Key features", kind: "list", advanced: true },
    { name: "displayName", label: "Confidentiality-safe display name", kind: "text", advanced: true },
    { name: "tags", label: "Targeting tags", kind: "list", advanced: true },
  ],
  education: [
    { name: "institution", label: "Institution", kind: "text" },
    { name: "degree", label: "Degree", kind: "text", half: true, placeholder: "B.E., M.Sc., MBA…" },
    { name: "field", label: "Field of study", kind: "text", half: true },
    { name: "startYear", label: "Start year", kind: "month", half: true },
    { name: "endYear", label: "End year", kind: "month", half: true },
    { name: "grade", label: "Grade / GPA", kind: "text", half: true },
    { name: "location", label: "Location", kind: "text", half: true },
    { name: "specialisation", label: "Specialisation", kind: "text", advanced: true },
    { name: "thesis", label: "Thesis / dissertation", kind: "textarea", advanced: true },
    { name: "coursework", label: "Relevant coursework", kind: "list", advanced: true },
    { name: "honours", label: "Honours", kind: "list", advanced: true },
    { name: "scholarships", label: "Scholarships", kind: "list", advanced: true },
    { name: "activities", label: "Activities & societies", kind: "list", advanced: true },
    { name: "academicProjects", label: "Academic projects", kind: "list", advanced: true },
  ],
  skills: [{ name: "name", label: "Category name", kind: "text", placeholder: "Languages, Cloud, Databases…" }],
  certifications: [
    { name: "name", label: "Certification name", kind: "text" },
    { name: "issuer", label: "Issuing organisation", kind: "text" },
    { name: "issueDate", label: "Issued (YYYY-MM)", kind: "month", half: true },
    { name: "expiryDate", label: "Expires (YYYY-MM)", kind: "month", half: true },
    { name: "credentialId", label: "Credential ID", kind: "text", advanced: true, half: true },
    { name: "credentialUrl", label: "Credential URL", kind: "url", advanced: true },
    {
      name: "status",
      label: "Status",
      kind: "select",
      half: true,
      options: [
        { value: "active", label: "Active" },
        { value: "expired", label: "Expired" },
        { value: "in-progress", label: "In progress" },
      ],
    },
    { name: "relatedSkills", label: "Related skills", kind: "list", advanced: true },
  ],
  summaryVariants: [
    { name: "title", label: "Variant name", kind: "text", placeholder: "Backend-focused, Management-focused…" },
    { name: "headline", label: "Headline", kind: "text" },
    { name: "summary", label: "Summary", kind: "textarea" },
  ],
  awards: [
    { name: "title", label: "Award title", kind: "text" },
    { name: "issuer", label: "Issued by", kind: "text", half: true },
    { name: "date", label: "Date (YYYY-MM)", kind: "month", half: true },
    { name: "description", label: "Description", kind: "textarea" },
  ],
  publications: [
    { name: "title", label: "Title", kind: "text" },
    { name: "venue", label: "Venue / journal", kind: "text", half: true },
    { name: "date", label: "Date (YYYY-MM)", kind: "month", half: true },
    { name: "authors", label: "Authors", kind: "text" },
    { name: "url", label: "URL", kind: "url" },
    { name: "description", label: "Description", kind: "textarea", advanced: true },
  ],
  patents: [
    { name: "title", label: "Patent title", kind: "text" },
    { name: "number", label: "Patent number", kind: "text", half: true },
    {
      name: "status",
      label: "Status",
      kind: "select",
      half: true,
      options: [
        { value: "", label: "—" },
        { value: "pending", label: "Pending" },
        { value: "granted", label: "Granted" },
      ],
    },
    { name: "date", label: "Date (YYYY-MM)", kind: "month", half: true },
    { name: "url", label: "URL", kind: "url", advanced: true },
    { name: "description", label: "Description", kind: "textarea", advanced: true },
  ],
  volunteering: [
    { name: "organization", label: "Organisation", kind: "text", half: true },
    { name: "role", label: "Role", kind: "text", half: true },
    { name: "startDate", label: "Start (YYYY-MM)", kind: "month", half: true },
    { name: "endDate", label: "End (YYYY-MM)", kind: "month", half: true },
    { name: "description", label: "Description", kind: "textarea" },
  ],
  languages: [
    { name: "name", label: "Language", kind: "text", half: true },
    {
      name: "proficiency",
      label: "Proficiency",
      kind: "select",
      half: true,
      options: [
        { value: "", label: "—" },
        { value: "native", label: "Native" },
        { value: "fluent", label: "Fluent" },
        { value: "professional", label: "Professional" },
        { value: "intermediate", label: "Intermediate" },
        { value: "basic", label: "Basic" },
      ],
    },
  ],
  courses: [
    { name: "title", label: "Course title", kind: "text" },
    { name: "provider", label: "Provider", kind: "text", half: true },
    { name: "date", label: "Date (YYYY-MM)", kind: "month", half: true },
    { name: "url", label: "URL", kind: "url", advanced: true },
    { name: "description", label: "Description", kind: "textarea", advanced: true },
  ],
  memberships: [
    { name: "organization", label: "Organisation", kind: "text", half: true },
    { name: "role", label: "Role", kind: "text", half: true },
    { name: "startDate", label: "Start (YYYY-MM)", kind: "month", half: true },
    { name: "endDate", label: "End (YYYY-MM)", kind: "month", half: true },
  ],
  careerBreaks: [
    { name: "startDate", label: "Start (YYYY-MM)", kind: "month", half: true },
    { name: "endDate", label: "End (YYYY-MM)", kind: "month", half: true },
    { name: "reason", label: "Reason", kind: "text", placeholder: "Parental leave, sabbatical, study…" },
    { name: "description", label: "How to present it", kind: "textarea", hint: "shown on the resume when included" },
  ],
  custom: [{ name: "title", label: "Section title", kind: "text", placeholder: "Hackathons, Speaking, Interests…" }],
};

/** One-line display summary for an item card in the profile editor. */
export function itemCardText(key: ProfileSectionKey, data: Record<string, unknown>): { title: string; subtitle: string } {
  const s = (name: string) => String(data[name] ?? "");
  switch (key) {
    case "experience":
      return { title: s("title") || "Untitled position", subtitle: [s("employer"), s("startDate") && `${s("startDate")} – ${data.current ? "present" : s("endDate") || "?"}`].filter(Boolean).join(" · ") };
    case "projects":
      return { title: s("name") || "Untitled project", subtitle: [s("role"), s("kind")].filter(Boolean).join(" · ") };
    case "education":
      return { title: [s("degree"), s("field")].filter(Boolean).join(" in ") || "Education", subtitle: s("institution") };
    case "skills": {
      const skills = (data.skills as { name: string }[] | undefined) ?? [];
      return { title: s("name") || "Skills", subtitle: skills.map((x) => x.name).slice(0, 6).join(", ") + (skills.length > 6 ? "…" : "") };
    }
    case "certifications":
      return { title: s("name") || "Certification", subtitle: s("issuer") };
    case "summaryVariants":
      return { title: s("title") || "Variant", subtitle: s("summary").slice(0, 80) };
    case "custom": {
      const items = (data.items as unknown[] | undefined) ?? [];
      return { title: s("title") || "Custom section", subtitle: `${items.length} item${items.length !== 1 ? "s" : ""}` };
    }
    case "languages":
      return { title: s("name") || "Language", subtitle: s("proficiency") };
    case "careerBreaks":
      return { title: s("reason") || "Career break", subtitle: [s("startDate"), s("endDate")].filter(Boolean).join(" – ") };
    default:
      return { title: s("title") || s("organization") || s("name") || "Item", subtitle: s("issuer") || s("venue") || s("provider") || s("role") || "" };
  }
}
