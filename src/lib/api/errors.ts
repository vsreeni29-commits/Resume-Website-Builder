import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const unauthorized = () => new ApiError(401, "unauthorized", "Sign in to continue.");
export const forbidden = () => new ApiError(403, "forbidden", "You do not have access to this resource.");
export const notFound = (what = "Resource") => new ApiError(404, "not_found", `${what} not found.`);
export const conflict = (message: string) => new ApiError(409, "conflict", message);
export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, "bad_request", message, details);
export const tooManyRequests = () =>
  new ApiError(429, "rate_limited", "Too many requests. Please wait a moment and try again.");

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/**
 * Wraps a route handler with structured error handling and a same-origin
 * check on mutating requests (CSRF defence alongside SameSite cookies).
 * Errors are logged without request bodies so PII never reaches logs.
 */
export function withApi<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        const origin = req.headers.get("origin");
        if (origin) {
          const host = req.headers.get("host");
          let originHost: string | null = null;
          try {
            originHost = new URL(origin).host;
          } catch {
            originHost = null;
          }
          if (!host || originHost !== host) {
            throw new ApiError(403, "bad_origin", "Cross-origin request rejected.");
          }
        }
      }
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json(
          { error: { code: err.code, message: err.message, details: err.details ?? null } },
          { status: err.status },
        );
      }
      if (err instanceof ZodError) {
        return NextResponse.json(
          {
            error: {
              code: "validation_error",
              message: "Some fields are invalid.",
              details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
            },
          },
          { status: 422 },
        );
      }
      console.error(`[api] ${req.method} ${new URL(req.url).pathname} failed:`, err);
      return NextResponse.json(
        { error: { code: "internal", message: "Something went wrong. Please try again.", details: null } },
        { status: 500 },
      );
    }
  };
}

export async function parseJson<T>(req: Request, schema: { parse: (v: unknown) => T }): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  return schema.parse(body);
}
