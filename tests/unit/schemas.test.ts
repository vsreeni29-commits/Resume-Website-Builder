import { describe, expect, it } from "vitest";
import { safeUrl } from "@/lib/schemas/common";
import { workExperienceDataSchema } from "@/lib/schemas/sections";
import { themeSchema, resumeSettingsSchema } from "@/lib/schemas/resume";
import { passwordSchema } from "@/lib/auth/password";

describe("safeUrl", () => {
  it("accepts http(s) and rejects other protocols", () => {
    expect(safeUrl.safeParse("https://example.com/x").success).toBe(true);
    expect(safeUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeUrl.safeParse("ftp://example.com").success).toBe(false);
    expect(safeUrl.safeParse("not a url").success).toBe(false);
  });
});

describe("workExperienceDataSchema", () => {
  it("fills defaults and validates dates", () => {
    const parsed = workExperienceDataSchema.parse({ title: "Engineer" });
    expect(parsed.achievements).toEqual([]);
    expect(parsed.current).toBe(false);
    expect(workExperienceDataSchema.safeParse({ startDate: "March 2020" }).success).toBe(false);
    expect(workExperienceDataSchema.safeParse({ startDate: "2020-03" }).success).toBe(true);
  });
});

describe("themeSchema", () => {
  it("clamps unsafe styling out of existence", () => {
    expect(themeSchema.safeParse({ fontScale: 0.5 }).success).toBe(false);
    expect(themeSchema.safeParse({ accent: "red" }).success).toBe(false);
    expect(themeSchema.parse({}).accent).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});

describe("resumeSettingsSchema", () => {
  it("rejects unknown templates and absurd page limits", () => {
    expect(resumeSettingsSchema.safeParse({ name: "x", templateId: "fancy-sparkles" }).success).toBe(false);
    expect(resumeSettingsSchema.safeParse({ name: "x", pageLimit: 99 }).success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("enforces length, mix and common-password rejection", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("password123!").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("Sturdy-Pass-42").success).toBe(true);
  });
});
