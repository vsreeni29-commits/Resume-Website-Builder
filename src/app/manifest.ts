import type { MetadataRoute } from "next";

/**
 * Web app manifest — required for PWA installability and consumed by
 * Bubblewrap when generating the Trusted Web Activity Android app
 * (see docs/ANDROID-TWA.md).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CompactCV — Resume Builder",
    short_name: "CompactCV",
    description:
      "Build a Master Career Profile once, then craft beautiful, compact, ATS-friendly resume variants for every role.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f7f9",
    theme_color: "#1d60f1",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
