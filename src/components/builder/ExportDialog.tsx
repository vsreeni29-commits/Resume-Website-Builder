"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api/client";
import type { PreflightResult } from "@/lib/pdf/preflight";
import { Badge, Button, Dialog, Skeleton, cx, useToast } from "@/components/ui";
import { IS_STATIC, printHref } from "@/lib/nav";

/**
 * PDF export dialog: runs the preflight check, explains any blockers or
 * warnings, then downloads the server-rendered, selectable-text PDF.
 */
export function ExportDialog({
  resumeId,
  open,
  onClose,
}: {
  resumeId: string;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

  const preflight = useQuery({
    queryKey: ["preflight", resumeId, open],
    queryFn: () => api<PreflightResult & { fileName: string }>(`/api/resumes/${resumeId}/preflight`),
    enabled: open,
  });

  const download = async () => {
    if (IS_STATIC) {
      // Static edition: Chromium's own print dialog produces the same
      // selectable-text PDF the server renderer would.
      window.open(printHref(resumeId), "_blank");
      onClose();
      return;
    }
    setDownloading(true);
    try {
      const res = await fetch(`/api/resumes/${resumeId}/export`, { method: "POST" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast(data?.error?.message ?? "Export failed", "error");
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? preflight.data?.fileName ?? "Resume.pdf";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      toast("PDF downloaded");
      onClose();
    } finally {
      setDownloading(false);
    }
  };

  const data = preflight.data;

  return (
    <Dialog open={open} onClose={onClose} title="Download PDF">
      {preflight.isLoading || !data ? (
        <div className="space-y-3">
          <Skeleton className="h-8" />
          <Skeleton className="h-24" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2">
            <div>
              <p className="text-sm font-medium text-ink-900">{data.fileName}</p>
              <p className="text-xs text-ink-500">
                {data.estimatedPages} page{data.estimatedPages !== 1 ? "s" : ""} · selectable text ·
                embedded fonts · working links
                {IS_STATIC && " · via your browser's Save-as-PDF"}
              </p>
            </div>
            <Badge tone={data.ok ? (data.issues.length ? "amber" : "green") : "red"}>
              {data.ok ? (data.issues.length ? "Warnings" : "Ready") : "Blocked"}
            </Badge>
          </div>

          {data.issues.length > 0 && (
            <ul className="space-y-2">
              {data.issues.map((issue) => (
                <li
                  key={issue.id}
                  className={cx(
                    "rounded-lg border p-3 text-sm",
                    issue.severity === "error" ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50",
                  )}
                >
                  <p className="font-medium text-ink-900">{issue.title}</p>
                  <p className="mt-0.5 text-xs text-ink-600">{issue.detail}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={download} loading={downloading} disabled={!data.ok}>
              {!data.ok ? "Fix errors to export" : IS_STATIC ? "Open print view" : "Download PDF"}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
