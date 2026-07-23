/**
 * Integration tests against a real PostgreSQL database: persistence,
 * ownership enforcement, optimistic concurrency, resume duplication,
 * versioning/restore and account deletion cascades.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient, User } from "@prisma/client";

const ready = Boolean(process.env.INTEGRATION_DB_READY);
const suite = ready ? describe : describe.skip;

suite("persistence & ownership", () => {
  let prisma: PrismaClient;
  let alice: User;
  let mallory: User;

  beforeAll(async () => {
    const { PrismaClient: PC } = await import("@prisma/client");
    prisma = new PC();
    await prisma.user.deleteMany({ where: { email: { contains: "@itest.local" } } });
    alice = await prisma.user.create({ data: { email: "alice@itest.local", name: "Alice" } });
    mallory = await prisma.user.create({ data: { email: "mallory@itest.local", name: "Mallory" } });
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email: { contains: "@itest.local" } } });
    await prisma?.$disconnect();
  });

  it("creates and loads a full profile with sections", async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/compactcv_test";
    const { getFullProfile } = await import("@/lib/profile/service");
    const profile = await getFullProfile(alice.id);
    expect(profile.id).toBeTruthy();
    expect(profile.sections.experience).toEqual([]);

    await prisma.workExperience.create({
      data: {
        profileId: profile.id,
        sortOrder: 0,
        data: { title: "Engineer", employer: "Acme", achievements: [] },
      },
    });
    const reloaded = await getFullProfile(alice.id);
    expect(reloaded.sections.experience).toHaveLength(1);
  });

  it("enforces ownership on resumes (IDOR-safe 404)", async () => {
    const { ensureProfile } = await import("@/lib/profile/service");
    const { getOwnedResume, defaultResumeData } = await import("@/lib/resume/service");
    const profile = await ensureProfile(alice.id);
    const resume = await prisma.resume.create({
      data: defaultResumeData(profile.id, alice.id, "Alice resume", "Engineer"),
    });

    await expect(getOwnedResume(alice.id, resume.id)).resolves.toMatchObject({ id: resume.id });
    await expect(getOwnedResume(mallory.id, resume.id)).rejects.toMatchObject({ status: 404 });
  });

  it("optimistic concurrency prevents lost updates", async () => {
    const { ensureProfile } = await import("@/lib/profile/service");
    const { defaultResumeData } = await import("@/lib/resume/service");
    const profile = await ensureProfile(alice.id);
    const resume = await prisma.resume.create({
      data: defaultResumeData(profile.id, alice.id, "Concurrent", ""),
    });

    const first = await prisma.resume.updateMany({
      where: { id: resume.id, userId: alice.id, version: 1 },
      data: { name: "First writer", version: { increment: 1 } },
    });
    expect(first.count).toBe(1);
    // Second writer still holds version 1 → conflict.
    const second = await prisma.resume.updateMany({
      where: { id: resume.id, userId: alice.id, version: 1 },
      data: { name: "Second writer", version: { increment: 1 } },
    });
    expect(second.count).toBe(0);
    const fresh = await prisma.resume.findUnique({ where: { id: resume.id } });
    expect(fresh?.name).toBe("First writer");
  });

  it("version snapshot restores earlier resume settings", async () => {
    const { ensureProfile } = await import("@/lib/profile/service");
    const { defaultResumeData, toResumeConfig } = await import("@/lib/resume/service");
    const profile = await ensureProfile(alice.id);
    const resume = await prisma.resume.create({
      data: { ...defaultResumeData(profile.id, alice.id, "Original name", "Engineer"), pageLimit: 2 },
    });
    const snapshot = { config: toResumeConfig(resume) };
    const version = await prisma.resumeVersion.create({
      data: { resumeId: resume.id, label: "v1", snapshot: JSON.parse(JSON.stringify(snapshot)) },
    });

    await prisma.resume.update({ where: { id: resume.id }, data: { name: "Changed", pageLimit: 1 } });

    const stored = await prisma.resumeVersion.findUnique({ where: { id: version.id } });
    const restoredConfig = (stored!.snapshot as { config: { name: string; pageLimit: number } }).config;
    await prisma.resume.update({
      where: { id: resume.id },
      data: { name: restoredConfig.name, pageLimit: restoredConfig.pageLimit },
    });
    const after = await prisma.resume.findUnique({ where: { id: resume.id } });
    expect(after?.name).toBe("Original name");
    expect(after?.pageLimit).toBe(2);
  });

  it("resume duplication copies selections and overrides", async () => {
    const { ensureProfile } = await import("@/lib/profile/service");
    const { defaultResumeData } = await import("@/lib/resume/service");
    const profile = await ensureProfile(alice.id);
    const source = await prisma.resume.create({
      data: {
        ...defaultResumeData(profile.id, alice.id, "Source", ""),
        overrides: { item1: { title: "Custom title" } },
      },
    });
    const copy = await prisma.resume.create({
      data: {
        userId: alice.id,
        profileId: profile.id,
        name: `${source.name} (copy)`,
        sections: source.sections as object,
        selections: source.selections as object,
        overrides: source.overrides as object,
        theme: source.theme as object,
      },
    });
    expect((copy.overrides as Record<string, unknown>).item1).toEqual({ title: "Custom title" });
    expect(copy.id).not.toBe(source.id);
  });

  it("account deletion cascades to all owned data", async () => {
    const { ensureProfile } = await import("@/lib/profile/service");
    const { defaultResumeData } = await import("@/lib/resume/service");
    const victim = await prisma.user.create({ data: { email: "cascade@itest.local", name: "Cascade" } });
    const profile = await ensureProfile(victim.id);
    const resume = await prisma.resume.create({ data: defaultResumeData(profile.id, victim.id, "R", "") });
    await prisma.resumeVersion.create({ data: { resumeId: resume.id, label: "v", snapshot: {} } });
    await prisma.session.create({
      data: { userId: victim.id, tokenHash: "hash-cascade", expiresAt: new Date(Date.now() + 1000) },
    });

    await prisma.user.delete({ where: { id: victim.id } });

    expect(await prisma.masterProfile.findUnique({ where: { id: profile.id } })).toBeNull();
    expect(await prisma.resume.findUnique({ where: { id: resume.id } })).toBeNull();
    expect(await prisma.resumeVersion.findMany({ where: { resumeId: resume.id } })).toHaveLength(0);
    expect(await prisma.session.findMany({ where: { userId: victim.id } })).toHaveLength(0);
  });
});
