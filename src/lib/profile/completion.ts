import type { FullProfile } from "@/lib/engine/types";

/** Simple completion score for the dashboard/profile editor. Pure — shared by
 * the server API and the static local-only edition. */
export function completionScore(profile: FullProfile): { score: number; hints: string[] } {
  const hints: string[] = [];
  let earned = 0;
  const total = 6;
  if (profile.contact.fullName && profile.contact.email) earned += 1;
  else hints.push("Add your name and email");
  if (profile.summary.summary || profile.sections.summaryVariants.length > 0) earned += 1;
  else hints.push("Write a professional summary");
  if (profile.sections.experience.length > 0) earned += 1;
  else hints.push("Add work experience");
  if (profile.sections.education.length > 0) earned += 1;
  else hints.push("Add education");
  if (profile.sections.skills.some((s) => ((s.data as { skills?: unknown[] }).skills ?? []).length > 0)) earned += 1;
  else hints.push("Add skills");
  if (profile.sections.projects.length > 0 || profile.sections.certifications.length > 0) earned += 1;
  else hints.push("Add a project or certification");
  return { score: Math.round((earned / total) * 100), hints };
}
