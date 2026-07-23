import { KNOWN_SKILLS, STOPWORDS } from "./skills-dictionary";

export interface JdExtraction {
  jobTitle: string;
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
  qualifications: string[];
  yearsOfExperience: number | null;
  seniority: string;
  domainTerms: string[];
  keywords: string[];
}

const SENIORITY_PATTERNS: Array<[RegExp, string]> = [
  [/\b(principal|distinguished|staff)\b/i, "principal/staff"],
  [/\b(director|vp|vice president|head of)\b/i, "director+"],
  [/\b(senior|sr\.?)\b/i, "senior"],
  [/\b(lead)\b/i, "lead"],
  [/\b(junior|jr\.?|entry[- ]level|graduate|fresher)\b/i, "entry"],
  [/\b(manager)\b/i, "manager"],
];

/**
 * Rules-based job description parser: extracts title, required vs preferred
 * skills, responsibilities, qualifications, seniority and top keywords.
 * Deterministic — no AI involved, so it also serves as the non-AI fallback.
 */
export function extractJobDescription(rawText: string): JdExtraction {
  const text = rawText.replace(/\r/g, "");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const lower = text.toLowerCase();

  // Job title: first short line that isn't a section header.
  const jobTitle =
    lines.find((l) => l.length > 3 && l.length < 90 && !/[.:]$/.test(l) && l.split(" ").length <= 10) ?? "";

  // Split into requirement-ish zones; each zone ends where the next known
  // section header begins so "nice to have" items never count as required.
  const HEADERS = {
    required: ["requirements", "must have", "what you'll need", "qualifications", "you have", "required"],
    preferred: ["nice to have", "preferred", "bonus", "good to have"],
    responsibilities: ["responsibilities", "what you'll do", "you will", "the role", "duties"],
  };
  const allHeaders = Object.values(HEADERS).flat();
  const requiredZone = zoneAfter(lower, HEADERS.required, allHeaders);
  const preferredZone = zoneAfter(lower, HEADERS.preferred, allHeaders);
  const responsibilityZone = zoneAfter(lower, HEADERS.responsibilities, allHeaders);

  const skillsIn = (zone: string) =>
    KNOWN_SKILLS.filter((skill) => containsPhrase(zone, skill));

  const allSkills = skillsIn(lower);
  const preferredSkills = skillsIn(preferredZone).filter((s) => !skillsIn(requiredZone).includes(s));
  const requiredSkills = allSkills.filter((s) => !preferredSkills.includes(s));

  // Bulleted lines become responsibilities/qualifications.
  const bulletLines = lines.filter((l) => /^[-•*·]/.test(l)).map((l) => l.replace(/^[-•*·]\s*/, ""));
  const responsibilities = bulletLines
    .filter((l) => responsibilityZone.includes(l.toLowerCase().slice(0, 40)))
    .slice(0, 15);
  const qualifications = bulletLines
    .filter((l) => requiredZone.includes(l.toLowerCase().slice(0, 40)))
    .slice(0, 15);

  const yearsMatch = /(\d{1,2})\s*\+?\s*(?:years|yrs)/i.exec(text);
  const yearsOfExperience = yearsMatch ? Number(yearsMatch[1]) : null;

  const seniority = SENIORITY_PATTERNS.find(([re]) => re.test(text))?.[1] ?? "";

  // Top keywords by frequency, excluding stopwords and already-found skills.
  const counts = new Map<string, number>();
  for (const token of lower.replace(/[^a-z0-9+#./\s-]/g, " ").split(/\s+/)) {
    const t = token.trim();
    if (t.length < 3 || STOPWORDS.has(t) || /^\d+$/.test(t)) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const skillSet = new Set(allSkills);
  const keywords = [...counts.entries()]
    .filter(([w, n]) => n >= 2 && !skillSet.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([w]) => w);

  const domainTerms = keywords.filter((k) => k.length > 5).slice(0, 10);

  return {
    jobTitle,
    requiredSkills,
    preferredSkills,
    responsibilities,
    qualifications,
    yearsOfExperience,
    seniority,
    domainTerms,
    keywords: [...allSkills, ...keywords].slice(0, 40),
  };
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(haystack);
}

function zoneAfter(lower: string, headers: string[], allHeaders: string[]): string {
  for (const header of headers) {
    const idx = lower.indexOf(header);
    if (idx < 0) continue;
    const start = idx + header.length;
    // Zone ends at the nearest other section header (or a length cap).
    let end = Math.min(lower.length, start + 1500);
    for (const other of allHeaders) {
      if (headers.includes(other)) continue;
      const otherIdx = lower.indexOf(other, start);
      if (otherIdx > start && otherIdx < end) end = otherIdx;
    }
    return lower.slice(idx, end);
  }
  return "";
}
