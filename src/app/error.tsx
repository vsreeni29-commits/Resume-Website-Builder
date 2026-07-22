"use client";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="text-xl font-semibold text-ink-900">Something went wrong</h1>
      <p className="mt-1 max-w-md text-sm text-ink-500">
        The error has been logged. Your data is safe — autosaved changes are already stored.
      </p>
      <button
        onClick={reset}
        className="mt-5 rounded-lg bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700"
      >
        Try again
      </button>
      {process.env.NODE_ENV !== "production" && (
        <pre className="mt-4 max-w-lg overflow-auto rounded bg-ink-100 p-3 text-left text-xs text-red-700">{error.message}</pre>
      )}
    </main>
  );
}
