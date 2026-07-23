// STATIC_EXPORT=1 (scripts/build-static.mjs) produces the local-only GitHub
// Pages edition: fully static, no API/print server routes, optional basePath.
const isStaticExport = process.env.STATIC_EXPORT === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(isStaticExport
    ? {
        output: "export",
        basePath: process.env.BASE_PATH || "",
        // Folder-style URLs (builder/index.html) deep-link reliably on Pages.
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
  // playwright-core is only used server-side for PDF rendering.
  serverExternalPackages: ["playwright-core", "bcryptjs"],
  ...(isStaticExport
    ? {}
    : {
        rewrites: async () => [
          // Digital Asset Links for the Android TWA (docs/ANDROID-TWA.md).
          { source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" },
        ],
      }),
  // headers() is unsupported with output:export — GitHub Pages sets its own.
  headers: isStaticExport
    ? undefined
    : async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Content-Security-Policy",
          value: [
            "default-src 'self'",
            // 'unsafe-eval' is required only by react-refresh in development.
            `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self' data:",
            "connect-src 'self'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
          ].join("; "),
        },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
};

export default nextConfig;
