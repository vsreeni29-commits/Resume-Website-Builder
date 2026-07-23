import Link from "next/link";
import { AppHeader } from "@/components/layout/AppHeader";
import { TEMPLATE_LIST } from "@/lib/templates/meta";
import { TemplateThumb } from "@/components/TemplateThumb";

const FEATURES = [
  {
    title: "One Master Profile, many resumes",
    body: "Store every career detail once. Create role-specific resume variants that select, reorder and reword content — without ever losing the source of truth.",
  },
  {
    title: "Honest automatic fitting",
    body: "A deterministic layout engine fits your content into A4 or US Letter. When something can't fit, CompactCV explains why and suggests reversible fixes — it never silently deletes your content or shrinks text below 9.5pt.",
  },
  {
    title: "ATS-first templates",
    body: "Four professional templates with semantic headings, linear reading order and restrained typography. No skill bars, no icon soup, no parsing traps.",
  },
  {
    title: "Job-description tailoring",
    body: "Paste a job posting to see strong matches, partial matches and genuine gaps against your verified profile. Suggestions never invent skills you don't have.",
  },
  {
    title: "True-text PDF export",
    body: "Server-rendered PDFs with selectable text, embedded fonts and working links — plus a preflight check for overflow, broken links and empty sections.",
  },
  {
    title: "Version history",
    body: "Save immutable versions before big changes. Every exported resume stays recoverable, even after your profile moves on.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <AppHeader />
      <main>
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-20 text-center">
          <p className="mx-auto mb-4 inline-block rounded-full bg-accent-50 px-4 py-1 text-sm font-medium text-accent-700">
            Built for 6–10 second recruiter scans
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
            Your whole career, beautifully compacted into the right resume for every role
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-ink-600">
            CompactCV keeps a permanent Master Career Profile and turns it into elegant, ATS-friendly,
            perfectly-fitted resume variants — with live preview and honest, reversible automation.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="rounded-lg bg-accent-600 px-6 py-3 text-sm font-semibold text-white hover:bg-accent-700"
            >
              Create your profile
            </Link>
            <Link
              href="/signin?guest=1"
              className="rounded-lg border border-ink-200 px-6 py-3 text-sm font-semibold text-ink-800 hover:bg-ink-50"
            >
              Try guest mode
            </Link>
          </div>
        </section>

        <section className="border-t border-ink-100 bg-ink-50/60 py-16">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl bg-white p-6 shadow-card">
                <h2 className="text-base font-semibold text-ink-900">{f.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="py-16">
          <div className="mx-auto max-w-7xl px-4">
            <h2 className="text-center text-2xl font-bold text-ink-900">Four templates, zero gimmicks</h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-sm text-ink-600">
              Every template is printer-friendly, works in A4 and US Letter, and keeps correct
              text-extraction order for ATS parsers.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {TEMPLATE_LIST.map((t) => (
                <Link
                  key={t.id}
                  href="/templates"
                  className="group rounded-xl border border-ink-100 bg-white p-5 shadow-card transition-shadow hover:shadow-page"
                >
                  <div className="mb-3 h-40 rounded-lg border border-ink-100 bg-ink-50 p-3">
                    <TemplateThumb id={t.id} />
                  </div>
                  <p className="font-semibold text-ink-900 group-hover:text-accent-700">{t.name}</p>
                  <p className="mt-1 text-xs text-ink-500">{t.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-ink-100 py-8 text-center text-sm text-ink-400">
        CompactCV — resumes are private by default. Your data can be exported or deleted at any time.
      </footer>
    </div>
  );
}
