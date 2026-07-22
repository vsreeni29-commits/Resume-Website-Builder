/** Builds "FirstName_LastName_TargetRole_Resume.pdf" safely from user input. */
export function buildResumeFilename(fullName: string, targetRole: string): string {
  const clean = (v: string) =>
    v
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9\s-]/g, "")
      .trim()
      .split(/[\s-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1));

  const nameParts = clean(fullName);
  const roleParts = clean(targetRole);
  const parts = [...nameParts.slice(0, 3), ...roleParts.slice(0, 4), "Resume"];
  const base = parts.filter(Boolean).join("_") || "Resume";
  return `${base.slice(0, 120)}.pdf`;
}
