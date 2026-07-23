/**
 * Static-edition switches. `NEXT_PUBLIC_STATIC_MODE=1` (set by
 * scripts/build-static.mjs) produces the local-only GitHub Pages build:
 * data lives in the browser, and dynamic server routes are replaced by
 * query-param equivalents that static hosting can serve.
 */
export const IS_STATIC = process.env.NEXT_PUBLIC_STATIC_MODE === "1";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Builder link — path param on the server build, query param on static. */
export const resumeHref = (id: string): string =>
  IS_STATIC ? `/builder?id=${id}` : `/resumes/${id}`;

/** Print view link — used for browser print-to-PDF in the static edition. */
export const printHref = (id: string): string =>
  IS_STATIC ? `/print-view?id=${id}` : `/print/resume/${id}`;
