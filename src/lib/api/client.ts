"use client";

export interface ApiErrorPayload {
  code: string;
  message: string;
  details: unknown;
  status: number;
}

export class ClientApiError extends Error {
  constructor(public payload: ApiErrorPayload) {
    super(payload.message);
  }
}

/**
 * Thin fetch wrapper: JSON in/out, normalized structured errors. In the
 * static GitHub Pages edition every call is served by the in-browser
 * localStorage backend instead of the network.
 */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  if (process.env.NEXT_PUBLIC_STATIC_MODE === "1") {
    const { localApi } = await import("@/lib/local/local-api");
    return localApi<T>(path, options);
  }
  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
    credentials: "same-origin",
  });
  if (!res.ok) {
    let payload: ApiErrorPayload = {
      code: "unknown",
      message: "Something went wrong. Please try again.",
      details: null,
      status: res.status,
    };
    try {
      const data = (await res.json()) as { error?: Partial<ApiErrorPayload> };
      if (data.error) payload = { ...payload, ...data.error, status: res.status };
    } catch {
      // non-JSON error body — keep defaults
    }
    throw new ClientApiError(payload);
  }
  return (await res.json()) as T;
}
