"use client";

import { useEffect, useMemo, useState } from "react";
import type { FullProfile, ResumeConfig } from "@/lib/engine/types";
import { createCanvasMeasurer } from "@/components/resume/measure-client";
import { ResumeDocument, useResumeLayout } from "@/components/resume/ResumeDocument";

/**
 * Client half of the print route: paginates with the same canvas-based
 * measurement as the live preview, then signals readiness via
 * [data-print-ready] — the PDF renderer waits on that selector, never on a
 * timeout.
 */
export function PrintClient({ profile, resume }: { profile: FullProfile; resume: ResumeConfig }) {
  const measurer = useMemo(
    () => createCanvasMeasurer(resume.theme.fontFamily),
    [resume.theme.fontFamily],
  );
  const data = useResumeLayout(profile, resume, measurer);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Wait for document fonts before declaring layout final.
    let cancelled = false;
    const declare = () => {
      if (!cancelled) setReady(true);
    };
    if (typeof document !== "undefined" && "fonts" in document) {
      document.fonts.ready.then(declare);
    } else {
      declare();
    }
    return () => {
      cancelled = true;
    };
  }, [data]);

  return (
    <div data-print-ready={ready ? "true" : "false"} className="bg-white">
      <style>{`
        @page { size: ${resume.pageSize === "A4" ? "A4" : "letter"}; margin: 0; }
        body { background: white !important; }
        .print-doc .resume-page { box-shadow: none; margin: 0; break-after: page; }
        .print-doc .resume-page:last-child { break-after: auto; }
        .print-doc .flex-col { gap: 0 !important; }
      `}</style>
      <div className="print-doc">
        <ResumeDocument data={data} resume={resume} pageClassName="!shadow-none" />
      </div>
    </div>
  );
}
