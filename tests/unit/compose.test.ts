import { describe, expect, it } from "vitest";
import { composeResume } from "@/lib/engine/compose";
import { makeExperience, makeProfile, makeResume, row, uid } from "../fixtures";

describe("composeResume", () => {
  it("includes visible sections with items and the header", () => {
    const composed = composeResume(makeProfile(), makeResume());
    expect(composed.header.name).toBe("Priya Raman");
    expect(composed.summaryText).toContain("8 years");
    const keys = composed.sections.map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(["experience", "education", "skills", "projects"]));
  });

  it("excludes items hidden on the master profile and reports them", () => {
    const profile = makeProfile();
    const hidden = row(makeExperience({ title: "Hidden Role" }), { hidden: true, sortOrder: 1 });
    profile.sections.experience.push(hidden);
    const composed = composeResume(profile, makeResume());
    const titles = composed.sections.find((s) => s.key === "experience")!.items.map((i) => i.primary);
    expect(titles).not.toContain("Hidden Role");
    expect(composed.excludedHiddenIds).toContain(hidden.id);
  });

  it("respects per-resume exclusions without touching other items", () => {
    const profile = makeProfile();
    const second = row(makeExperience({ title: "Second Role" }), { sortOrder: 1 });
    profile.sections.experience.push(second);
    const resume = makeResume({
      selections: { experience: { [second.id]: { included: false, sortOrder: null } } },
    });
    const items = composeResume(profile, resume).sections.find((s) => s.key === "experience")!.items;
    expect(items.map((i) => i.primary)).toEqual(["Senior Engineer"]);
  });

  it("orders items by per-resume sortOrder over profile order", () => {
    const profile = makeProfile();
    const a = profile.sections.experience[0]!;
    const b = row(makeExperience({ title: "Second Role" }), { sortOrder: 1 });
    profile.sections.experience.push(b);
    const resume = makeResume({
      selections: {
        experience: {
          [a.id]: { included: true, sortOrder: 1 },
          [b.id]: { included: true, sortOrder: 0 },
        },
      },
    });
    const items = composeResume(profile, resume).sections.find((s) => s.key === "experience")!.items;
    expect(items[0]!.primary).toBe("Second Role");
  });

  it("applies wording overrides without mutating master values and tracks them", () => {
    const profile = makeProfile();
    const expId = profile.sections.experience[0]!.id;
    const resume = makeResume({
      overrides: { [expId]: { title: "Staff Engineer" } },
    });
    const composed = composeResume(profile, resume);
    const item = composed.sections.find((s) => s.key === "experience")!.items[0]!;
    expect(item.primary).toBe("Staff Engineer");
    expect(item.overriddenFields).toContain("title");
    // master untouched
    expect((profile.sections.experience[0]!.data as { title: string }).title).toBe("Senior Engineer");
  });

  it("uses the summary override for this resume only", () => {
    const resume = makeResume({ overrides: { summary: { text: "Custom summary for Acme." } } });
    expect(composeResume(makeProfile(), resume).summaryText).toBe("Custom summary for Acme.");
  });

  it("hides sections toggled off and applies custom titles", () => {
    const resume = makeResume();
    resume.sections = resume.sections.map((s) =>
      s.key === "projects" ? { ...s, visible: false } : s.key === "experience" ? { ...s, customTitle: "Relevant Experience" } : s,
    );
    const composed = composeResume(makeProfile(), resume);
    expect(composed.sections.find((s) => s.key === "projects")).toBeUndefined();
    expect(composed.sections.find((s) => s.key === "experience")!.title).toBe("Relevant Experience");
  });

  it("never renders the private reasonForLeaving field", () => {
    const profile = makeProfile();
    profile.sections.experience[0] = row(
      makeExperience({ reasonForLeaving: "SECRET-REASON" }),
      { id: profile.sections.experience[0]!.id },
    );
    const composed = composeResume(profile, makeResume());
    expect(JSON.stringify(composed)).not.toContain("SECRET-REASON");
  });

  it("formats dates per theme dateStyle", () => {
    const resume = makeResume();
    resume.theme = { ...resume.theme, dateStyle: "MM/YYYY" };
    const item = composeResume(makeProfile(), resume).sections.find((s) => s.key === "experience")!.items[0]!;
    expect(item.meta).toContain("04/2021 – Present");
  });

  it("skips hidden achievement bullets", () => {
    const profile = makeProfile();
    const exp = makeExperience();
    (exp.achievements[1] as { hidden: boolean }).hidden = true;
    profile.sections.experience = [row(exp)];
    const item = composeResume(profile, makeResume()).sections.find((s) => s.key === "experience")!.items[0]!;
    expect(item.bullets).toHaveLength(1);
  });

  it("keeps stable ids so reordering the profile never breaks references", () => {
    const profile = makeProfile();
    const id = profile.sections.experience[0]!.id;
    expect(uid()).not.toBe(id);
    profile.sections.experience[0]!.sortOrder = 99;
    const composed = composeResume(profile, makeResume());
    expect(composed.sections.find((s) => s.key === "experience")!.items[0]!.id).toBe(id);
  });
});
