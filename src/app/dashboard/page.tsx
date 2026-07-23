"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { composeResume } from "@/lib/engine/compose";
import { fitResume } from "@/lib/engine/fit";
import { approximateMeasurer } from "@/lib/engine/measure";
import { TEMPLATES, TEMPLATE_LIST } from "@/lib/templates/meta";
import type { TemplateId } from "@/lib/schemas/resume";
import { AppHeader, useCurrentUser } from "@/components/layout/AppHeader";
import { IS_STATIC, printHref, resumeHref } from "@/lib/nav";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  Skeleton,
  useToast,
} from "@/components/ui";

function estimatePages(profile: FullProfile, resume: ResumeConfig): number {
  const template = TEMPLATES[resume.templateId];
  const fit = fitResume(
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
  return fit.layout.totalPages;
}

function DashboardInner() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: user, isLoading: userLoading } = useCurrentUser();

  const resumesQuery = useQuery({
    queryKey: ["resumes"],
    queryFn: () => api<{ resumes: ResumeConfig[] }>("/api/resumes"),
    enabled: Boolean(user),
  });
  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () =>
      api<{ profile: FullProfile; completion: { score: number; hints: string[] } }>("/api/profile"),
    enabled: Boolean(user),
  });

  const [createOpen, setCreateOpen] = useState(params.get("create") === "1");
  const [showArchived, setShowArchived] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["resumes"] });

  const duplicate = useMutation({
    mutationFn: (id: string) => api(`/api/resumes/${id}/duplicate`, { method: "POST" }),
    onSuccess: () => {
      toast("Resume duplicated");
      invalidate();
    },
    onError: () => toast("Could not duplicate resume", "error"),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/resumes/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast("Resume deleted");
      invalidate();
    },
    onError: () => toast("Could not delete resume", "error"),
  });
  const setStatus = useMutation({
    mutationFn: ({ id, version, status }: { id: string; version: number; status: "active" | "archived" }) =>
      api(`/api/resumes/${id}`, { method: "PATCH", body: { version, status } }),
    onSuccess: () => invalidate(),
    onError: () => toast("Could not update resume", "error"),
  });

  const download = async (resume: ResumeConfig) => {
    if (IS_STATIC) {
      // Static edition: the browser's print dialog is the PDF engine.
      window.open(printHref(resume.id), "_blank");
      return;
    }
    toast("Preparing PDF…", "info");
    const res = await fetch(`/api/resumes/${resume.id}/export`, { method: "POST" });
    if (!res.ok) {
      toast("Export failed — open the resume and run the export check for details", "error");
      return;
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "Resume.pdf";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!userLoading && !user) {
    router.replace("/signin");
    return null;
  }

  const profile = profileQuery.data?.profile;
  const completion = profileQuery.data?.completion;
  const resumes = (resumesQuery.data?.resumes ?? []).filter((r) =>
    showArchived ? true : r.status === "active",
  );
  const archivedCount = (resumesQuery.data?.resumes ?? []).filter((r) => r.status === "archived").length;

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-ink-950">Your resumes</h1>
            {user?.isGuest && (
              <p className="mt-1 text-sm text-amber-700">
                Guest session — data is kept for 7 days.{" "}
                <Link href="/signup" className="underline">
                  Create an account
                </Link>{" "}
                to keep it.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {archivedCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? "Hide archived" : `Show archived (${archivedCount})`}
              </Button>
            )}
            <Button onClick={() => setCreateOpen(true)}>New resume</Button>
          </div>
        </div>

        {completion && completion.score < 100 && (
          <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-accent-100 bg-accent-50/60 p-4">
            <div>
              <p className="text-sm font-semibold text-ink-900">
                Master Profile {completion.score}% complete
              </p>
              <p className="text-sm text-ink-600">{completion.hints.slice(0, 2).join(" · ")}</p>
            </div>
            <Link href="/profile">
              <Button variant="secondary" size="sm">
                Complete profile
              </Button>
            </Link>
          </Card>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resumesQuery.isLoading &&
            [0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}

          {!resumesQuery.isLoading && resumes.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState
                title="No resumes yet"
                description="Create your first resume from your Master Profile. You can make a different variant for every role you target."
                action={<Button onClick={() => setCreateOpen(true)}>Create a resume</Button>}
              />
            </div>
          )}

          {resumes.map((resume) => {
            const pages = profile ? estimatePages(profile, resume) : null;
            return (
              <Card key={resume.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={resumeHref(resume.id)}
                      className="block truncate text-base font-semibold text-ink-900 hover:text-accent-700"
                    >
                      {resume.name}
                    </Link>
                    <p className="truncate text-sm text-ink-500">{resume.targetRole || "No target role"}</p>
                  </div>
                  {resume.status === "archived" && <Badge tone="neutral">Archived</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <Badge tone="blue">{TEMPLATES[resume.templateId].name}</Badge>
                  <Badge tone="neutral">{resume.pageSize}</Badge>
                  {pages !== null && (
                    <Badge tone={pages <= resume.pageLimit ? "green" : "amber"}>
                      {pages} page{pages !== 1 ? "s" : ""}
                      {pages > resume.pageLimit && " · overflows"}
                    </Badge>
                  )}
                </div>
                <p className="mt-2 text-xs text-ink-400">
                  Updated {resume.updatedAt ? new Date(resume.updatedAt).toLocaleDateString() : "—"}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-3">
                  <Link href={resumeHref(resume.id)}>
                    <Button size="sm" variant="secondary">
                      Edit
                    </Button>
                  </Link>
                  <Link href={printHref(resume.id)} target="_blank">
                    <Button size="sm" variant="ghost">
                      Preview
                    </Button>
                  </Link>
                  <Button size="sm" variant="ghost" onClick={() => duplicate.mutate(resume.id)}>
                    Duplicate
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => download(resume)}>
                    Download
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setStatus.mutate({
                        id: resume.id,
                        version: resume.version,
                        status: resume.status === "archived" ? "active" : "archived",
                      })
                    }
                  >
                    {resume.status === "archived" ? "Unarchive" : "Archive"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600"
                    onClick={() => {
                      if (window.confirm(`Delete "${resume.name}"? This cannot be undone.`)) {
                        remove.mutate(resume.id);
                      }
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </main>

      <CreateResumeDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultTemplate={(params.get("template") as TemplateId) || "ats-classic"}
        onCreated={(id) => router.push(`/resumes/${id}`)}
      />
    </div>
  );
}

function CreateResumeDialog({
  open,
  onClose,
  defaultTemplate,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  defaultTemplate: TemplateId;
  onCreated: (id: string) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [templateId, setTemplateId] = useState<TemplateId>(defaultTemplate);
  const [pageSize, setPageSize] = useState<"A4" | "LETTER">("A4");
  const [pageLimit, setPageLimit] = useState(1);
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (!name.trim()) {
      toast("Give the resume a name", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ resume: ResumeConfig }>("/api/resumes", {
        method: "POST",
        body: { name, targetRole, templateId, pageSize, pageLimit },
      });
      onCreated(res.resume.id);
    } catch {
      toast("Could not create the resume", "error");
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="New resume">
      <div className="space-y-4">
        <Field label="Resume name" hint="e.g. company or purpose">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme — Senior Engineer" />
        </Field>
        <Field label="Target job title">
          <Input
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Senior Software Engineer"
          />
        </Field>
        <Field label="Template">
          <Select value={templateId} onChange={(e) => setTemplateId(e.target.value as TemplateId)}>
            {TEMPLATE_LIST.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} — {t.atsNote}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Page size">
            <Select value={pageSize} onChange={(e) => setPageSize(e.target.value as "A4" | "LETTER")}>
              <option value="A4">A4</option>
              <option value="LETTER">US Letter</option>
            </Select>
          </Field>
          <Field label="Length target" hint="guidance, not a hard cut">
            <Select value={pageLimit} onChange={(e) => setPageLimit(Number(e.target.value))}>
              <option value={1}>1 page</option>
              <option value={2}>2 pages</option>
              <option value={3}>3 pages (academic CV)</option>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={create} loading={saving}>
            Create resume
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-40" /></div>}>
      <DashboardInner />
    </Suspense>
  );
}
