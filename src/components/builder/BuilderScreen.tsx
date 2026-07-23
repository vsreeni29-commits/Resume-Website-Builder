"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ClientApiError } from "@/lib/api/client";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import type { ResumeDocumentData } from "@/components/resume/ResumeDocument";
import { ResumePreview } from "@/components/resume/ResumePreview";
import { AppHeader, useCurrentUser } from "@/components/layout/AppHeader";
import { SaveStatus, type SaveState } from "@/components/profile/ContactSummaryForms";
import { ContentPanel } from "@/components/builder/ContentPanel";
import { DesignPanel } from "@/components/builder/DesignPanel";
import { OverflowPanel } from "@/components/builder/OverflowPanel";
import { JobMatchPanel } from "@/components/builder/JobMatchPanel";
import { QualityPanel } from "@/components/builder/QualityPanel";
import { VersionsPanel } from "@/components/builder/VersionsPanel";
import { ExportDialog } from "@/components/builder/ExportDialog";
import { OverrideDialog } from "@/components/builder/OverrideDialog";
import { Button, Skeleton, Tabs, cx, useToast } from "@/components/ui";
import { printHref } from "@/lib/nav";

const PANEL_TABS = [
  { id: "content", label: "Content" },
  { id: "design", label: "Design" },
  { id: "job", label: "Job match" },
  { id: "quality", label: "Quality" },
  { id: "overflow", label: "Overflow" },
  { id: "versions", label: "Versions" },
];

/**
 * Resume builder: left panel edits selection/design/analysis, right side is
 * the live preview. Config edits are local-first with undo/redo, debounced
 * autosave and optimistic-concurrency conflict recovery. Rendered by
 * /resumes/[id] (server edition) and /builder?id= (static edition).
 */
export function BuilderScreen({ resumeId }: { resumeId: string }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: user, isLoading: userLoading } = useCurrentUser();

  const query = useQuery({
    queryKey: ["resume", resumeId],
    queryFn: () => api<{ resume: ResumeConfig; profile: FullProfile }>(`/api/resumes/${resumeId}`),
    enabled: Boolean(user),
  });

  const [config, setConfig] = useState<ResumeConfig | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [tab, setTab] = useState("content");
  const [mobileView, setMobileView] = useState<"editor" | "preview">("editor");
  const [layoutData, setLayoutData] = useState<ResumeDocumentData | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [overrideItem, setOverrideItem] = useState<{ itemId: string; sectionKey: string } | null>(null);

  const undoStack = useRef<ResumeConfig[]>([]);
  const redoStack = useRef<ResumeConfig[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const versionRef = useRef(1);

  // Initialize local config from the server copy once (or after refetch on conflict).
  useEffect(() => {
    if (query.data && (!config || config.id !== query.data.resume.id)) {
      setConfig(query.data.resume);
      versionRef.current = query.data.resume.version;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const persist = useCallback(
    async (next: ResumeConfig) => {
      setSaveState("saving");
      try {
        const res = await api<{ resume: ResumeConfig }>(`/api/resumes/${resumeId}`, {
          method: "PATCH",
          body: {
            name: next.name,
            targetRole: next.targetRole,
            templateId: next.templateId,
            pageSize: next.pageSize,
            density: next.density,
            pageLimit: next.pageLimit,
            sections: next.sections,
            selections: next.selections,
            overrides: next.overrides,
            theme: next.theme,
            version: versionRef.current,
          },
        });
        versionRef.current = res.resume.version;
        setSaveState("saved");
      } catch (err) {
        if (err instanceof ClientApiError && err.payload.status === 409) {
          toast("This resume changed elsewhere — reloading the latest version", "error");
          const fresh = await queryClient.fetchQuery({
            queryKey: ["resume", resumeId],
            queryFn: () => api<{ resume: ResumeConfig; profile: FullProfile }>(`/api/resumes/${resumeId}`),
          });
          setConfig(fresh.resume);
          versionRef.current = fresh.resume.version;
          setSaveState("saved");
        } else {
          setSaveState("error");
          toast("Autosave failed — changes will retry on your next edit", "error");
        }
      }
    },
    [resumeId, toast, queryClient],
  );

  /** Applies a config change with undo history and debounced autosave. */
  const applyChange = useCallback(
    (updater: (c: ResumeConfig) => ResumeConfig) => {
      setConfig((current) => {
        if (!current) return current;
        undoStack.current.push(current);
        if (undoStack.current.length > 100) undoStack.current.shift();
        redoStack.current = [];
        const next = updater(current);
        setSaveState("dirty");
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => persist(next), 800);
        return next;
      });
    },
    [persist],
  );

  const undo = useCallback(() => {
    setConfig((current) => {
      const prev = undoStack.current.pop();
      if (!prev || !current) return current;
      redoStack.current.push(current);
      setSaveState("dirty");
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => persist(prev), 800);
      return prev;
    });
  }, [persist]);

  const redo = useCallback(() => {
    setConfig((current) => {
      const next = redoStack.current.pop();
      if (!next || !current) return current;
      undoStack.current.push(current);
      setSaveState("dirty");
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => persist(next), 800);
      return next;
    });
  }, [persist]);

  // Keyboard shortcuts: undo/redo + export.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.key === "z" && e.shiftKey) || e.key === "y") {
        e.preventDefault();
        redo();
      } else if (e.key === "e") {
        e.preventDefault();
        setExportOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  if (!userLoading && !user) {
    router.replace("/signin");
    return null;
  }

  const profile = query.data?.profile;

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      {!config || !profile ? (
        <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-8">
          <Skeleton className="h-10 w-1/3" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      ) : (
        <>
          <div className="border-b border-ink-100 bg-white px-4 py-2">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3">
              <input
                value={config.name}
                onChange={(e) => applyChange((c) => ({ ...c, name: e.target.value }))}
                className="min-w-0 flex-1 rounded-md border border-transparent px-2 py-1 text-lg font-semibold text-ink-900 hover:border-ink-200 focus:border-accent-500 focus:outline-none"
                aria-label="Resume name"
              />
              <SaveStatus state={saveState} />
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={undo} disabled={undoStack.current.length === 0} aria-label="Undo (Ctrl+Z)">
                  ↩ Undo
                </Button>
                <Button variant="ghost" size="sm" onClick={redo} disabled={redoStack.current.length === 0} aria-label="Redo (Ctrl+Shift+Z)">
                  ↪ Redo
                </Button>
                <Link href={printHref(resumeId)} target="_blank">
                  <Button variant="secondary" size="sm">
                    Print view
                  </Button>
                </Link>
                <Button size="sm" onClick={() => setExportOpen(true)}>
                  Download PDF
                </Button>
              </div>
            </div>
          </div>

          {/* Mobile editor/preview switch */}
          <div className="border-b border-ink-100 bg-white px-4 py-2 lg:hidden">
            <Tabs
              tabs={[
                { id: "editor", label: "Editor" },
                { id: "preview", label: "Preview" },
              ]}
              active={mobileView}
              onChange={(v) => setMobileView(v as "editor" | "preview")}
            />
          </div>

          <div className="mx-auto flex w-full max-w-[1600px] flex-1 overflow-hidden">
            <div
              className={cx(
                "flex w-full flex-col border-r border-ink-100 bg-white lg:w-[520px] lg:flex-none",
                mobileView === "preview" && "hidden lg:flex",
              )}
            >
              <div className="border-b border-ink-100 px-3 py-2">
                <Tabs tabs={PANEL_TABS} active={tab} onChange={setTab} />
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {tab === "content" && (
                  <ContentPanel
                    profile={profile}
                    config={config}
                    applyChange={applyChange}
                    onEditItem={(itemId, sectionKey) => setOverrideItem({ itemId, sectionKey })}
                  />
                )}
                {tab === "design" && <DesignPanel config={config} applyChange={applyChange} />}
                {tab === "job" && (
                  <JobMatchPanel resumeId={resumeId} config={config} applyChange={applyChange} />
                )}
                {tab === "quality" && <QualityPanel resumeId={resumeId} configVersion={config.version} />}
                {tab === "overflow" && (
                  <OverflowPanel layoutData={layoutData} config={config} applyChange={applyChange} />
                )}
                {tab === "versions" && <VersionsPanel resumeId={resumeId} onRestored={(fresh) => {
                  setConfig(fresh);
                  versionRef.current = fresh.version;
                  toast("Version restored");
                }} />}
              </div>
            </div>

            <div className={cx("min-w-0 flex-1", mobileView === "editor" && "hidden lg:block")}>
              <ResumePreview
                profile={profile}
                resume={config}
                onLayout={setLayoutData}
                highlightItemId={overrideItem?.itemId ?? null}
                onSelectItem={(itemId, sectionKey) => setOverrideItem({ itemId, sectionKey })}
              />
            </div>
          </div>

          <ExportDialog resumeId={resumeId} open={exportOpen} onClose={() => setExportOpen(false)} />
          {overrideItem && (
            <OverrideDialog
              profile={profile}
              config={config}
              itemRef={overrideItem}
              applyChange={applyChange}
              onClose={() => setOverrideItem(null)}
            />
          )}
        </>
      )}
    </div>
  );
}
