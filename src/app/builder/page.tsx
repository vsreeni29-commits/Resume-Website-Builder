"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BuilderScreen } from "@/components/builder/BuilderScreen";
import { Skeleton } from "@/components/ui";

/**
 * Query-param builder route used by the static (GitHub Pages) edition, where
 * dynamic path segments can't be statically exported. Works identically in
 * the server edition.
 */
function BuilderFromQuery() {
  const params = useSearchParams();
  const id = params.get("id");
  if (!id) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-semibold text-ink-900">No resume selected</h1>
        <p className="mt-1 text-sm text-ink-500">Open a resume from your dashboard.</p>
        <Link
          href="/dashboard"
          className="mt-5 rounded-lg bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700"
        >
          Back to dashboard
        </Link>
      </main>
    );
  }
  return <BuilderScreen resumeId={id} />;
}

export default function BuilderPage() {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-96" /></div>}>
      <BuilderFromQuery />
    </Suspense>
  );
}
