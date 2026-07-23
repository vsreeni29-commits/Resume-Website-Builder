"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { PrintClient } from "@/components/resume/PrintClient";
import { Skeleton } from "@/components/ui";

/**
 * Client-side print view (query-param route, static-export safe). In the
 * static edition this is the PDF path: the browser's own print dialog
 * (Ctrl/Cmd+P → Save as PDF) prints the same paginated document the server
 * edition renders — Chromium's print engine produces selectable text either way.
 */
function PrintFromQuery() {
  const params = useSearchParams();
  const id = params.get("id");
  const { data, isLoading } = useQuery({
    queryKey: ["resume", id],
    queryFn: () => api<{ resume: ResumeConfig; profile: FullProfile }>(`/api/resumes/${id}`),
    enabled: Boolean(id),
  });

  if (!id) return <p className="p-8 text-sm text-ink-600">No resume selected.</p>;
  if (isLoading || !data) return <div className="p-8"><Skeleton className="h-96" /></div>;

  return (
    <div>
      <div className="no-print border-b border-ink-100 bg-accent-50 px-4 py-3 text-sm text-ink-800">
        Press <strong>Ctrl/Cmd + P</strong> and choose <strong>“Save as PDF”</strong> — the output has
        selectable text and working links. Set margins to “None”; the document provides its own.
      </div>
      <PrintClient profile={data.profile} resume={data.resume} />
    </div>
  );
}

export default function PrintViewPage() {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-96" /></div>}>
      <PrintFromQuery />
    </Suspense>
  );
}
