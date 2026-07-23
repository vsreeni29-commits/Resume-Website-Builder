import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <p className="text-5xl font-bold text-ink-300">404</p>
      <h1 className="mt-3 text-xl font-semibold text-ink-900">This page doesn't exist</h1>
      <p className="mt-1 text-sm text-ink-500">The link may be outdated, or the resource was deleted.</p>
      <Link href="/dashboard" className="mt-5 rounded-lg bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700">
        Back to dashboard
      </Link>
    </main>
  );
}
