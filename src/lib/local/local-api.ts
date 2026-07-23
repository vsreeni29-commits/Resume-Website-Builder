"use client";

/**
 * Local-only backend for the static GitHub Pages edition.
 *
 * Implements the same REST surface as the server API (`/api/...`) on top of
 * browser localStorage, so every screen works unchanged when
 * NEXT_PUBLIC_STATIC_MODE=1. Data never leaves the device; users back up via
 * the same JSON export/import as the full edition.
 */
import { ClientApiError } from "@/lib/api/client";
import { completionScore } from "@/lib/profile/completion";
import { composeResume } from "@/lib/engine/compose";
import { fitResume } from "@/lib/engine/fit";
import { approximateMeasurer } from "@/lib/engine/measure";
import { buildResumeFilename } from "@/lib/engine/filename";
import { runQualityChecks } from "@/lib/quality/checks";
import { runPreflight } from "@/lib/pdf/preflight";
import { extractJobDescription } from "@/lib/jd/extract";
import { matchProfileToJd } from "@/lib/jd/match";
import { rulesBasedProvider } from "@/lib/ai/provider";
import { TEMPLATES } from "@/lib/templates/meta";
import { contactSchema, summaryDefaultsSchema } from "@/lib/schemas/profile";
import {
  DEFAULT_SECTION_ORDER,
  TEMPLATE_IDS,
  pageSizeSchema,
  resumeUpdateSchema,
  themeSchema,
} from "@/lib/schemas/resume";
import { PROFILE_SECTION_KEYS, SECTION_REGISTRY, isProfileSectionKey, type ProfileSectionKey, type SectionItemRow } from "@/lib/sections/registry";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { z } from "zod";

const STORE_KEY = "compactcv:v1";

interface LocalStore {
  user: { id: string; name: string; email: string } | null;
  profile: FullProfile;
  resumes: ResumeConfig[];
  versions: Record<string, { id: string; label: string; createdAt: string; snapshot: unknown }[]>;
  analyses: Record<string, { id: string; title: string; analysis: unknown }>;
}

const emptyProfile = (): FullProfile => ({
  id: crypto.randomUUID(),
  version: 1,
  contact: contactSchema.parse({}),
  summary: summaryDefaultsSchema.parse({}),
  sections: Object.fromEntries(PROFILE_SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"],
});

function load(): LocalStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw) as LocalStore;
  } catch {
    // corrupted store — start fresh rather than crash
  }
  return { user: null, profile: emptyProfile(), resumes: [], versions: {}, analyses: {} };
}

function save(store: LocalStore): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function fail(status: number, code: string, message: string, details: unknown = null): never {
  throw new ClientApiError({ status, code, message, details });
}

function ensureUser(store: LocalStore) {
  if (!store.user) {
    store.user = { id: crypto.randomUUID(), name: "Local user", email: "local@this-device" };
  }
  return store.user;
}

const userPayload = (store: LocalStore) =>
  store.user
    ? { user: { ...store.user, isGuest: false, emailVerified: true } }
    : { user: null };

function getResume(store: LocalStore, id: string): ResumeConfig {
  const resume = store.resumes.find((r) => r.id === id);
  if (!resume) fail(404, "not_found", "Resume not found.");
  return resume!;
}

function touchResume(resume: ResumeConfig): void {
  resume.version += 1;
  resume.updatedAt = new Date().toISOString();
}

function sectionRows(store: LocalStore, key: ProfileSectionKey): SectionItemRow[] {
  return store.profile.sections[key];
}

const fitFor = (profile: FullProfile, resume: ResumeConfig) => {
  const template = TEMPLATES[resume.templateId];
  return fitResume(
    composeResume(profile, resume),
    {
      pageSize: resume.pageSize,
      density: resume.density,
      pageLimit: resume.pageLimit,
      theme: resume.theme,
      mainColumnFraction: template.mainColumnFraction,
    },
    approximateMeasurer,
    { twoColumn: template.twoColumn, autoTighten: true },
  );
};

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  targetRole: z.string().trim().max(120).default(""),
  templateId: z.enum(TEMPLATE_IDS).default("ats-classic"),
  pageSize: pageSizeSchema.default("A4"),
  pageLimit: z.number().int().min(1).max(6).default(1),
  region: z.string().trim().max(60).default("international"),
});

/** Dispatches an api() call to the local store. Path shapes mirror /api/*. */
export async function localApi<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? "GET";
  const body = (options.body ?? {}) as Record<string, unknown>;
  const url = new URL(path, "http://local");
  const parts = url.pathname.replace(/^\/api\//, "").split("/").filter(Boolean);
  const store = load();

  const respond = (payload: unknown, persist = true): T => {
    if (persist) save(store);
    return payload as T;
  };

  // ---- auth ---------------------------------------------------------------
  if (parts[0] === "auth") {
    const action = parts[1];
    if (action === "me") return respond(userPayload(store), false);
    if (action === "logout") {
      store.user = null;
      return respond({ ok: true });
    }
    if (action === "guest" || action === "login" || action === "register") {
      const user = ensureUser(store);
      if (action === "register" && typeof body.name === "string" && body.name.trim()) {
        user.name = body.name.trim();
      }
      return respond(userPayload(store));
    }
    return respond({ ok: true }, false);
  }

  // ---- profile ------------------------------------------------------------
  if (parts[0] === "profile" && parts.length === 1) {
    ensureUser(store);
    if (method === "PATCH") {
      const patch = z
        .object({ contact: contactSchema.partial().optional(), summary: summaryDefaultsSchema.partial().optional(), version: z.number() })
        .parse(body);
      if (patch.contact) store.profile.contact = contactSchema.parse({ ...store.profile.contact, ...patch.contact });
      if (patch.summary) store.profile.summary = summaryDefaultsSchema.parse({ ...store.profile.summary, ...patch.summary });
      store.profile.version += 1;
    }
    return respond({ profile: store.profile, completion: completionScore(store.profile) });
  }

  if (parts[0] === "profile" && parts[1] === "sections") {
    const key = parts[2] ?? "";
    if (!isProfileSectionKey(key)) fail(400, "bad_request", `Unknown section "${key}".`);
    const rows = sectionRows(store, key);
    const def = SECTION_REGISTRY[key];

    if (parts.length === 3 && method === "GET") return respond({ items: rows }, false);

    if (parts.length === 3 && method === "POST") {
      const data = def.schema.parse((body as { data?: unknown }).data ?? {});
      const item: SectionItemRow = {
        id: crypto.randomUUID(),
        profileId: store.profile.id,
        sortOrder: rows.length,
        hidden: false,
        version: 1,
        data,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      rows.push(item);
      return respond({ item });
    }

    if (parts[3] === "reorder" && method === "POST") {
      const { orderedIds } = z.object({ orderedIds: z.array(z.string()) }).parse(body);
      const byId = new Map(rows.map((r) => [r.id, r]));
      if (orderedIds.length !== rows.length || !orderedIds.every((id) => byId.has(id))) {
        fail(400, "bad_request", "orderedIds must contain exactly the current item ids.");
      }
      store.profile.sections[key] = orderedIds.map((id, i) => ({ ...byId.get(id)!, sortOrder: i }));
      return respond({ items: store.profile.sections[key] });
    }

    const itemId = parts[3]!;
    const item = rows.find((r) => r.id === itemId) ?? fail(404, "not_found", "Item not found.");

    if (parts[4] === "duplicate" && method === "POST") {
      const clone = JSON.parse(JSON.stringify(item)) as SectionItemRow;
      const regen = (node: unknown): void => {
        if (Array.isArray(node)) node.forEach(regen);
        else if (node && typeof node === "object") {
          const obj = node as Record<string, unknown>;
          if (typeof obj.id === "string") obj.id = crypto.randomUUID();
          Object.values(obj).forEach(regen);
        }
      };
      regen(clone.data);
      clone.id = crypto.randomUUID();
      clone.sortOrder = rows.length;
      clone.version = 1;
      rows.push(clone);
      return respond({ item: clone });
    }

    if (method === "PATCH") {
      const patch = z.object({ data: z.unknown().optional(), hidden: z.boolean().optional(), version: z.number() }).parse(body);
      if (patch.data !== undefined) item!.data = def.schema.parse(patch.data);
      if (patch.hidden !== undefined) item!.hidden = patch.hidden;
      item!.version += 1;
      item!.updatedAt = new Date().toISOString();
      return respond({ item });
    }
    if (method === "DELETE") {
      store.profile.sections[key] = rows.filter((r) => r.id !== itemId);
      return respond({ ok: true });
    }
  }

  // ---- resumes ------------------------------------------------------------
  if (parts[0] === "resumes") {
    ensureUser(store);
    if (parts.length === 1 && method === "GET") return respond({ resumes: store.resumes }, false);

    if (parts.length === 1 && method === "POST") {
      const input = createSchema.parse(body);
      const resume: ResumeConfig = {
        id: crypto.randomUUID(),
        name: input.name,
        targetRole: input.targetRole,
        region: input.region,
        templateId: input.templateId,
        pageSize: input.pageSize,
        density: "comfortable",
        pageLimit: input.pageLimit,
        sections: DEFAULT_SECTION_ORDER,
        selections: {},
        overrides: {},
        theme: themeSchema.parse({}),
        version: 1,
        status: "active",
        updatedAt: new Date().toISOString(),
      };
      store.resumes.unshift(resume);
      return respond({ resume });
    }

    const resumeId = parts[1]!;
    const resume = getResume(store, resumeId);

    if (parts.length === 2) {
      if (method === "GET") return respond({ resume, profile: store.profile }, false);
      if (method === "PATCH") {
        const patch = resumeUpdateSchema.parse(body);
        const { version: _v, ...changes } = patch;
        Object.assign(resume, Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)));
        if (patch.theme) resume.theme = themeSchema.parse({ ...resume.theme, ...patch.theme });
        touchResume(resume);
        return respond({ resume });
      }
      if (method === "DELETE") {
        store.resumes = store.resumes.filter((r) => r.id !== resumeId);
        delete store.versions[resumeId];
        delete store.analyses[resumeId];
        return respond({ ok: true });
      }
    }

    if (parts[2] === "duplicate") {
      const copy = JSON.parse(JSON.stringify(resume)) as ResumeConfig;
      copy.id = crypto.randomUUID();
      copy.name = `${resume.name} (copy)`;
      copy.version = 1;
      copy.updatedAt = new Date().toISOString();
      store.resumes.unshift(copy);
      return respond({ resume: copy });
    }

    if (parts[2] === "versions") {
      const list = (store.versions[resumeId] ??= []);
      if (parts.length === 3 && method === "GET") {
        return respond({ versions: list.map(({ id, label, createdAt }) => ({ id, label, createdAt })) }, false);
      }
      if (parts.length === 3 && method === "POST") {
        const label = String((body as { label?: string }).label ?? "Manual save");
        const version = {
          id: crypto.randomUUID(),
          label,
          createdAt: new Date().toISOString(),
          snapshot: { config: JSON.parse(JSON.stringify(resume)) as ResumeConfig, composed: composeResume(store.profile, resume) },
        };
        list.unshift(version);
        return respond({ version: { id: version.id, label: version.label, createdAt: version.createdAt } });
      }
      if (parts[4] === "restore" && method === "POST") {
        const version = list.find((v) => v.id === parts[3]) ?? fail(404, "not_found", "Version not found.");
        list.unshift({
          id: crypto.randomUUID(),
          label: `Before restoring "${version!.label}"`,
          createdAt: new Date().toISOString(),
          snapshot: { config: JSON.parse(JSON.stringify(resume)) as ResumeConfig },
        });
        const config = (version!.snapshot as { config: ResumeConfig }).config;
        Object.assign(resume, JSON.parse(JSON.stringify({ ...config, id: resume.id })));
        touchResume(resume);
        return respond({ resume });
      }
    }

    if (parts[2] === "analyze") {
      if (method === "GET") return respond(store.analyses[resumeId] ?? { analysis: null }, false);
      const { title, text } = z
        .object({ title: z.string().default(""), text: z.string().min(50).max(30_000) })
        .parse(body);
      const extraction = extractJobDescription(text);
      const match = matchProfileToJd(store.profile, extraction);
      const record = {
        id: crypto.randomUUID(),
        title: title || extraction.jobTitle,
        analysis: { extraction, match, analyzedAt: new Date().toISOString() },
      };
      store.analyses[resumeId] = record;
      return respond(record);
    }

    if (parts[2] === "quality") {
      const fit = fitFor(store.profile, resume);
      const report = runQualityChecks(store.profile, composeResume(store.profile, resume), resume, fit);
      return respond({ report, pages: fit.layout.totalPages, fits: fit.layout.fitsPageLimit }, false);
    }

    if (parts[2] === "preflight") {
      const result = runPreflight(store.profile, resume);
      return respond(
        { ...result, fileName: buildResumeFilename(store.profile.contact.fullName, resume.targetRole) },
        false,
      );
    }
  }

  // ---- assistance / data --------------------------------------------------
  if (parts[0] === "suggest") {
    const { text, targetRole } = z.object({ text: z.string().min(1), targetRole: z.string().default("") }).parse(body);
    const suggestion = await rulesBasedProvider.rewriteBullet(text, { targetRole });
    return respond({ provider: rulesBasedProvider.name, ...suggestion }, false);
  }

  if (parts[0] === "import" && parts[1] === "json") {
    const { mode, payload } = z
      .object({
        mode: z.enum(["preview", "commit"]).default("preview"),
        payload: z.object({
          contact: z.unknown().optional(),
          summary: z.unknown().optional(),
          sections: z.record(z.string(), z.array(z.object({ data: z.unknown() }))).optional(),
        }),
      })
      .parse(body);

    const report: { contact: boolean; summary: boolean; sections: Record<string, { valid: number; invalid: { index: number; message: string }[] }> } = {
      contact: false,
      summary: false,
      sections: {},
    };
    const parsedContact = payload.contact !== undefined ? contactSchema.safeParse(payload.contact) : null;
    const parsedSummary = payload.summary !== undefined ? summaryDefaultsSchema.safeParse(payload.summary) : null;
    if (parsedContact && !parsedContact.success) fail(400, "bad_request", "Contact information failed validation.");
    if (parsedSummary && !parsedSummary.success) fail(400, "bad_request", "Summary failed validation.");
    report.contact = Boolean(parsedContact?.success);
    report.summary = Boolean(parsedSummary?.success);

    const validItems: Partial<Record<ProfileSectionKey, unknown[]>> = {};
    for (const [key, items] of Object.entries(payload.sections ?? {})) {
      if (!isProfileSectionKey(key)) continue;
      const valid: unknown[] = [];
      const invalid: { index: number; message: string }[] = [];
      items.forEach((entry, index) => {
        const result = SECTION_REGISTRY[key].schema.safeParse(entry.data);
        if (result.success) valid.push(result.data);
        else invalid.push({ index, message: result.error.issues[0]?.message ?? "invalid" });
      });
      report.sections[key] = { valid: valid.length, invalid };
      validItems[key] = valid;
    }
    if (mode === "commit") {
      if (parsedContact?.success) store.profile.contact = parsedContact.data;
      if (parsedSummary?.success) store.profile.summary = parsedSummary.data;
      for (const [key, items] of Object.entries(validItems)) {
        const rows = sectionRows(store, key as ProfileSectionKey);
        for (const data of items) {
          rows.push({
            id: crypto.randomUUID(),
            profileId: store.profile.id,
            sortOrder: rows.length,
            hidden: false,
            version: 1,
            data,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      }
      return respond({ mode, report });
    }
    return respond({ mode, report }, false);
  }

  if (parts[0] === "account" && parts.length === 1 && method === "DELETE") {
    localStorage.removeItem(STORE_KEY);
    return respond({ ok: true }, false);
  }

  fail(404, "not_found", `No local handler for ${method} ${path}`);
  throw new Error("unreachable");
}

/** Full data export payload for the static edition (Settings → Export). */
export function localExportPayload(): unknown {
  const store = load();
  return {
    exportedAt: new Date().toISOString(),
    format: "compactcv/v1",
    account: store.user,
    profile: store.profile,
    resumes: store.resumes,
    versions: store.versions,
  };
}
