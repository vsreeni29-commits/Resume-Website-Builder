import { describe, expect, it } from "vitest";
import { buildResumeFilename } from "@/lib/engine/filename";

describe("buildResumeFilename", () => {
  it("builds FirstName_LastName_TargetRole_Resume.pdf", () => {
    expect(buildResumeFilename("Priya Raman", "Senior Software Engineer")).toBe(
      "Priya_Raman_Senior_Software_Engineer_Resume.pdf",
    );
  });
  it("strips unsafe characters and diacritics", () => {
    expect(buildResumeFilename("José Ñandú-Pérez", "C++/DevOps <Lead>")).toBe(
      "Jose_Nandu_Perez_CDevOps_Lead_Resume.pdf",
    );
  });
  it("falls back when everything is empty", () => {
    expect(buildResumeFilename("", "")).toBe("Resume.pdf");
  });
  it("caps very long names", () => {
    const name = "Very ".repeat(60);
    expect(buildResumeFilename(name, "Engineer").length).toBeLessThanOrEqual(124);
  });
});
