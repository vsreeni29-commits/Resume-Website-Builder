import Link from "next/link";
import { AppHeader } from "@/components/layout/AppHeader";
import { TemplateThumb } from "@/components/TemplateThumb";
import { TEMPLATE_LIST } from "@/lib/templates/meta";

export const metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-10">
        <h1 className="text-2xl font-bold text-ink-950">Template gallery</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-600">
          Every template supports A4 and US Letter, one-page and multi-page output, colour and
          grayscale printing, and keeps a linear reading order for ATS text extraction. Pick one when
          creating a resume — you can switch at any time without losing content.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {TEMPLATE_LIST.map((t) => (
            <div key={t.id} className="rounded-xl border border-ink-100 bg-white p-6 shadow-card">
              <div className="mb-4 h-56 rounded-lg border border-ink-100 bg-ink-50 p-4">
                <TemplateThumb id={t.id} />
              </div>
              <h2 className="text-lg font-semibold text-ink-900">{t.name}</h2>
              <p className="mt-1 text-sm text-ink-600">{t.description}</p>
              <p className="mt-2 text-xs text-ink-500">
                <span className="font-medium">ATS note:</span> {t.atsNote}
              </p>
              <Link
                href={`/dashboard?create=1&template=${t.id}`}
                className="mt-4 inline-block rounded-lg bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-700"
              >
                Use this template
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
